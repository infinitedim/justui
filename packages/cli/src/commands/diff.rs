use anyhow::{Context, Result};
use std::collections::HashSet;

use crate::commands::add::{
    AddComponentOptions, InstallDirs, PubDepsPolicy, add_component_with_overwrite_root_only,
    confirm_missing_pub_deps, install_pub_dependencies, load_config_strict,
    maybe_register_theme_extension, parse_expected_sha256, resolve_safe_project_path, sha256_hex,
    write_file_backup,
};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryIndex};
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
    target_path: ProjectRelPath,
    status_type: DiffStatusType,
    local_content: String,
    expected_hash: Sha256Hex,
}

/// Classifies a locally-installed file's sync status against the registry.
///
/// Uses the `justui-meta: registry=<hash> local=<hash>` header (see
/// `import_rewriter`) to distinguish a genuine local edit from the fact that
/// installed content is rewritten (import paths, constructor syntax) and so
/// never equals the registry's raw checksum by itself. Falls back to a
/// direct content-hash comparison only for files with no metadata header
/// (installs predating the header, or hand-added files).
pub(crate) fn classify_status(local_content: &str, expected_hash: &Sha256Hex) -> DiffStatusType {
    if let Some(meta) = import_rewriter::parse_metadata(local_content) {
        let local_clean = import_rewriter::strip_metadata(local_content);
        let current_local_hash = sha256_hex(local_clean.as_bytes());
        if current_local_hash == meta.local_hash {
            if meta.registry_hash == expected_hash.as_str() {
                DiffStatusType::UpToDate
            } else {
                DiffStatusType::UpdateAvailable
            }
        } else if meta.registry_hash == expected_hash.as_str() {
            DiffStatusType::LocallyModified
        } else {
            DiffStatusType::Conflict
        }
    } else if sha256_hex(local_content.as_bytes()) == expected_hash.as_str() {
        DiffStatusType::UpToDate
    } else {
        DiffStatusType::LocallyModified
    }
}

/// Compares installed components against the registry and optionally applies updates.
///
/// # Errors
/// Returns an error if the workspace config or registry index cannot be loaded,
/// the registry is untrusted, a remote download fails or fails checksum checks,
/// a local file cannot be read, a target path escapes the project root, or
/// required `pubDependencies` lack confirmation in non-interactive mode.
pub fn run(
    component_name: Option<&str>,
    verbose: bool,
    accept: bool,
    auto_yes: bool,
) -> Result<()> {
    let config = load_config_strict()?;
    crate::utils::trust_store::ensure_registry_trusted(
        &config.registry_url,
        crate::utils::trust_store::get_trust_registry_flag(),
    )?;

    let client = RegistryClient::new(config.registry_url.clone());
    let index = client.fetch_index().context("failed to run diff")?;

    let target_components = select_target_components(&index, &config, component_name)?;
    if target_components.is_empty() {
        logger::info("No installed components found.");
        return Ok(());
    }
    for component in target_components {
        diff_single_component(
            component, &index, &client, &config, verbose, accept, auto_yes,
        )?;
    }
    Ok(())
}

fn is_component_installed(
    component: &crate::registry::RegistryComponent,
    config: &JustUIConfig,
) -> Result<bool> {
    let target_dir = component.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );
    for file in component.files_for_preset(&config.preset) {
        let raw_target =
            std::path::Path::new(&target_dir).join(component.local_file_name(&file.name));
        let (_, local_path) = resolve_safe_project_path(&raw_target)?;
        match std::fs::symlink_metadata(&local_path) {
            Ok(_) => return Ok(true),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => {
                return Err(e)
                    .with_context(|| format!("checking local file {}", local_path.display()));
            }
        }
    }
    Ok(false)
}

fn select_target_components<'a>(
    index: &'a RegistryIndex,
    config: &JustUIConfig,
    component_name: Option<&str>,
) -> Result<Vec<&'a crate::registry::RegistryComponent>> {
    if let Some(name) = component_name {
        let found = index
            .components
            .iter()
            .find(|c| c.name == name)
            .ok_or_else(|| {
                anyhow::anyhow!(
                    "Failed to run diff for \"{name}\": Component \"{name}\" not found in registry"
                )
            })?;
        return Ok(vec![found]);
    }
    for dir in [
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    ] {
        resolve_safe_project_path(std::path::Path::new(dir))?;
    }
    let mut installed = Vec::new();
    for component in &index.components {
        if is_component_installed(component, config)? {
            installed.push(component);
        }
    }
    Ok(installed)
}

fn render_component_diff(
    files_status: &[DiffFileStatus],
    changed_files: &[usize],
    remote_rewritten_map: &std::collections::HashMap<usize, String>,
    verbose: bool,
) {
    if verbose {
        for &idx in changed_files {
            if let Some(rr) = remote_rewritten_map.get(&idx) {
                print_line_diff(
                    &files_status[idx].file.name,
                    &files_status[idx].local_content,
                    rr,
                );
            }
        }
    } else {
        show_all_diffs(files_status, changed_files, remote_rewritten_map, 3);
    }
}

fn diff_single_component(
    component: &crate::registry::RegistryComponent,
    index: &RegistryIndex,
    client: &RegistryClient,
    config: &JustUIConfig,
    verbose: bool,
    accept: bool,
    pub_deps_auto_yes: bool,
) -> Result<()> {
    logger::info(&format!(
        "Comparing component \"{}\" with registry...",
        component.name
    ));
    let target_dir = component.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );
    let files_status = collect_files_status(component, config, &target_dir)?;
    log_files_status(&files_status);

    let changed_files: Vec<usize> = files_status
        .iter()
        .enumerate()
        .filter(|(_, fs)| fs.status_type != DiffStatusType::UpToDate)
        .map(|(i, _)| i)
        .collect();
    if changed_files.is_empty() {
        return Ok(());
    }

    let remote_rewritten_map = fetch_and_rewrite_changed_files(
        &files_status,
        &changed_files,
        &component.name,
        index,
        client,
        config,
    )?;
    render_component_diff(
        &files_status,
        &changed_files,
        &remote_rewritten_map,
        verbose,
    );

    if accept {
        return apply_accepted_component(
            &component.name,
            index,
            client,
            config,
            pub_deps_auto_yes,
            true,
        );
    }
    if pub_deps_auto_yes {
        return Ok(());
    }
    if prompt::is_interactive() {
        prompt_diff_action(
            component,
            index,
            config,
            &target_dir,
            &files_status,
            &changed_files,
            &remote_rewritten_map,
            pub_deps_auto_yes,
        )?;
    }
    Ok(())
}

fn collect_files_status(
    component: &crate::registry::RegistryComponent,
    config: &JustUIConfig,
    target_dir: &str,
) -> Result<Vec<DiffFileStatus>> {
    let mut files_status = Vec::new();
    for file in component.files_for_preset(&config.preset) {
        let raw_target =
            std::path::Path::new(target_dir).join(component.local_file_name(&file.name));
        let (target_rel, local_file_path) = resolve_safe_project_path(&raw_target)?;
        let expected_hash = parse_expected_sha256(&file)?;

        let raw = match std::fs::read_to_string(&local_file_path) {
            Ok(content) => content,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                files_status.push(DiffFileStatus {
                    file: file.clone(),
                    target_path: target_rel,
                    status_type: DiffStatusType::Missing,
                    local_content: String::new(),
                    expected_hash,
                });
                continue;
            }
            Err(e) => {
                return Err(e)
                    .with_context(|| format!("reading local file {}", local_file_path.display()));
            }
        };
        let local_content = raw.replace("\r\n", "\n");
        let status_type = classify_status(&local_content, &expected_hash);
        let local_display = if import_rewriter::parse_metadata(&local_content).is_some() {
            import_rewriter::strip_metadata(&local_content)
        } else {
            local_content
        };
        files_status.push(DiffFileStatus {
            file: file.clone(),
            target_path: target_rel,
            status_type,
            local_content: local_display,
            expected_hash,
        });
    }
    Ok(files_status)
}

fn log_files_status(files_status: &[DiffFileStatus]) {
    for fs in files_status {
        match fs.status_type {
            DiffStatusType::UpToDate => logger::success(&format!("{}: Up to date.", fs.file.name)),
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
}

fn fetch_and_rewrite_changed_files(
    files_status: &[DiffFileStatus],
    changed_files: &[usize],
    component_name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    config: &JustUIConfig,
) -> Result<std::collections::HashMap<usize, String>> {
    let pkg_name = pubspec_editor::get_package_name(std::path::Path::new("pubspec.yaml"))
        .unwrap_or_else(|_| "flutter_app".to_string());
    let material_target =
        crate::utils::env_resolver::resolve_material_target(std::path::Path::new("."));
    let mut map = std::collections::HashMap::new();
    for &idx in changed_files {
        let fs = &files_status[idx];
        if fs.status_type == DiffStatusType::Missing {
            continue;
        }
        let remote_raw = fetch_and_verify_remote_file(client, &fs.file.path, &fs.expected_hash)?;
        let mut rr = import_rewriter::rewrite(
            &remote_raw,
            &fs.file.path,
            component_name,
            index,
            &config.components_dir,
            &config.tokens_dir,
            &config.shared_dir,
            &config.preset,
            &pkg_name,
        );
        rr = crate::utils::constructor_transpiler::apply_dart_target(&rr, config.dart_target);
        rr = crate::utils::env_resolver::apply_material_target(&rr, material_target);
        map.insert(idx, rr);
    }
    Ok(map)
}

fn apply_accepted_component(
    component_name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    config: &JustUIConfig,
    pub_deps_auto_yes: bool,
    accept_overwrite: bool,
) -> Result<()> {
    let resolved =
        crate::commands::add::resolve_all_components(&[component_name.to_string()], index)?;
    let install_pub_deps = confirm_missing_pub_deps(&resolved, index, pub_deps_auto_yes)?;
    logger::stdout("[auto] Applying all changes");
    let mut visited = HashSet::new();
    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: &config.components_dir,
            tokens: &config.tokens_dir,
            shared: &config.shared_dir,
        },
        dry_run: false,
        show_diff: false,
        auto_yes: true,
        pb: None,
        preset: &config.preset,
        dart_target: config.dart_target,
        pub_deps_policy: if install_pub_deps {
            PubDepsPolicy::Install
        } else {
            PubDepsPolicy::Skip
        },
    };
    add_component_with_overwrite_root_only(
        component_name,
        index,
        client,
        &mut visited,
        &opts,
        accept_overwrite,
    )?;
    logger::success("All changes applied successfully.");
    Ok(())
}

#[expect(clippy::too_many_arguments, reason = "interactive diff action context")]
fn apply_interactive_changes(
    component: &crate::registry::RegistryComponent,
    index: &RegistryIndex,
    config: &JustUIConfig,
    target_dir: &str,
    files_status: &[DiffFileStatus],
    selected_indices: &[usize],
    remote_rewritten_map: &std::collections::HashMap<usize, String>,
    pub_deps_auto_yes: bool,
) -> Result<usize> {
    let to_apply: Vec<usize> = selected_indices
        .iter()
        .copied()
        .filter(|idx| remote_rewritten_map.contains_key(idx))
        .collect();
    if to_apply.is_empty() {
        return Ok(0);
    }

    let install_pub_deps = confirm_missing_pub_deps(
        std::slice::from_ref(&component.name),
        index,
        pub_deps_auto_yes,
    )?;
    let pkg_name = pubspec_editor::get_package_name(std::path::Path::new("pubspec.yaml"))
        .unwrap_or_else(|_| "flutter_app".to_string());

    for &idx in &to_apply {
        let fs = &files_status[idx];
        let rr = &remote_rewritten_map[&idx];
        let (path, final_content) = write_diff_file_with_backup(fs, rr)?;
        let local_file_name = component.local_file_name(&fs.file.name);
        if local_file_name.ends_with("_theme.dart") {
            maybe_register_theme_extension(
                &path,
                &final_content,
                target_dir,
                &config.tokens_dir,
                &pkg_name,
                &local_file_name,
                false,
            )?;
        }
    }
    if install_pub_deps && !component.pub_dependencies.is_empty() {
        install_pub_dependencies(&component.pub_dependencies)?;
    }
    Ok(to_apply.len())
}

#[expect(clippy::too_many_arguments, reason = "interactive diff prompt inputs")]
fn prompt_diff_action(
    component: &crate::registry::RegistryComponent,
    index: &RegistryIndex,
    config: &JustUIConfig,
    target_dir: &str,
    files_status: &[DiffFileStatus],
    changed_files: &[usize],
    remote_rewritten_map: &std::collections::HashMap<usize, String>,
    pub_deps_auto_yes: bool,
) -> Result<()> {
    loop {
        logger::stdout(
            "\nOptions:\n  [a] Apply all changes\n  [s] Select changes to apply\n  [v] View full diff\n  [q] Quit",
        );
        match prompt::ask("Choose option", "q")?.to_lowercase().as_str() {
            "q" => return Ok(()),
            "v" => show_all_diffs(files_status, changed_files, remote_rewritten_map, 99999),
            "a" => {
                apply_interactive_changes(
                    component,
                    index,
                    config,
                    target_dir,
                    files_status,
                    changed_files,
                    remote_rewritten_map,
                    pub_deps_auto_yes,
                )?;
                logger::success("All changes applied successfully.");
                return Ok(());
            }
            "s" => {
                let mut chosen = Vec::new();
                for &idx in changed_files {
                    let fs = &files_status[idx];
                    if remote_rewritten_map.contains_key(&idx)
                        && prompt::confirm(
                            &format!("Apply changes to \"{}\"?", fs.file.name),
                            false,
                        )?
                    {
                        chosen.push(idx);
                    }
                }
                apply_interactive_changes(
                    component,
                    index,
                    config,
                    target_dir,
                    files_status,
                    &chosen,
                    remote_rewritten_map,
                    pub_deps_auto_yes,
                )?;
                logger::success("Selected changes applied successfully.");
                return Ok(());
            }
            _ => logger::error("Invalid option."),
        }
    }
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

fn format_line_diff_lines(file_name: &str, local: &str, remote: &str) -> Vec<String> {
    let file_name = logger::terminal_text(file_name);
    let mut lines = vec![format!("\n--- Line-by-line diff for {file_name} ---")];
    for entry in diff_formatter::calculate_diff(local, remote) {
        let text = logger::terminal_text(&entry.text);
        match entry.kind {
            diff_formatter::DiffKind::Unchanged => {}
            diff_formatter::DiffKind::Removed => {
                let output = format!("- [Line {}] {text}", entry.local_line_num);
                lines.push(logger::paint_stdout(&output, 31).into_owned());
            }
            diff_formatter::DiffKind::Added => {
                let output = format!("+ [Line {}] {text}", entry.remote_line_num);
                lines.push(logger::paint_stdout(&output, 32).into_owned());
            }
        }
    }
    lines
}

fn print_line_diff(file_name: &str, local: &str, remote: &str) {
    for line in format_line_diff_lines(file_name, local, remote) {
        logger::stdout(&line);
    }
}

fn fetch_and_verify_remote_file(
    client: &RegistryClient,
    file_path: &str,
    expected_hash: &Sha256Hex,
) -> Result<String> {
    let remote_raw = client
        .fetch_file_content(file_path)
        .with_context(|| format!("fetching {file_path}"))?;
    let downloaded_hash = Sha256Hex::from_bytes(remote_raw.as_bytes());
    if downloaded_hash != *expected_hash {
        return Err(anyhow::Error::new(crate::errors::CliError::Integrity {
            target: file_path.to_string(),
            expected: expected_hash.to_string(),
            actual: downloaded_hash.to_string(),
        }));
    }
    Ok(remote_raw)
}

fn write_diff_file_with_backup(
    fs: &DiffFileStatus,
    remote_rewritten: &str,
) -> Result<(std::path::PathBuf, String)> {
    let local_hash = sha256_hex(remote_rewritten.as_bytes());
    let final_to_write =
        import_rewriter::inject_metadata(remote_rewritten, fs.expected_hash.as_str(), &local_hash);

    let path = safe_join(std::path::Path::new("."), &fs.target_path)
        .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))?;
    let mut backup_os = fs.target_path.as_path().as_os_str().to_os_string();
    backup_os.push(".bak");
    let backup_rel =
        ProjectRelPath::new(backup_os).map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?;
    let backup_path = safe_join(std::path::Path::new("."), &backup_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))?;
    if path.exists() {
        write_file_backup(&path, &backup_path, &fs.file.name)?;
    }
    atomic_write(&path, &final_to_write)?;
    crate::utils::dart_formatter::format_and_refresh_metadata(&path)?;
    logger::stdout(&format!("  - Updated {}", fs.file.name));
    Ok((path, final_to_write))
}

#[cfg(test)]
fn apply_file_change(fs: &DiffFileStatus, remote_rewritten: &str) -> Result<()> {
    let _ = write_diff_file_with_backup(fs, remote_rewritten)?;
    Ok(())
}

#[cfg(test)]
#[path = "diff_tests.rs"]
mod tests;
