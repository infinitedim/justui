//! Visual design preset inspection and switching (`justui preset`).
//!
//! # Invariants
//! - `justui.config.yaml` and `lib/core/theme/just_theme.dart` writes go through `safe_join`
//!   and `path_guard::atomic_write`.
//! - Untrusted custom registries are rejected by `trust_store::ensure_registry_trusted`.
//! - Preset names are validated before modifying any component, config, or theme file.
//! - Partial component failures or theme-sync failures abort before updating `justui.config.yaml`.

use anyhow::{Context, Result};
use clap::Subcommand;
use std::collections::HashSet;
use std::path::Path;

use crate::commands::add::{
    AddComponentOptions, InstallDirs, PubDepsPolicy, add_component_with_options,
    confirm_missing_pub_deps, resolve_all_components,
};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryIndex, validate_preset_name};
use crate::utils::path_guard::{ProjectRelPath, atomic_write, safe_join};
use crate::utils::theme_editor::{self, ThemeUpdateOutcome};
use crate::utils::{dart_formatter, logger, prompt, trust_store};

/// Subcommands supported under `justui preset`.
#[derive(Subcommand, Debug, Clone)]
pub enum PresetSubcommands {
    /// List all available visual design style presets
    List,
    /// Apply a visual design style preset to installed components
    Apply {
        /// Name of the preset to apply (e.g. default, neobrutalism)
        name: String,
    },
    /// Show detailed token configuration for a specific preset
    Info {
        /// Name of the preset to inspect
        name: String,
    },
}

/// Entry point for `justui preset`.
///
/// # Errors
/// Returns an error if the project is not initialized, the registry is untrusted or unreachable,
/// the requested preset does not exist or is invalid, or applying components/config fails.
pub fn run(
    subcommand: Option<PresetSubcommands>,
    name: Option<String>,
    apply: bool,
    list: bool,
    info_preset: Option<String>,
    auto_yes: bool,
) -> Result<()> {
    if let Some(sub) = subcommand {
        return match sub {
            PresetSubcommands::List => run_list(),
            PresetSubcommands::Apply { name } => run_apply(&name, auto_yes),
            PresetSubcommands::Info { name } => run_info(&name),
        };
    }

    if list {
        return run_list();
    }
    if let Some(preset_name) = info_preset {
        return run_info(&preset_name);
    }
    if let Some(preset_name) = name {
        if preset_name == "list" {
            return run_list();
        }
        if apply {
            return run_apply(&preset_name, auto_yes);
        }
        return run_info(&preset_name);
    }

    run_list()
}

fn load_config_and_index() -> Result<(JustUIConfig, RegistryClient, RegistryIndex)> {
    let config_path = Path::new(JustUIConfig::CONFIG_FILE_NAME);
    let config = match JustUIConfig::try_load_from_path(config_path) {
        Ok(cfg) => cfg,
        Err(crate::errors::ConfigError::NotFound(_)) => {
            logger::hint("run \"justui init\" first");
            anyhow::bail!("project not initialized");
        }
        Err(err) => {
            return Err(
                anyhow::Error::new(err).context(format!("loading {}", config_path.display()))
            );
        }
    };

    trust_store::ensure_registry_trusted(
        &config.registry_url,
        trust_store::get_trust_registry_flag(),
    )?;

    let client = RegistryClient::new(config.registry_url.clone());
    let index = client
        .fetch_index()
        .with_context(|| format!("fetching registry {}", config.registry_url))?;
    Ok((config, client, index))
}

fn ensure_preset_exists(index: &RegistryIndex, preset_name: &str) -> Result<()> {
    if !index.presets.iter().any(|p| p == preset_name) {
        logger::hint("run \"justui preset list\" to see available presets");
        anyhow::bail!("preset \"{preset_name}\" not found in registry");
    }
    Ok(())
}

fn run_list() -> Result<()> {
    let (config, _client, index) = load_config_and_index()?;

    if index.presets.is_empty() {
        logger::warning("No presets found in registry.");
        return Ok(());
    }

    logger::panel("Available Presets");
    for preset in &index.presets {
        let active_marker = if preset == &config.preset {
            " (active)"
        } else {
            ""
        };
        let supported_count = index
            .components
            .iter()
            .filter(|c| c.supported_presets.contains(preset))
            .count();
        logger::stdout(&format!(
            "  {preset}{active_marker}  -  {supported_count} component(s)"
        ));
    }

    Ok(())
}

fn run_info(preset_name: &str) -> Result<()> {
    validate_preset_name(preset_name)?;
    let (config, _client, index) = load_config_and_index()?;
    ensure_preset_exists(&index, preset_name)?;

    let supported: Vec<&str> = index
        .components
        .iter()
        .filter(|c| c.supported_presets.iter().any(|p| p == preset_name))
        .map(|c| c.name.as_str())
        .collect();

    let unsupported: Vec<&str> = index
        .components
        .iter()
        .filter(|c| !c.supported_presets.iter().any(|p| p == preset_name))
        .map(|c| c.name.as_str())
        .collect();

    let active_marker = if preset_name == config.preset {
        " (active)"
    } else {
        ""
    };
    logger::panel(&format!("Preset: {preset_name}{active_marker}"));

    logger::stdout(&format!("\n  Supported components ({}):", supported.len()));
    for name in &supported {
        logger::stdout(&format!("    [ok]  {name}"));
    }

    if !unsupported.is_empty() {
        logger::stdout(&format!("\n  Not yet supported ({}):", unsupported.len()));
        for name in &unsupported {
            logger::stdout(&format!("    [ ]   {name}"));
        }
    }

    Ok(())
}

fn config_dir_to_path(dir: &str) -> std::path::PathBuf {
    let mut path = std::path::PathBuf::new();
    for segment in dir.split('/') {
        if !segment.is_empty() {
            path.push(segment);
        }
    }
    path
}

fn is_component_installed(
    config: &JustUIConfig,
    comp: &crate::registry::RegistryComponent,
) -> Result<bool> {
    let target_dir = comp.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );
    let base_path = config_dir_to_path(&target_dir);
    let root = Path::new(".");
    for file in comp.files_for_preset(&config.preset) {
        let local_name = comp.local_file_name(&file.name);
        let rel = ProjectRelPath::new(base_path.join(&local_name))?;
        let full_path = safe_join(root, &rel)?;
        match std::fs::symlink_metadata(&full_path) {
            Ok(meta) if meta.is_file() => return Ok(true),
            Ok(_) => {}
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => {}
            Err(err) => {
                return Err(
                    anyhow::Error::new(err).context(format!("inspecting {}", full_path.display()))
                );
            }
        }
    }
    Ok(false)
}

fn resolve_components_to_apply(
    config: &JustUIConfig,
    index: &RegistryIndex,
    preset_name: &str,
) -> Result<Vec<String>> {
    let mut installed = Vec::new();
    for comp in &index.components {
        if is_component_installed(config, comp)? {
            installed.push(comp);
        }
    }

    if installed.is_empty() {
        logger::info("No installed components found yet; updating theme and config only.");
        return Ok(Vec::new());
    }

    let mut to_apply = Vec::new();
    let mut unsupported = Vec::new();
    for comp in installed {
        if comp.supported_presets.iter().any(|p| p == preset_name) {
            to_apply.push(comp.name.clone());
        } else {
            unsupported.push(comp.name.as_str());
        }
    }

    if !unsupported.is_empty() {
        logger::warning(&format!(
            "The following components do not support preset \"{preset_name}\": {}",
            unsupported.join(", ")
        ));
        logger::warning("These components will be skipped and keep their current preset.");
    }

    if to_apply.is_empty() {
        anyhow::bail!("no installed components support preset \"{preset_name}\"");
    }

    Ok(to_apply)
}

fn preset_confirm_prompt(preset_name: &str, component_count: usize, overwrite: bool) -> String {
    if component_count == 0 {
        return format!(
            "Continue? lib/core/theme/just_theme.dart and {} will be updated to the \"{preset_name}\" preset.",
            JustUIConfig::CONFIG_FILE_NAME
        );
    }
    if overwrite {
        return format!(
            "Continue? Existing component files will be overwritten with the \"{preset_name}\" preset version."
        );
    }
    format!(
        "Continue? Unmodified component files will be updated to the \"{preset_name}\" preset; locally modified or differing untracked files will be skipped."
    )
}

fn confirm_preset_apply(preset_name: &str, to_apply: &[String]) -> Result<bool> {
    if to_apply.is_empty() {
        logger::stdout(&format!(
            "\nApply preset \"{preset_name}\" to theme and config (0 components installed)?"
        ));
        logger::stdout("");
        return prompt::confirm(&preset_confirm_prompt(preset_name, 0, false), false);
    }

    logger::stdout(&format!(
        "\nApply preset \"{preset_name}\" to {} component(s)?",
        to_apply.len()
    ));
    for name in to_apply {
        logger::stdout(&format!("  ->  {name}"));
    }
    logger::stdout("");

    prompt::confirm(
        &preset_confirm_prompt(preset_name, to_apply.len(), false),
        false,
    )
}

fn apply_components_with_preset(
    to_apply: &[String],
    index: &RegistryIndex,
    client: &RegistryClient,
    new_config: &JustUIConfig,
    install_pub_deps: bool,
) -> Result<usize> {
    let mut visited: HashSet<String> = HashSet::new();
    let pb = indicatif::ProgressBar::new(to_apply.len() as u64);
    let style = indicatif::ProgressStyle::default_bar()
        .template("{spinner:.green} [{elapsed_precise}] [{bar:40.cyan/blue}] {pos}/{len} {msg}")
        .unwrap_or_else(|_| indicatif::ProgressStyle::default_bar())
        .progress_chars("#>-");
    pb.set_style(style);

    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: &new_config.components_dir,
            tokens: &new_config.tokens_dir,
            shared: &new_config.shared_dir,
        },
        dry_run: false,
        show_diff: false,
        auto_yes: true,
        pb: None,
        preset: &new_config.preset,
        dart_target: new_config.dart_target,
        pub_deps_policy: if install_pub_deps {
            PubDepsPolicy::Install
        } else {
            PubDepsPolicy::Skip
        },
    };

    let mut success_count = 0;
    let mut failed = Vec::new();
    let mut first_error: Option<anyhow::Error> = None;

    for comp_name in to_apply {
        pb.set_message(format!("Applying {comp_name}..."));
        match add_component_with_options(comp_name, index, client, &mut visited, &opts) {
            Ok(_) => success_count += 1,
            Err(e) => {
                let is_integrity = crate::errors::exit_code_for_error(&e) == 4;
                failed.push(comp_name.clone());
                logger::warning(&format!("Failed to apply \"{comp_name}\": {e}"));
                if first_error.is_none() || is_integrity {
                    first_error = Some(e);
                }
                if is_integrity {
                    break;
                }
            }
        }
        pb.inc(1);
    }

    pb.finish_and_clear();
    if let Some(err) = first_error {
        if failed.len() == 1 {
            return Err(err);
        }
        return Err(err.context(format!(
            "failed to apply preset \"{}\" to {} component(s): {}",
            new_config.preset,
            failed.len(),
            failed.join(", ")
        )));
    }
    Ok(success_count)
}

fn sync_bootstrap_theme_preset(theme_rel: &ProjectRelPath, preset_name: &str) -> Result<()> {
    let root = Path::new(".");
    match theme_editor::update_bootstrap_preset(root, theme_rel, preset_name)? {
        ThemeUpdateOutcome::Updated => {
            if let Ok(theme_path) = safe_join(root, theme_rel) {
                dart_formatter::format_and_refresh_metadata(&theme_path)?;
            }
            logger::success("Updated preset in lib/core/theme/just_theme.dart");
        }
        ThemeUpdateOutcome::AlreadySynced => {}
        ThemeUpdateOutcome::Skipped => {
            logger::warning("Skipped lib/core/theme/just_theme.dart (missing or customized).");
            logger::hint(&format!(
                "update your JustThemeData preset to \"{preset_name}\" manually if needed"
            ));
        }
    }
    Ok(())
}

fn run_apply(preset_name: &str, auto_yes: bool) -> Result<()> {
    validate_preset_name(preset_name)?;
    let (config, client, index) = load_config_and_index()?;
    ensure_preset_exists(&index, preset_name)?;

    if config.preset == preset_name {
        logger::info(&format!("Preset \"{preset_name}\" is already active."));
        return Ok(());
    }

    let to_apply = resolve_components_to_apply(&config, &index, preset_name)?;

    if !auto_yes && !confirm_preset_apply(preset_name, &to_apply)? {
        logger::info("Cancelled.");
        return Ok(());
    }

    let install_pub_deps = if to_apply.is_empty() {
        false
    } else {
        let resolved = resolve_all_components(&to_apply, &index)?;
        confirm_missing_pub_deps(&resolved, &index, auto_yes)?
    };

    let config_rel = ProjectRelPath::new(JustUIConfig::CONFIG_FILE_NAME)?;
    let safe_config_path = safe_join(Path::new("."), &config_rel)?;
    let theme_rel = ProjectRelPath::new("lib/core/theme/just_theme.dart")?;
    let _ = safe_join(Path::new("."), &theme_rel)?;

    let new_config = JustUIConfig {
        preset: preset_name.to_string(),
        ..config
    };

    logger::panel(&format!("Applying preset \"{preset_name}\""));
    let success_count = if to_apply.is_empty() {
        0
    } else {
        apply_components_with_preset(&to_apply, &index, &client, &new_config, install_pub_deps)?
    };

    sync_bootstrap_theme_preset(&theme_rel, preset_name)?;
    atomic_write(&safe_config_path, new_config.to_yaml_string())
        .with_context(|| format!("updating {}", JustUIConfig::CONFIG_FILE_NAME))?;

    logger::summary(
        &format!("Preset \"{preset_name}\" applied successfully"),
        &[
            logger::SummaryItem {
                label: "Succeeded".to_string(),
                value: format!("{success_count} component(s)"),
            },
            logger::SummaryItem {
                label: "Failed".to_string(),
                value: "0 component(s)".to_string(),
            },
            logger::SummaryItem {
                label: "Active preset".to_string(),
                value: preset_name.to_string(),
            },
        ],
    );

    Ok(())
}

#[cfg(test)]
#[path = "preset_tests.rs"]
mod tests;
