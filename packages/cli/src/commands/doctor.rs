#![expect(
    clippy::missing_errors_doc,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use colored::Colorize;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::config::JustUIConfig;
use crate::registry::RegistryClient;
use crate::utils::logger;

pub struct DoctorCheck {
    pub category: String,
    pub title: String,
    pub status: CheckStatus,
    pub message: String,
}

#[derive(Debug, PartialEq, Eq)]
pub enum CheckStatus {
    Ok,
    Warning,
    Error,
}

pub fn run() -> Result<()> {
    logger::panel("JustUI Environment & Project Doctor");
    let checks = perform_checks();
    print_doctor_report(&checks);
    Ok(())
}

fn format_doctor_check_line(check: &DoctorCheck, icon: &colored::ColoredString) -> String {
    format!(
        "  {} [{}] {} - {}",
        icon,
        check.category.bold(),
        check.title,
        check.message
    )
}

pub fn print_doctor_report(checks: &[DoctorCheck]) {
    let mut ok_count = 0;
    let mut warn_count = 0;
    let mut error_count = 0;

    let mut summary_items = Vec::new();

    for check in checks {
        let (icon, label) = match check.status {
            CheckStatus::Ok => {
                ok_count += 1;
                ("\u{2714}".green().bold(), "OK")
            }
            CheckStatus::Warning => {
                warn_count += 1;
                ("\u{26a0}".yellow().bold(), "WARN")
            }
            CheckStatus::Error => {
                error_count += 1;
                ("\u{2717}".red().bold(), "ERROR")
            }
        };

        logger::stdout(&format_doctor_check_line(check, &icon));

        summary_items.push(logger::SummaryItem {
            label: format!("[{}] {}", check.category, check.title),
            value: format!("{} - {}", label, check.message),
        });
    }

    logger::stdout("");

    if error_count == 0 && warn_count == 0 {
        logger::success("Everything looks good! Your JustUI environment is healthy.");
    } else if error_count == 0 {
        logger::stdout(&format!(
            "{}",
            "\u{26a0} All critical checks passed, but there are minor warnings.".yellow()
        ));
    } else {
        logger::error(&format!(
            "Found {error_count} error(s) and {warn_count} warning(s). Please resolve the issues above."
        ));
    }

    logger::summary(
        &format!("Doctor Summary: {ok_count} OK, {warn_count} Warning(s), {error_count} Error(s)"),
        &summary_items,
    );
}

#[cfg(test)]
thread_local! {
    static TEST_TOOLCHAIN_DIR: std::cell::RefCell<Option<std::path::PathBuf>> = const { std::cell::RefCell::new(None) };
    static TEST_OVERRIDE_EMPTY_PATH: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

#[cfg(test)]
pub fn set_test_toolchain_dir(dir: Option<std::path::PathBuf>) {
    TEST_TOOLCHAIN_DIR.with(|d| *d.borrow_mut() = dir);
}

#[cfg(test)]
pub fn set_test_override_empty_path(val: bool) {
    TEST_OVERRIDE_EMPTY_PATH.with(|b| b.set(val));
}

pub fn check_toolchain(cmd: &str, name: &str) -> DoctorCheck {
    #[cfg(test)]
    if TEST_OVERRIDE_EMPTY_PATH.with(std::cell::Cell::get) {
        return DoctorCheck {
            category: "Toolchain".to_string(),
            title: format!("{name} SDK"),
            status: CheckStatus::Warning,
            message: format!("{name} CLI binary not found in system PATH."),
        };
    }

    #[cfg(test)]
    let mut command = if let Some(bin_dir) = TEST_TOOLCHAIN_DIR.with(|d| d.borrow().clone()) {
        let binary_path = bin_dir.join(cmd);
        if binary_path.exists() {
            Command::new(binary_path)
        } else {
            Command::new(cmd)
        }
    } else {
        Command::new(cmd)
    };

    #[cfg(not(test))]
    let mut command = Command::new(cmd);

    match command.arg("--version").output() {
        Ok(out) if out.status.success() => {
            let stdout_str = String::from_utf8_lossy(&out.stdout).trim().to_string();
            let stderr_str = String::from_utf8_lossy(&out.stderr).trim().to_string();
            let version_str = if stdout_str.is_empty() {
                stderr_str
            } else {
                stdout_str
            };

            let first_line = version_str.lines().next().unwrap_or("").to_string();

            DoctorCheck {
                category: "Toolchain".to_string(),
                title: format!("{name} SDK"),
                status: CheckStatus::Ok,
                message: if first_line.is_empty() {
                    format!("{name} SDK active")
                } else {
                    first_line
                },
            }
        }
        _ => DoctorCheck {
            category: "Toolchain".to_string(),
            title: format!("{name} SDK"),
            status: CheckStatus::Warning,
            message: format!("{name} CLI binary not found in system PATH."),
        },
    }
}

fn check_ink_and_paper(tokens_dir: &Path, pubspec_path: &Path) -> Vec<DoctorCheck> {
    use crate::utils::path_guard::{ProjectRelPath, safe_join};
    let Ok(tokens) =
        ProjectRelPath::new(tokens_dir).and_then(|dir| safe_join(Path::new("."), &dir))
    else {
        return Vec::new();
    };

    let mut checks = Vec::new();
    if let Some(current) = has_ink_and_paper_roles(&tokens) {
        checks.push(DoctorCheck {
            category: "Design Tokens".into(),
            title: "Ink and Paper Roles".into(),
            status: if current { CheckStatus::Ok } else { CheckStatus::Warning },
            message: if current {
                "Ink and Paper roles detected.".into()
            } else {
                "Tokens were copied before Ink and Paper. Run \"justui init\" in a temporary Flutter project \
                 with the same package name and paths. On a clean branch in your app, review and merge \
                 the scaffolded core, tokens, and font changes to preserve your edits. Review your registry \
                 version, then run \"justui diff\" and \"justui update\" for installed components.".into()
            },
        });
    }

    if let Some(typography) = read_token_source(&tokens, "typography.dart") {
        let bootstrap = ProjectRelPath::new("lib/core/theme/just_theme.dart")
            .and_then(|file| safe_join(Path::new("."), &file))
            .ok()
            .and_then(|path| read_source(&path));
        for (family, label, parameter) in [
            ("PlusJakartaSans", "Plus Jakarta Sans", "fontFamily"),
            ("IBMPlexMono", "IBM Plex Mono", "monoFontFamily"),
        ] {
            if !typography.contains(&format!("'{family}'"))
                && !typography.contains(&format!("\"{family}\""))
            {
                continue;
            }
            if bootstrap.as_deref().is_some_and(|source| {
                crate::utils::theme_editor::overrides_bootstrap_font(source, parameter, family)
            }) {
                continue;
            }
            let bundled = crate::utils::pubspec_editor::has_font_family(pubspec_path, family);
            checks.push(DoctorCheck {
                category: "Design Tokens".into(),
                title: format!("{label} Font"),
                status: if bundled { CheckStatus::Ok } else { CheckStatus::Warning },
                message: if bundled {
                    format!("{label} is registered in pubspec.yaml.")
                } else {
                    format!(
                        "{label} is not bundled. If your theme uses this family, text falls back to the platform font. \
                         To use {label}, add its assets and register the family in pubspec.yaml."
                    )
                },
            });
        }
    }
    checks
}

fn read_token_source(tokens: &Path, filename: &str) -> Option<String> {
    let path = find_token_source(tokens, filename, 4)?;
    read_source(&path)
}

fn has_ink_and_paper_roles(tokens: &Path) -> Option<bool> {
    let path = find_token_source(tokens, "color_tokens.dart", 4)?;
    let source = read_source(&path)?;
    if has_inverse_getter(&source) {
        return Some(true);
    }
    // The current library declares the roles in a part. Older copies can
    // declare the getters directly in color_tokens.dart.
    let has_part = source.lines().any(|line| {
        matches!(
            line.trim(),
            "part 'color_schemes.dart';" | "part \"color_schemes.dart\";"
        )
    });
    Some(
        has_part
            && read_source(&path.with_file_name("color_schemes.dart"))
                .as_deref()
                .is_some_and(has_inverse_getter),
    )
}

fn has_inverse_getter(source: &str) -> bool {
    source.lines().any(|line| {
        line.trim_start()
            .strip_prefix("Color get inverse")
            .is_some_and(|suffix| suffix.starts_with([';', ' ']))
    })
}

fn read_source(path: &Path) -> Option<String> {
    if !path.symlink_metadata().ok()?.is_file() {
        return None;
    }
    let mut reader = std::fs::File::open(path).ok()?.take(256 * 1024);
    let mut source = String::new();
    reader.read_to_string(&mut source).ok()?;
    // A truncated or unreadable source cannot reliably identify a token version.
    (reader.limit() > 0).then_some(source)
}

fn find_token_source(dir: &Path, filename: &str, remaining_depth: u8) -> Option<PathBuf> {
    let entries = std::fs::read_dir(dir).ok()?;
    let mut children = Vec::new();
    for entry in entries.flatten() {
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_file() && entry.file_name() == filename {
            return Some(entry.path());
        }
        if remaining_depth > 1 && kind.is_dir() {
            children.push(entry.path());
        }
    }
    children.sort_unstable();
    children
        .iter()
        .find_map(|path| find_token_source(path, filename, remaining_depth - 1))
}

fn parse_flutter_version_output(text: &str) -> Option<semver::Version> {
    text.split_whitespace()
        .find_map(|word| semver::Version::parse(word.trim_start_matches('v')).ok())
}

fn read_pubspec_flutter_min_version(pubspec_path: &Path) -> Option<semver::Version> {
    let content = std::fs::read_to_string(pubspec_path).ok()?;
    let doc: serde_json::Value = serde_saphyr::from_str(&content).ok()?;
    let flutter_str = doc.get("environment")?.get("flutter")?.as_str()?;
    crate::utils::pubspec_editor::parse_min_version(flutter_str)
}

fn flutter_compat_warning(headline: &str) -> DoctorCheck {
    DoctorCheck {
        category: "Toolchain".to_string(),
        title: "Flutter Compatibility".to_string(),
        status: CheckStatus::Warning,
        message: format!(
            "{headline} \
             The CLI stays compatible via the standard target and package:flutter/material.dart, \
             while packages/core and material_ui require Flutter >= 3.47.0."
        ),
    }
}

fn check_flutter_compatibility(
    project_root: &Path,
    flutter_check: &DoctorCheck,
) -> Option<DoctorCheck> {
    use crate::utils::fvm_detector::detect_local_fvm_version;

    if let Some(fvm_ver) = detect_local_fvm_version(project_root) {
        return ((fvm_ver.major, fvm_ver.minor) < (3, 47)).then(|| {
            flutter_compat_warning(&format!(
                "Detected Flutter {fvm_ver} (FVM) is below 3.47.0."
            ))
        });
    }

    if let Some(pubspec_ver) = read_pubspec_flutter_min_version(&project_root.join("pubspec.yaml"))
        && (pubspec_ver.major, pubspec_ver.minor) < (3, 47)
    {
        return Some(flutter_compat_warning(&format!(
            "pubspec.yaml Flutter constraint allows versions below 3.47.0 (minimum {pubspec_ver})."
        )));
    }

    let system_ver = (flutter_check.status == CheckStatus::Ok)
        .then(|| parse_flutter_version_output(&flutter_check.message))
        .flatten();
    #[cfg(test)]
    let system_ver = system_ver.or_else(crate::utils::fvm_detector::detect_system_flutter_version);

    system_ver
        .filter(|v| (v.major, v.minor) < (3, 47))
        .map(|v| {
            flutter_compat_warning(&format!(
                "Detected Flutter {v} (system PATH) is below 3.47.0."
            ))
        })
}

fn check_justui_packages(pubspec_path: &Path, config_exists: bool) -> Option<DoctorCheck> {
    let content = std::fs::read_to_string(pubspec_path).ok()?;
    let has_tokens = content.contains("just_ui_tokens");
    let has_core = content.contains("just_ui_core");
    let message = if has_tokens || has_core {
        "JustUI core/tokens dependencies detected in pubspec.yaml."
    } else if config_exists {
        "JustUI uses copy-paste source files (no pub dependency required)."
    } else {
        "No pub dependency required; JustUI uses copy-paste source files after \"justui init\"."
    };
    Some(DoctorCheck {
        category: "Dependencies".to_string(),
        title: "JustUI Packages".to_string(),
        status: CheckStatus::Ok,
        message: message.to_string(),
    })
}

pub fn perform_checks() -> Vec<DoctorCheck> {
    let mut checks = Vec::new();
    let config_path = Path::new(JustUIConfig::CONFIG_FILE_NAME);
    let config_exists = config_path.exists();

    // 1. Flutter SDK Check
    let flutter_check = check_toolchain("flutter", "Flutter");
    let compat_warning = check_flutter_compatibility(Path::new("."), &flutter_check);
    checks.push(flutter_check);
    if let Some(warning) = compat_warning {
        checks.push(warning);
    }

    // 2. Dart SDK Check
    checks.push(check_toolchain("dart", "Dart"));

    // 3. Flutter Project Context Check (pubspec.yaml)
    let pubspec_path = Path::new("pubspec.yaml");
    if pubspec_path.exists() {
        checks.push(DoctorCheck {
            category: "Project".to_string(),
            title: "pubspec.yaml".to_string(),
            status: CheckStatus::Ok,
            message: "Flutter project root detected.".to_string(),
        });

        if let Some(packages_check) = check_justui_packages(pubspec_path, config_exists) {
            checks.push(packages_check);
        }
    } else {
        checks.push(DoctorCheck {
            category: "Project".to_string(),
            title: "pubspec.yaml".to_string(),
            status: CheckStatus::Error,
            message: "No pubspec.yaml found in the current working directory.".to_string(),
        });
    }

    // 4. JustUI Config File Check (justui.config.yaml)
    if config_exists {
        checks.push(DoctorCheck {
            category: "Configuration".to_string(),
            title: "justui.config.yaml".to_string(),
            status: CheckStatus::Ok,
            message: "Config file present.".to_string(),
        });

        if let Ok(content) = std::fs::read_to_string(config_path) {
            let config = JustUIConfig::from_yaml(&content);

            // Check components dir
            if Path::new(&config.components_dir).exists() {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Components Directory".to_string(),
                    status: CheckStatus::Ok,
                    message: format!("\"{}\" exists.", config.components_dir),
                });
            } else {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Components Directory".to_string(),
                    status: CheckStatus::Warning,
                    message: format!(
                        "Configured directory \"{}\" does not exist on disk yet.",
                        config.components_dir
                    ),
                });
            }

            // Check tokens dir
            if Path::new(&config.tokens_dir).exists() {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Tokens Directory".to_string(),
                    status: CheckStatus::Ok,
                    message: format!("\"{}\" exists.", config.tokens_dir),
                });
            } else {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Tokens Directory".to_string(),
                    status: CheckStatus::Warning,
                    message: format!(
                        "Configured directory \"{}\" does not exist on disk yet.",
                        config.tokens_dir
                    ),
                });
            }

            checks.extend(check_ink_and_paper(
                Path::new(&config.tokens_dir),
                pubspec_path,
            ));

            // Check shared dir
            if Path::new(&config.shared_dir).exists() {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Shared Directory".to_string(),
                    status: CheckStatus::Ok,
                    message: format!("\"{}\" exists.", config.shared_dir),
                });
            } else {
                checks.push(DoctorCheck {
                    category: "Directory".to_string(),
                    title: "Shared Directory".to_string(),
                    status: CheckStatus::Warning,
                    message: format!(
                        "Configured directory \"{}\" does not exist on disk yet.",
                        config.shared_dir
                    ),
                });
            }

            // Dart Target Check
            let target_label = match config.dart_target {
                crate::utils::env_resolver::DartTarget::Primary => {
                    "primary (Flutter 3.47+ / Dart 3.13+)"
                }
                crate::utils::env_resolver::DartTarget::Standard => "standard",
            };
            checks.push(DoctorCheck {
                category: "Configuration".to_string(),
                title: "Dart Target".to_string(),
                status: CheckStatus::Ok,
                message: format!("Constructor syntax target: {target_label}"),
            });

            let is_official = crate::utils::crypto::is_official_registry(&config.registry_url)
                || config.registry_url == JustUIConfig::DEFAULT_REGISTRY_URL;
            let source_label = if is_official { "official" } else { "custom" };
            let is_trusted = if is_official {
                true
            } else {
                crate::utils::trust_store::is_registry_trusted(&config.registry_url)
            };
            let trust_label = if is_trusted { "trusted" } else { "untrusted" };

            checks.push(DoctorCheck {
                category: "Registry".to_string(),
                title: "Registry Source".to_string(),
                status: if is_trusted {
                    CheckStatus::Ok
                } else {
                    CheckStatus::Warning
                },
                message: format!("{source_label} ({trust_label}): {}", config.registry_url),
            });

            // Check registry client reachability
            let client = RegistryClient::new(config.registry_url.clone());
            match client.fetch_index() {
                Ok(index) => {
                    checks.push(DoctorCheck {
                        category: "Registry".to_string(),
                        title: "Registry Index".to_string(),
                        status: CheckStatus::Ok,
                        message: format!(
                            "Reachable (v{}, {} components, {} presets).",
                            index.version,
                            index.components.len(),
                            index.presets.len()
                        ),
                    });
                }
                Err(e) => {
                    checks.push(DoctorCheck {
                        category: "Registry".to_string(),
                        title: "Registry Index".to_string(),
                        status: CheckStatus::Warning,
                        message: format!(
                            "Could not fetch index from \"{}\": {}",
                            config.registry_url, e
                        ),
                    });
                }
            }
        }
    } else {
        checks.push(DoctorCheck {
            category: "Configuration".to_string(),
            title: "justui.config.yaml".to_string(),
            status: CheckStatus::Warning,
            message: "Project is uninitialized. Run \"justui init\" to generate configuration."
                .to_string(),
        });
    }

    checks
}

#[cfg(test)]
#[path = "doctor_tests.rs"]
mod tests;
