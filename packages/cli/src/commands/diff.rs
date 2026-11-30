#![expect(
    clippy::missing_errors_doc,
    clippy::needless_pass_by_value,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::{Context, Result};
use std::collections::HashSet;

use crate::commands::add::{add_component, sha256_hex};
use crate::config::JustUIConfig;
use crate::registry::RegistryClient;
use crate::utils::path_guard::{ProjectRelPath, Sha256Hex, atomic_write, safe_join};
use crate::utils::{diff_formatter, import_rewriter, logger, prompt, pubspec_editor};

#[derive(Debug, Clone, PartialEq)]
pub enum DiffStatusType {
    UpToDate,
    LocallyModified,
    UpdateAvailable,
    Conflict,
    Missing,
}

struct DiffFileStatus {
    file: crate::registry::RegistryFile,
    target_path: String,
    status_type: DiffStatusType,
    local_content: String,
    expected_hash: String,
}

/// Classifies a locally-installed file's sync status against the registry.
///
/// Uses the `justui-meta: registry=<hash> local=<hash>` header (see
/// `import_rewriter`) to distinguish a genuine local edit from the fact that
/// installed content is rewritten (import paths, constructor syntax) and so
/// never equals the registry's raw checksum by itself. Falls back to a
/// direct content-hash comparison only for files with no metadata header
/// (installs predating the header, or hand-added files).
pub(crate) fn classify_status(local_content: &str, expected_hash: &str) -> DiffStatusType {
    if let Some(meta) = import_rewriter::parse_metadata(local_content) {
        let local_clean = import_rewriter::strip_metadata(local_content);
        let current_local_hash = sha256_hex(local_clean.as_bytes());

        if current_local_hash == meta.local_hash {
            if meta.registry_hash == expected_hash {
                DiffStatusType::UpToDate
            } else {
                DiffStatusType::UpdateAvailable
            }
        } else if meta.registry_hash == expected_hash {
            DiffStatusType::LocallyModified
        } else {
            DiffStatusType::Conflict
        }
    } else {
        let local_hash = sha256_hex(local_content.as_bytes());
        if local_hash == expected_hash {
            DiffStatusType::UpToDate
        } else {
            DiffStatusType::LocallyModified
        }
    }
}

pub fn run(
    component_name: Option<String>,
    verbose: bool,
    accept: bool,
    auto_yes: bool,
) -> Result<()> {
    let auto_yes = auto_yes || accept;
    let config_path = std::path::Path::new(JustUIConfig::CONFIG_FILE_NAME);
    if !config_path.exists() {
        anyhow::bail!(
            "Project not initialized. Please run \"justui init\" in the root directory first."
        );
    }

    let config = match std::fs::read_to_string(config_path) {
        Ok(content) => JustUIConfig::from_yaml(&content),
        Err(e) => {
            anyhow::bail!("Failed to parse {}: {}", JustUIConfig::CONFIG_FILE_NAME, e);
        }
    };

    crate::utils::trust_store::ensure_registry_trusted(
        &config.registry_url,
        crate::utils::trust_store::get_trust_registry_flag(),
    )?;

    let client = RegistryClient::new(config.registry_url.clone());
    let index = match client.fetch_index() {
        Ok(idx) => idx,
        Err(e) => {
            anyhow::bail!("Failed to run diff: {e}");
        }
    };

    let target_components: Vec<_> = if let Some(ref name) = component_name {
        match index.components.iter().find(|c| c.name == *name) {
            Some(c) => vec![c],
            None => {
                anyhow::bail!(
                    "Failed to run diff for \"{name}\": Component \"{name}\" not found in registry"
                );
            }
        }
    } else {
        index.components.iter().collect()
    };

    for component in target_components {
        let component_name = component.name.clone();
        logger::info(&format!(
            "Comparing component \"{component_name}\" with registry..."
        ));

        let target_dir = component.install_dir(
            &config.components_dir,
            &config.tokens_dir,
            &config.shared_dir,
        );

        let mut files_status: Vec<DiffFileStatus> = Vec::new();

        for file in component.files_for_preset(&config.preset) {
            let local_file_name = component.local_file_name(&file.name);
            let target_path = format!("{target_dir}/{local_file_name}");
            let local_file_path = resolve_safe_target_path(&target_path)?;
            let expected_hash = file.checksum.replace("sha256:", "").trim().to_string();

            if !local_file_path.exists() {
                files_status.push(DiffFileStatus {
                    file: file.clone(),
                    target_path: target_path.clone(),
                    status_type: DiffStatusType::Missing,
                    local_content: String::new(),
                    expected_hash,
                });
                continue;
            }

            let raw = std::fs::read_to_string(local_file_path).unwrap_or_default();
            let local_content = raw.replace("\r\n", "\n");

            let status_type = classify_status(&local_content, &expected_hash);
            let local_content_for_display =
                if import_rewriter::parse_metadata(&local_content).is_some() {
                    import_rewriter::strip_metadata(&local_content)
                } else {
                    local_content
                };
            files_status.push(DiffFileStatus {
                file: file.clone(),
                target_path: target_path.clone(),
                status_type,
                local_content: local_content_for_display,
                expected_hash,
            });
        }

        for fs in &files_status {
            match fs.status_type {
                DiffStatusType::UpToDate => {
                    logger::success(&format!("{}: Up to date.", fs.file.name));
                }
                DiffStatusType::LocallyModified => {
                    logger::warning(&format!("{}: Modified locally.", fs.file.name));
                }
                DiffStatusType::UpdateAvailable => {
                    logger::info(&format!("{}: Update available.", fs.file.name));
                }
                DiffStatusType::Conflict => {
                    logger::warning(&format!("{}: Conflict (both modified).", fs.file.name));
                }
                DiffStatusType::Missing => logger::warning(&format!(
                    "File {} is missing locally (needs to be added).",
                    fs.file.name
                )),
            }
        }

        let changed_files: Vec<usize> = files_status
            .iter()
            .enumerate()
            .filter(|(_, fs)| fs.status_type != DiffStatusType::UpToDate)
            .map(|(i, _)| i)
            .collect();

        if changed_files.is_empty() {
            return Ok(());
        }

        let pkg_name = pubspec_editor::get_package_name(std::path::Path::new("pubspec.yaml"))
            .unwrap_or_else(|_| "flutter_app".to_string());
        let material_target =
            crate::utils::env_resolver::resolve_material_target(std::path::Path::new("."));

        if verbose {
            for &idx in &changed_files {
                let fs = &files_status[idx];
                if fs.status_type == DiffStatusType::Missing {
                    continue;
                }
                let remote_raw =
                    fetch_and_verify_remote_file(&client, &fs.file.path, &fs.expected_hash)?;
                let mut remote_rewritten = import_rewriter::rewrite(
                    &remote_raw,
                    &fs.file.path,
                    &component_name,
                    &index,
                    &config.components_dir,
                    &config.tokens_dir,
                    &config.shared_dir,
                    &config.preset,
                    &pkg_name,
                );
                remote_rewritten = crate::utils::constructor_transpiler::apply_dart_target(
                    &remote_rewritten,
                    config.dart_target,
                );
                remote_rewritten = crate::utils::env_resolver::apply_material_target(
                    &remote_rewritten,
                    material_target,
                );
                print_line_diff(&fs.file.name, &fs.local_content, &remote_rewritten);
            }
            return Ok(());
        }

        let mut remote_rewritten_map: std::collections::HashMap<usize, String> =
            std::collections::HashMap::new();
        for &idx in &changed_files {
            let fs = &files_status[idx];
            if fs.status_type == DiffStatusType::Missing {
                continue;
            }
            let remote_raw =
                fetch_and_verify_remote_file(&client, &fs.file.path, &fs.expected_hash)?;
            let mut rr = import_rewriter::rewrite(
                &remote_raw,
                &fs.file.path,
                &component_name,
                &index,
                &config.components_dir,
                &config.tokens_dir,
                &config.shared_dir,
                &config.preset,
                &pkg_name,
            );
            rr = crate::utils::constructor_transpiler::apply_dart_target(&rr, config.dart_target);
            rr = crate::utils::env_resolver::apply_material_target(&rr, material_target);
            remote_rewritten_map.insert(idx, rr);
        }

        show_all_diffs(&files_status, &changed_files, &remote_rewritten_map, 3);

        if auto_yes {
            logger::stdout("[auto] Applying all changes");
            let mut visited: HashSet<String> = HashSet::new();

            add_component(
                &component_name,
                &index,
                &client,
                &config.components_dir,
                &config.tokens_dir,
                &config.shared_dir,
                &mut visited,
                false,
                false,
                true,
                &None,
                &config.preset,
                config.dart_target,
            )?;
            logger::success("All changes applied successfully.");
            continue;
        }

        if !prompt::is_interactive() {
            continue;
        }

        loop {
            logger::stdout("\nOptions:");
            logger::stdout("  [a] Apply all changes");
            logger::stdout("  [s] Select changes to apply");
            logger::stdout("  [v] View full diff");
            logger::stdout("  [q] Quit");

            let choice = prompt::ask("Choose option", "q").to_lowercase();

            match choice.as_str() {
                "q" => break,
                "v" => {
                    show_all_diffs(&files_status, &changed_files, &remote_rewritten_map, 99999);
                }
                "a" => {
                    for &idx in &changed_files {
                        let fs = &files_status[idx];
                        if let Some(rr) = remote_rewritten_map.get(&idx) {
                            apply_file_change(fs, rr, &component_name, &index)?;
                        }
                    }
                    logger::success("All changes applied successfully.");
                    break;
                }
                "s" => {
                    for &idx in &changed_files {
                        let fs = &files_status[idx];
                        let confirm = prompt::confirm(
                            &format!("Apply changes to \"{}\"?", fs.file.name),
                            false,
                        );
                        if confirm && let Some(rr) = remote_rewritten_map.get(&idx) {
                            apply_file_change(fs, rr, &component_name, &index)?;
                        }
                    }
                    logger::success("Selected changes applied successfully.");
                    break;
                }
                _ => {
                    logger::error("Invalid option.");
                }
            }
        }
    }

    Ok(())
}

fn show_all_diffs(
    files_status: &[DiffFileStatus],
    changed_files: &[usize],
    remote_rewritten_map: &std::collections::HashMap<usize, String>,
    context: usize,
) {
    for &idx in changed_files {
        let fs = &files_status[idx];
        if fs.status_type == DiffStatusType::Missing {
            logger::info(&format!("\n[File \"{}\" is missing locally]", fs.file.name));
            continue;
        }
        if let Some(rr) = remote_rewritten_map.get(&idx) {
            diff_formatter::print_unified_diff(&fs.file.name, &fs.local_content, rr, context);
        }
    }
}

fn print_line_diff(file_name: &str, local: &str, remote: &str) {
    logger::stdout(&format!("\n--- Line-by-line diff for {file_name} ---"));
    let local_norm = local.replace("\r\n", "\n");
    let remote_norm = remote.replace("\r\n", "\n");
    let local_lines: Vec<&str> = local_norm.split('\n').collect();
    let remote_lines: Vec<&str> = remote_norm.split('\n').collect();
    let max_lines = local_lines.len().max(remote_lines.len());

    for i in 0..max_lines {
        let local_line = local_lines.get(i).copied();
        let remote_line = remote_lines.get(i).copied();

        if local_line != remote_line {
            match (local_line, remote_line) {
                (None, Some(r)) => {
                    logger::stdout(&format!("\x1B[32m+ [Line {}] {}\x1B[0m", i + 1, r));
                }
                (Some(l), None) => {
                    logger::stdout(&format!("\x1B[31m- [Line {}] {}\x1B[0m", i + 1, l));
                }
                (Some(l), Some(r)) => {
                    logger::stdout(&format!(
                        "\x1B[31m- [Line {}] Local:    {}\x1B[0m",
                        i + 1,
                        l
                    ));
                    logger::stdout(&format!(
                        "\x1B[32m+ [Line {}] Registry: {}\x1B[0m",
                        i + 1,
                        r
                    ));
                }
                _ => {}
            }
        }
    }
    logger::stdout("-----------------------------------------\n");
}

fn resolve_safe_target_path(target_path: &str) -> Result<std::path::PathBuf> {
    let raw_dest = std::path::Path::new(target_path);
    let project_rel = if raw_dest.is_absolute() {
        let cwd = std::env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
        ProjectRelPath::from_project_root(&cwd, raw_dest)
            .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    } else {
        ProjectRelPath::new(raw_dest).map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    };
    safe_join(std::path::Path::new("."), &project_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))
}

fn fetch_and_verify_remote_file(
    client: &RegistryClient,
    file_path: &str,
    expected_hash_str: &str,
) -> Result<String> {
    let remote_raw = client
        .fetch_file_content(file_path)
        .with_context(|| format!("fetching {file_path}"))?;
    let expected_hash = Sha256Hex::new(expected_hash_str)
        .map_err(|e| anyhow::anyhow!("Invalid registry checksum for \"{file_path}\": {e}"))?;
    let downloaded_hash = Sha256Hex::from_bytes(remote_raw.as_bytes());
    if downloaded_hash != expected_hash {
        anyhow::bail!(
            "Security check failed: checksum mismatch for \"{file_path}\" (expected {expected_hash}, got {downloaded_hash})"
        );
    }
    Ok(remote_raw)
}

fn apply_file_change(
    fs: &DiffFileStatus,
    remote_rewritten: &str,
    _component_name: &str,
    _index: &crate::registry::RegistryIndex,
) -> Result<()> {
    let local_hash = sha256_hex(remote_rewritten.as_bytes());
    let final_to_write =
        import_rewriter::inject_metadata(remote_rewritten, &fs.expected_hash, &local_hash);

    let path = resolve_safe_target_path(&fs.target_path)?;
    atomic_write(&path, &final_to_write)?;
    crate::utils::dart_formatter::format_and_refresh_metadata(&path);
    logger::stdout(&format!("  - Updated {}", fs.file.name));
    Ok(())
}

#[cfg(test)]
#[path = "diff_tests.rs"]
mod tests;
