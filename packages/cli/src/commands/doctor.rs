//! Environment and project health diagnostics for `justui doctor`.
//!
//! # Invariants
//! - Invalid or symlinked `justui.config.yaml` files are reported as errors and never
//!   silently replaced with defaults.
//! - Untrusted custom registries are never fetched (no outbound HTTP or local reads).
//! - Configured directories are validated through `ProjectRelPath` and `safe_join`.

use anyhow::Result;
use colored::Colorize;
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::time::{Duration, Instant};

use crate::config::JustUIConfig;
use crate::registry::RegistryClient;
use crate::utils::logger;
use crate::utils::path_guard::{ProjectRelPath, safe_join};

const TOOLCHAIN_TIMEOUT: Duration = Duration::from_secs(10);
const TOOLCHAIN_OUTPUT_CAP: u64 = 64 * 1024;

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

/// Runs environment and project diagnostics and prints the summary report.
///
/// # Errors
/// Currently always returns `Ok(())`; individual problems are reported via
/// check statuses pending a decision on non-zero exit codes.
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

fn build_toolchain_command(cmd: &str) -> Command {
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

    command
        .arg("--version")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    command
}

fn spawn_toolchain_command(cmd: &str) -> io::Result<Child> {
    match build_toolchain_command(cmd).spawn() {
        Ok(child) => Ok(child),
        #[cfg(windows)]
        Err(err) if err.kind() == io::ErrorKind::NotFound && !cmd.ends_with(".bat") => {
            build_toolchain_command(&format!("{cmd}.bat")).spawn()
        }
        Err(err) => Err(err),
    }
}

fn wait_with_timeout(child: &mut Child, timeout: Duration) -> io::Result<Option<ExitStatus>> {
    let deadline = Instant::now() + timeout;
    loop {
        if let Some(status) = child.try_wait()? {
            return Ok(Some(status));
        }
        if Instant::now() >= deadline {
            // Best-effort cleanup of a hung subprocess before reporting timeout.
            let _ = child.kill();
            let _ = child.wait();
            return Ok(None);
        }
        std::thread::sleep(Duration::from_millis(20));
    }
}

fn read_capped_stream(mut stream: impl Read + Send + 'static) -> std::thread::JoinHandle<String> {
    std::thread::spawn(move || {
        let mut buf = Vec::new();
        let _ = stream
            .by_ref()
            .take(TOOLCHAIN_OUTPUT_CAP)
            .read_to_end(&mut buf);
        String::from_utf8_lossy(&buf).trim().to_string()
    })
}

fn run_command_with_timeout(
    cmd: &str,
    name: &str,
    timeout: Duration,
) -> Result<(ExitStatus, String, String), DoctorCheck> {
    let warning = |message: String| DoctorCheck {
        category: "Toolchain".to_string(),
        title: format!("{name} SDK"),
        status: CheckStatus::Warning,
        message,
    };

    let mut child = spawn_toolchain_command(cmd).map_err(|err| {
        if err.kind() == io::ErrorKind::NotFound {
            warning(format!("{name} CLI binary not found in system PATH."))
        } else {
            warning(format!("Failed to run {name} CLI: {err}"))
        }
    })?;

    let stdout_handle = child.stdout.take().map(read_capped_stream);
    let stderr_handle = child.stderr.take().map(read_capped_stream);

    let status = match wait_with_timeout(&mut child, timeout) {
        Ok(Some(status)) => status,
        Ok(None) => {
            return Err(warning(format!(
                "{name} --version timed out after {}s.",
                timeout.as_secs()
            )));
        }
        Err(err) => {
            return Err(warning(format!("Failed waiting for {name} CLI: {err}")));
        }
    };

    let stdout_str = stdout_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();
    let stderr_str = stderr_handle
        .and_then(|h| h.join().ok())
        .unwrap_or_default();
    Ok((status, stdout_str, stderr_str))
}

#[must_use]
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

    let (status, stdout_str, stderr_str) =
        match run_command_with_timeout(cmd, name, TOOLCHAIN_TIMEOUT) {
            Ok(output) => output,
            Err(check) => return check,
        };

    if !status.success() {
        let detail = stderr_str
            .lines()
            .next()
            .filter(|line| !line.is_empty())
            .map(|line| format!(": {}", logger::terminal_text(line)))
            .unwrap_or_default();
        return DoctorCheck {
            category: "Toolchain".to_string(),
            title: format!("{name} SDK"),
            status: CheckStatus::Warning,
            message: format!("{name} --version exited with status {status}{detail}"),
        };
    }

    let version_str = if stdout_str.is_empty() {
        stderr_str
    } else {
        stdout_str
    };
    let first_line = version_str.lines().next().unwrap_or("");

    DoctorCheck {
        category: "Toolchain".to_string(),
        title: format!("{name} SDK"),
        status: CheckStatus::Ok,
        message: if first_line.is_empty() {
            format!("{name} SDK active")
        } else {
            logger::terminal_text(first_line).into_owned()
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
             while packages/core requires Flutter >= 3.47.0 and material_ui requires Flutter >= 3.50.0."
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

fn has_pubspec_dependency(doc: &serde_json::Value, name: &str) -> bool {
    ["dependencies", "dev_dependencies", "dependency_overrides"]
        .iter()
        .any(|section| {
            doc.get(*section)
                .and_then(serde_json::Value::as_object)
                .is_some_and(|map| map.contains_key(name))
        })
}

fn check_justui_packages(pubspec_path: &Path, config_exists: bool) -> Option<DoctorCheck> {
    let content = std::fs::read_to_string(pubspec_path).ok()?;
    let doc: serde_json::Value = serde_saphyr::from_str(&content).ok()?;
    let has_tokens = has_pubspec_dependency(&doc, "just_ui_tokens");
    let has_core = has_pubspec_dependency(&doc, "just_ui_core");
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

fn check_directory(title: &str, raw_dir: &str) -> DoctorCheck {
    let safe_label = logger::terminal_text(raw_dir);
    let raw_path = Path::new(raw_dir);
    let resolved = if raw_path.is_absolute() {
        std::env::current_dir()
            .map_err(|e| e.to_string())
            .and_then(|cwd| {
                ProjectRelPath::from_project_root(&cwd, raw_path).map_err(|e| e.to_string())
            })
    } else {
        ProjectRelPath::new(raw_path).map_err(|e| e.to_string())
    }
    .and_then(|rel| safe_join(Path::new("."), &rel).map_err(|e| e.to_string()));

    match resolved {
        Err(err) => DoctorCheck {
            category: "Directory".to_string(),
            title: title.to_string(),
            status: CheckStatus::Error,
            message: format!("Unsafe configured directory \"{safe_label}\": {err}"),
        },
        Ok(path) if path.exists() => DoctorCheck {
            category: "Directory".to_string(),
            title: title.to_string(),
            status: CheckStatus::Ok,
            message: format!("\"{safe_label}\" exists."),
        },
        Ok(_) => DoctorCheck {
            category: "Directory".to_string(),
            title: title.to_string(),
            status: CheckStatus::Warning,
            message: format!("Configured directory \"{safe_label}\" does not exist on disk yet."),
        },
    }
}

fn check_registry(config: &JustUIConfig) -> Vec<DoctorCheck> {
    let mut checks = Vec::new();
    let safe_url = logger::terminal_text(&config.registry_url);
    let is_official = crate::utils::crypto::is_official_registry(&config.registry_url)
        || config.registry_url == JustUIConfig::DEFAULT_REGISTRY_URL;
    let source_label = if is_official { "official" } else { "custom" };
    let is_trusted =
        is_official || crate::utils::trust_store::is_registry_trusted(&config.registry_url);
    let trust_label = if is_trusted { "trusted" } else { "untrusted" };

    checks.push(DoctorCheck {
        category: "Registry".to_string(),
        title: "Registry Source".to_string(),
        status: if is_trusted {
            CheckStatus::Ok
        } else {
            CheckStatus::Warning
        },
        message: format!("{source_label} ({trust_label}): {safe_url}"),
    });

    if !is_trusted {
        checks.push(DoctorCheck {
            category: "Registry".to_string(),
            title: "Registry Index".to_string(),
            status: CheckStatus::Warning,
            message: format!(
                "Skipped reachability check because custom registry \"{safe_url}\" is untrusted."
            ),
        });
        return checks;
    }

    let client = RegistryClient::new(config.registry_url.clone());
    match client.fetch_index() {
        Ok(index) => checks.push(DoctorCheck {
            category: "Registry".to_string(),
            title: "Registry Index".to_string(),
            status: CheckStatus::Ok,
            message: format!(
                "Reachable (v{}, {} components, {} presets).",
                logger::terminal_text(&index.version),
                index.components.len(),
                index.presets.len()
            ),
        }),
        Err(e) => checks.push(DoctorCheck {
            category: "Registry".to_string(),
            title: "Registry Index".to_string(),
            status: CheckStatus::Warning,
            message: format!("Could not fetch index from \"{safe_url}\": {e}"),
        }),
    }
    checks
}

fn load_doctor_config(config_path: &Path) -> Result<JustUIConfig, DoctorCheck> {
    let config_err = |status: CheckStatus, message: String| DoctorCheck {
        category: "Configuration".to_string(),
        title: "justui.config.yaml".to_string(),
        status,
        message,
    };

    match std::fs::symlink_metadata(config_path) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => {
            return Err(config_err(
                CheckStatus::Warning,
                "Project is uninitialized. Run \"justui init\" to generate configuration."
                    .to_string(),
            ));
        }
        Err(e) => {
            return Err(config_err(
                CheckStatus::Error,
                format!("Failed to inspect {}: {e}", JustUIConfig::CONFIG_FILE_NAME),
            ));
        }
        Ok(meta) if meta.file_type().is_symlink() => {
            return Err(config_err(
                CheckStatus::Error,
                format!("{} must not be a symlink.", JustUIConfig::CONFIG_FILE_NAME),
            ));
        }
        Ok(_) => {}
    }

    JustUIConfig::try_load_from_path(config_path)
        .map_err(|e| config_err(CheckStatus::Error, format!("Invalid configuration: {e}")))
}

fn check_config(config_path: &Path, pubspec_path: &Path) -> Vec<DoctorCheck> {
    let config = match load_doctor_config(config_path) {
        Ok(config) => config,
        Err(check) => return vec![check],
    };

    let mut checks = vec![
        DoctorCheck {
            category: "Configuration".to_string(),
            title: "justui.config.yaml".to_string(),
            status: CheckStatus::Ok,
            message: "Config file present.".to_string(),
        },
        check_directory("Components Directory", &config.components_dir),
        check_directory("Tokens Directory", &config.tokens_dir),
    ];
    checks.extend(check_ink_and_paper(
        Path::new(&config.tokens_dir),
        pubspec_path,
    ));
    checks.push(check_directory("Shared Directory", &config.shared_dir));

    let target_label = match config.dart_target {
        crate::utils::env_resolver::DartTarget::Primary => "primary (Flutter 3.47+ / Dart 3.13+)",
        crate::utils::env_resolver::DartTarget::Standard => "standard",
    };
    checks.push(DoctorCheck {
        category: "Configuration".to_string(),
        title: "Dart Target".to_string(),
        status: CheckStatus::Ok,
        message: format!("Constructor syntax target: {target_label}"),
    });
    checks.extend(check_registry(&config));
    checks
}

#[must_use]
pub fn perform_checks() -> Vec<DoctorCheck> {
    let mut checks = Vec::new();
    let config_path = Path::new(JustUIConfig::CONFIG_FILE_NAME);
    let config_exists = std::fs::symlink_metadata(config_path).is_ok();

    let flutter_check = check_toolchain("flutter", "Flutter");
    let compat_warning = check_flutter_compatibility(Path::new("."), &flutter_check);
    checks.push(flutter_check);
    if let Some(warning) = compat_warning {
        checks.push(warning);
    }

    checks.push(check_toolchain("dart", "Dart"));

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

    checks.extend(check_config(config_path, pubspec_path));
    checks
}

#[cfg(test)]
#[path = "doctor_tests.rs"]
mod tests;
