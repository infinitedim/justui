//! Checks installed components (including shared and token components) against the
//! configured registry and applies selected updates with consent and backup safety.
//!
//! # Invariants
//! - Invalid or unsupported `justui.config.yaml` fails closed before network access.
//! - Target paths are validated through `ProjectRelPath` + `safe_join`.
//! - Local edits are classified through `diff::classify_status` and never silently overwritten.
//! - Required `pubDependencies` require interactive or `-y` confirmation before writing.
//! - Failed updates preserve component names and underlying typed exit codes.

use anyhow::{Context, Result};
use std::collections::HashSet;
use std::path::Path;

use crate::commands::add::{
    AddComponentOptions, InstallDirs, PubDepsPolicy, add_component_with_options_with_backup,
    confirm_missing_pub_deps, load_config_strict, parse_expected_sha256, resolve_all_components,
    resolve_safe_project_path,
};
use crate::commands::diff::{DiffStatusType, classify_status};
use crate::config::JustUIConfig;
use crate::errors::exit_code_for_error;
use crate::registry::{RegistryClient, RegistryComponent, RegistryIndex};
use crate::utils::{logger, prompt};

struct UpdateDiscovery {
    outdated: Vec<String>,
    locally_modified: Vec<String>,
    has_installed_any: bool,
}

/// Checks installed components for registry updates and applies user-selected updates.
///
/// # Errors
/// Returns an error if config loading fails, the registry is untrusted or unreachable,
/// a local file cannot be read, a configured directory escapes the project root,
/// `pubDependencies` confirmation is missing in non-interactive mode, or any update fails.
pub fn run(auto_yes: bool) -> Result<()> {
    let config = load_config_strict()?;
    crate::utils::trust_store::ensure_registry_trusted(
        &config.registry_url,
        crate::utils::trust_store::get_trust_registry_flag(),
    )?;

    let (client, index) = fetch_update_index(&config.registry_url)?;
    let dirs_exist = validate_and_check_install_dirs(&config)?;
    if !dirs_exist {
        logger::warning(&format!(
            "Components directory \"{}\" does not exist. No components installed yet.",
            config.components_dir
        ));
        return Ok(());
    }

    let discovery = discover_outdated_components(&index, &config)?;
    if !discovery.has_installed_any {
        logger::warning("No installed components found.");
        return Ok(());
    }
    for name in &discovery.locally_modified {
        logger::warning(&format!(
            "Component \"{name}\" has local modifications (run `justui diff {name}` to inspect)."
        ));
    }
    if discovery.outdated.is_empty() {
        if discovery.locally_modified.is_empty() {
            logger::success("All components are up-to-date!");
        } else {
            logger::info(&format!(
                "No registry updates available; skipped {} locally modified component(s).",
                discovery.locally_modified.len()
            ));
        }
        return Ok(());
    }

    let selected = select_updates(&discovery.outdated, auto_yes)?;
    if selected.is_empty() {
        logger::warning("No updates performed.");
        return Ok(());
    }

    let resolved = resolve_all_components(&selected, &index)?;
    let install_pub_deps = confirm_missing_pub_deps(&resolved, &index, auto_yes)?;
    apply_updates(
        &selected,
        &index,
        &client,
        &config,
        auto_yes,
        install_pub_deps,
    )
}

fn fetch_update_index(registry_url: &str) -> Result<(RegistryClient, RegistryIndex)> {
    let pb_index = indicatif::ProgressBar::new_spinner();
    pb_index.set_message("Checking for updates...");
    pb_index.enable_steady_tick(std::time::Duration::from_millis(100));

    let client = RegistryClient::new(registry_url.to_string());
    match client.fetch_index() {
        Ok(idx) => {
            pb_index.finish_and_clear();
            Ok((client, idx))
        }
        Err(e) => {
            pb_index.finish_and_clear();
            Err(e.context("failed to perform update"))
        }
    }
}

fn validate_and_check_install_dirs(config: &JustUIConfig) -> Result<bool> {
    let mut any_exists = false;
    for dir in [
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    ] {
        let (_, safe_dir) = resolve_safe_project_path(Path::new(dir))?;
        if safe_dir.exists() {
            any_exists = true;
        }
    }
    Ok(any_exists)
}

fn inspect_component_update(
    component: &RegistryComponent,
    config: &JustUIConfig,
) -> Result<(bool, bool, bool, bool)> {
    let target_dir = component.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );
    let mut any_installed = false;
    let mut any_missing = false;
    let mut has_update = false;
    let mut has_local_edit = false;
    let mut has_conflict = false;

    for file in component.files_for_preset(&config.preset) {
        let raw_target = Path::new(&target_dir).join(component.local_file_name(&file.name));
        let (_, local_file) = resolve_safe_project_path(&raw_target)?;
        let expected_hash = parse_expected_sha256(&file)?;

        let raw = match std::fs::read_to_string(&local_file) {
            Ok(content) => content,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                any_missing = true;
                continue;
            }
            Err(e) => {
                return Err(e)
                    .with_context(|| format!("reading local file {}", local_file.display()));
            }
        };
        any_installed = true;
        let local_content = raw.replace("\r\n", "\n");
        match classify_status(&local_content, &expected_hash) {
            DiffStatusType::UpToDate => {}
            DiffStatusType::UpdateAvailable => has_update = true,
            DiffStatusType::LocallyModified => has_local_edit = true,
            DiffStatusType::Conflict => {
                has_update = true;
                has_conflict = true;
            }
            DiffStatusType::Missing => any_missing = true,
        }
    }

    let needs_update = any_installed && (has_update || any_missing);
    Ok((any_installed, needs_update, has_local_edit, has_conflict))
}

fn discover_outdated_components(
    index: &RegistryIndex,
    config: &JustUIConfig,
) -> Result<UpdateDiscovery> {
    let mut outdated = Vec::new();
    let mut locally_modified = Vec::new();
    let mut has_installed_any = false;

    for component in &index.components {
        let (installed, needs_update, local_edit, has_conflict) =
            inspect_component_update(component, config)?;
        if !installed {
            continue;
        }
        has_installed_any = true;
        if needs_update {
            if has_conflict {
                logger::warning(&format!(
                    "Component \"{}\" has both local edits and an upstream update.",
                    component.name
                ));
            }
            outdated.push(component.name.clone());
        } else if local_edit {
            locally_modified.push(component.name.clone());
        }
    }

    Ok(UpdateDiscovery {
        outdated,
        locally_modified,
        has_installed_any,
    })
}

fn select_updates(outdated_components: &[String], auto_yes: bool) -> Result<Vec<String>> {
    logger::stdout("Outdated components found:");
    if auto_yes {
        let names_str = outdated_components.join(", ");
        logger::stdout(&format!(
            "[auto] Updating all outdated components: {names_str}"
        ));
        return Ok(outdated_components.to_vec());
    }
    let refs: Vec<&str> = outdated_components.iter().map(String::as_str).collect();
    let indices = prompt::select_multiple("Select components to update", &refs)?;
    Ok(indices
        .into_iter()
        .map(|idx| outdated_components[idx].clone())
        .collect())
}

fn error_priority(code: i32) -> u8 {
    match code {
        130 => 5,
        4 => 4,
        3 => 3,
        2 => 2,
        5 => 1,
        _ => 0,
    }
}

fn pick_primary_error(mut failed: Vec<(String, anyhow::Error)>) -> anyhow::Error {
    let mut best_idx = 0usize;
    let mut best_prio = error_priority(exit_code_for_error(&failed[0].1));
    for (idx, (_, err)) in failed.iter().enumerate().skip(1) {
        let prio = error_priority(exit_code_for_error(err));
        if prio > best_prio {
            best_idx = idx;
            best_prio = prio;
        }
    }
    failed.swap_remove(best_idx).1
}

fn apply_updates(
    selected: &[String],
    index: &RegistryIndex,
    client: &RegistryClient,
    config: &JustUIConfig,
    auto_yes: bool,
    install_pub_deps: bool,
) -> Result<()> {
    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: &config.components_dir,
            tokens: &config.tokens_dir,
            shared: &config.shared_dir,
        },
        dry_run: false,
        show_diff: false,
        auto_yes,
        pb: None,
        preset: &config.preset,
        dart_target: config.dart_target,
        pub_deps_policy: if install_pub_deps {
            PubDepsPolicy::Install
        } else {
            PubDepsPolicy::Skip
        },
    };

    let mut visited = HashSet::new();
    let mut pubspec_backup_origin: Option<Vec<u8>> = None;
    let mut succeeded = Vec::new();
    let mut failed: Vec<(String, anyhow::Error)> = Vec::new();

    for comp_name in selected {
        logger::info(&format!("Updating component \"{comp_name}\"..."));
        match add_component_with_options_with_backup(
            comp_name,
            index,
            client,
            &mut visited,
            &opts,
            &mut pubspec_backup_origin,
        ) {
            Ok(_) => succeeded.push(comp_name.as_str()),
            Err(e) => {
                logger::error(&format!("Failed to update \"{comp_name}\": {e}"));
                failed.push((comp_name.clone(), e));
            }
        }
    }

    if !failed.is_empty() {
        let failed_names: Vec<&str> = failed.iter().map(|(n, _)| n.as_str()).collect();
        let summary = if succeeded.is_empty() {
            format!("failed to update component(s): {}", failed_names.join(", "))
        } else {
            format!(
                "failed to update component(s): {} (succeeded: {})",
                failed_names.join(", "),
                succeeded.join(", ")
            )
        };
        let primary = pick_primary_error(failed);
        return Err(primary.context(summary));
    }
    Ok(())
}

#[cfg(test)]
#[path = "update_tests.rs"]
mod tests;
