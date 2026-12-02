//! Visual design preset inspection and switching (`justui preset`).
//!
//! # Invariants
//! - `justui.config.yaml` and `lib/core/theme/just_theme.dart` writes go through `safe_join`
//!   and `path_guard::atomic_write`.
//! - Partial component failures abort before updating `justui.config.yaml` or `just_theme.dart`.
//! - Missing or customized `lib/core/theme/just_theme.dart` files are skipped with a warning
//!   rather than overwritten or failing the command.

use anyhow::{Context, Result};
use clap::Subcommand;
use std::collections::HashSet;
use std::path::Path;

use crate::commands::add::add_component;
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryIndex};
use crate::utils::path_guard::{ProjectRelPath, atomic_write, safe_join};
use crate::utils::theme_editor::{self, ThemeUpdateOutcome};
use crate::utils::{dart_formatter, logger, prompt};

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
/// Returns an error if the project is not initialized, the registry cannot be fetched,
/// the requested preset does not exist, or applying components/updating config fails.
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
    if !config_path.exists() {
        anyhow::bail!("project not initialized; run \"justui init\" first");
    }

    let content = std::fs::read_to_string(config_path)
        .with_context(|| format!("reading {}", config_path.display()))?;
    let config = JustUIConfig::from_yaml(&content);

    let client = RegistryClient::new(config.registry_url.clone());
    let index = client
        .fetch_index()
        .with_context(|| format!("fetching registry {}", config.registry_url))?;
    Ok((config, client, index))
}

fn ensure_preset_exists(index: &RegistryIndex, preset_name: &str) -> Result<()> {
    if !index.presets.iter().any(|p| p == preset_name) {
        anyhow::bail!(
            "preset \"{preset_name}\" not found in registry; run \"justui preset list\" to see available presets"
        );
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

fn resolve_components_to_apply(
    config: &JustUIConfig,
    index: &RegistryIndex,
    preset_name: &str,
) -> Result<Option<Vec<String>>> {
    let installed: Vec<&crate::registry::RegistryComponent> = index
        .components
        .iter()
        .filter(|c| {
            let target_dir = c.install_dir(
                &config.components_dir,
                &config.tokens_dir,
                &config.shared_dir,
            );
            Path::new(&target_dir).exists()
        })
        .collect();

    if installed.is_empty() {
        logger::warning("No installed components found. Run \"justui add\" first.");
        return Ok(None);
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

    Ok(Some(to_apply))
}

fn confirm_preset_apply(preset_name: &str, to_apply: &[String]) -> bool {
    logger::stdout(&format!(
        "\nApply preset \"{preset_name}\" to {} component(s)?",
        to_apply.len()
    ));
    for name in to_apply {
        logger::stdout(&format!("  ->  {name}"));
    }
    logger::stdout("");

    prompt::confirm(
        &format!(
            "Continue? Existing component files will be overwritten with the \"{preset_name}\" preset version."
        ),
        false,
    )
}

fn apply_components_with_preset(
    to_apply: &[String],
    index: &RegistryIndex,
    client: &RegistryClient,
    new_config: &JustUIConfig,
) -> (usize, Vec<String>) {
    let mut visited: HashSet<String> = HashSet::new();
    let pb = indicatif::ProgressBar::new(to_apply.len() as u64);
    let style = indicatif::ProgressStyle::default_bar()
        .template("{spinner:.green} [{elapsed_precise}] [{bar:40.cyan/blue}] {pos}/{len} {msg}")
        .unwrap_or_else(|_| indicatif::ProgressStyle::default_bar())
        .progress_chars("#>-");
    pb.set_style(style);

    let mut success_count = 0;
    let mut failed = Vec::new();

    for comp_name in to_apply {
        pb.set_message(format!("Applying {comp_name}..."));
        match add_component(
            comp_name,
            index,
            client,
            &new_config.components_dir,
            &new_config.tokens_dir,
            &new_config.shared_dir,
            &mut visited,
            false,
            false,
            true,
            &None,
            &new_config.preset,
            new_config.dart_target,
        ) {
            Ok(_) => success_count += 1,
            Err(e) => {
                failed.push(comp_name.clone());
                logger::warning(&format!("Failed to apply \"{comp_name}\": {e}"));
            }
        }
        pb.inc(1);
    }

    pb.finish_and_clear();
    (success_count, failed)
}

fn write_config_atomic(config: &JustUIConfig) -> Result<()> {
    let config_rel = ProjectRelPath::new(JustUIConfig::CONFIG_FILE_NAME)?;
    let safe_config_path = safe_join(Path::new("."), &config_rel)?;
    atomic_write(&safe_config_path, config.to_yaml_string())
        .with_context(|| format!("updating {}", JustUIConfig::CONFIG_FILE_NAME))
}

fn sync_bootstrap_theme_preset(preset_name: &str) -> Result<()> {
    let theme_rel = ProjectRelPath::new("lib/core/theme/just_theme.dart")?;
    let theme_path = safe_join(Path::new("."), &theme_rel)?;
    match theme_editor::update_bootstrap_preset(&theme_path, preset_name)? {
        ThemeUpdateOutcome::Updated => {
            dart_formatter::format_and_refresh_metadata(&theme_path);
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
    let (config, client, index) = load_config_and_index()?;
    ensure_preset_exists(&index, preset_name)?;

    if config.preset == preset_name {
        logger::info(&format!("Preset \"{preset_name}\" is already active."));
        return Ok(());
    }

    let Some(to_apply) = resolve_components_to_apply(&config, &index, preset_name)? else {
        return Ok(());
    };

    if !auto_yes && !confirm_preset_apply(preset_name, &to_apply) {
        logger::info("Cancelled.");
        return Ok(());
    }

    let new_config = JustUIConfig {
        preset: preset_name.to_string(),
        ..config
    };

    logger::panel(&format!("Applying preset \"{preset_name}\""));
    let (success_count, failed) =
        apply_components_with_preset(&to_apply, &index, &client, &new_config);

    if !failed.is_empty() {
        anyhow::bail!(
            "failed to apply preset \"{preset_name}\" to {} component(s): {}",
            failed.len(),
            failed.join(", ")
        );
    }

    write_config_atomic(&new_config)?;
    sync_bootstrap_theme_preset(preset_name)?;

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
