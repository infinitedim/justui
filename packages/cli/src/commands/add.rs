#![expect(
    clippy::fn_params_excessive_bools,
    clippy::implicit_hasher,
    clippy::missing_errors_doc,
    clippy::similar_names,
    reason = "legacy: fix when touched"
)]

use anyhow::{Context, Result};
use regex::Regex;
use sha2::{Digest, Sha256};
use std::collections::HashSet;

use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryIndex};
use crate::utils::logger::SummaryItem;
use crate::utils::{diff_formatter, import_rewriter, logger, prompt, pubspec_editor};

#[derive(Default)]
pub struct DryRunStats {
    pub will_write: usize,
    pub skipped: usize,
    pub conflicts: usize,
}

impl DryRunStats {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn merge(&mut self, other: &DryRunStats) {
        self.will_write += other.will_write;
        self.skipped += other.skipped;
        self.conflicts += other.conflicts;
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum OperationStatus {
    Copied,
    UpToDate,
    SkippedLocalCustomization,
    Overwritten,
    ConflictResolvedOverwrite,
    ConflictResolvedSkip,
}

#[derive(Debug, Clone)]
pub struct OperationDetail {
    pub file_name: String,
    pub status: OperationStatus,
    pub path: String,
}

/// Target directory paths for installing a component.
pub(crate) struct InstallDirs<'a> {
    pub components: &'a str,
    pub tokens: &'a str,
    pub shared: &'a str,
}

/// Whether missing `pubDependencies` from `pubspec.yaml` are written.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum PubDepsPolicy {
    Install,
    Skip,
}

/// Options for installing a component from a registry into a project.
pub(crate) struct AddComponentOptions<'a> {
    pub dirs: InstallDirs<'a>,
    pub dry_run: bool,
    pub show_diff: bool,
    pub auto_yes: bool,
    pub pb: Option<&'a indicatif::ProgressBar>,
    pub preset: &'a str,
    pub dart_target: crate::utils::env_resolver::DartTarget,
    pub pub_deps_policy: PubDepsPolicy,
}

pub(crate) fn load_config_strict() -> Result<JustUIConfig> {
    let config_path = std::path::Path::new(JustUIConfig::CONFIG_FILE_NAME);
    match JustUIConfig::try_load_from_path(config_path) {
        Ok(config) => Ok(config),
        Err(crate::errors::ConfigError::NotFound(_)) => {
            anyhow::bail!(
                "Project not initialized. Please run \"justui init\" in the root directory first."
            );
        }
        Err(e) => Err(anyhow::Error::new(e)
            .context(format!("failed to load {}", JustUIConfig::CONFIG_FILE_NAME))),
    }
}

fn normalize_lexical(path: &std::path::Path) -> std::path::PathBuf {
    use std::path::Component;

    let mut out = std::path::PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                if out.as_os_str().is_empty()
                    || matches!(out.components().next_back(), Some(Component::ParentDir))
                {
                    out.push(comp);
                } else {
                    out.pop();
                }
            }
            _ => out.push(comp),
        }
    }
    out
}

fn is_dir_nested(parent: &str, child: &str) -> bool {
    let parent_norm = normalize_lexical(std::path::Path::new(parent));
    let child_norm = normalize_lexical(std::path::Path::new(child));
    child_norm.starts_with(parent_norm)
}

fn load_add_config() -> Result<JustUIConfig> {
    let config = load_config_strict()?;

    if !is_dir_nested(&config.components_dir, &config.shared_dir) {
        logger::warning(&format!(
            "shared_dir ('{}') is not nested under components_dir ('{}').\n\
             This is unusual and may cause shared component imports to resolve incorrectly.\n\
             If this is unintentional, fix it in {} and re-run.",
            config.shared_dir,
            config.components_dir,
            JustUIConfig::CONFIG_FILE_NAME
        ));
    }

    Ok(config)
}

fn fetch_trusted_index(
    registry_url: &str,
    dry_run: bool,
) -> Result<(RegistryClient, RegistryIndex)> {
    use crate::utils::trust_store;

    if dry_run {
        trust_store::ensure_registry_trusted_for_preview(registry_url)?;
    } else {
        trust_store::ensure_registry_trusted(registry_url, trust_store::get_trust_registry_flag())?;
    }

    let pb_index = indicatif::ProgressBar::new_spinner();
    pb_index.set_message("Fetching registry index...");
    pb_index.enable_steady_tick(std::time::Duration::from_millis(100));

    let client = RegistryClient::new(registry_url.to_string());
    let index = match client.fetch_index() {
        Ok(idx) => {
            pb_index.finish_and_clear();
            idx
        }
        Err(e) => {
            pb_index.finish_and_clear();
            return Err(e.context("failed to add components"));
        }
    };
    Ok((client, index))
}

fn ensure_selection_args(
    components: &[String],
    all: bool,
    auto_yes: bool,
    overwrite: bool,
) -> Result<()> {
    if !all && components.is_empty() && (auto_yes || overwrite) {
        logger::hint("pass component names or --all to install all components");
        return Err(anyhow::Error::new(crate::errors::CliError::Usage(
            "no components specified".to_string(),
        )));
    }
    Ok(())
}

fn select_components_to_add(
    components: Vec<String>,
    index: &RegistryIndex,
    all: bool,
) -> Result<Vec<String>> {
    if all {
        return Ok(index.components.iter().map(|c| c.name.clone()).collect());
    }
    if !components.is_empty() {
        return Ok(components);
    }
    let component_names: Vec<String> = index
        .components
        .iter()
        .map(|c| format!("{} ({})", c.name, c.description))
        .collect();
    if component_names.is_empty() {
        anyhow::bail!("No components found in the registry.");
    }
    logger::stdout("Select components to add:");
    let refs: Vec<&str> = component_names.iter().map(String::as_str).collect();
    let selected = prompt::select_multiple("Choose components", &refs)?;
    if selected.is_empty() {
        logger::warning("No components selected.");
        return Ok(Vec::new());
    }
    Ok(selected
        .into_iter()
        .map(|idx| index.components[idx].name.clone())
        .collect())
}

pub(crate) fn resolve_all_components(
    components_to_add: &[String],
    index: &RegistryIndex,
) -> Result<Vec<String>> {
    let mut resolved = Vec::new();
    let mut visited = HashSet::new();
    for comp_name in components_to_add {
        resolve_dependencies_recursive(comp_name, index, &mut visited, &mut resolved)
            .map_err(|e| anyhow::anyhow!("Dependency resolution error: {e}"))?;
    }
    Ok(resolved)
}

/// Shows missing `pubDependencies` from `pubspec.yaml` and requires user or `-y` confirmation.
pub(crate) fn confirm_missing_pub_deps(
    resolved_components: &[String],
    index: &RegistryIndex,
    auto_yes: bool,
) -> Result<bool> {
    let (_, pubspec_path) = resolve_safe_project_path(std::path::Path::new("pubspec.yaml"))?;
    let doc: Option<serde_json::Value> = match std::fs::read_to_string(&pubspec_path) {
        Ok(content) if content.trim().is_empty() => None,
        Ok(content) => {
            let parsed: serde_json::Value = serde_saphyr::from_str(&content)
                .with_context(|| format!("parsing {}", pubspec_path.display()))?;
            anyhow::ensure!(
                parsed.is_object() || parsed.is_null(),
                "expected a mapping in {}",
                pubspec_path.display()
            );
            Some(parsed)
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(e).with_context(|| format!("reading {}", pubspec_path.display())),
    };
    let existing_deps = doc.as_ref().and_then(|d| d.get("dependencies"));

    let mut missing_pub_deps: Vec<(String, String)> = Vec::new();
    for comp_name in resolved_components {
        let Some(comp) = index.components.iter().find(|c| c.name == *comp_name) else {
            continue;
        };
        for (dep, ver) in &comp.pub_dependencies {
            let present = existing_deps.and_then(|d| d.get(dep)).is_some();
            if !present && !missing_pub_deps.iter().any(|(d, _)| d == dep) {
                missing_pub_deps.push((dep.clone(), ver.clone()));
            }
        }
    }

    if missing_pub_deps.is_empty() || auto_yes {
        return Ok(true);
    }
    if !crate::utils::prompt::is_interactive() {
        logger::hint("use -y to run non-interactively");
        return Err(anyhow::Error::new(crate::errors::CliError::Usage(
            "adding required pub dependencies requires confirmation".to_string(),
        )));
    }
    logger::stdout("The following pub dependencies will be added to pubspec.yaml:");
    for (dep, ver) in &missing_pub_deps {
        logger::stdout(&format!("  - {dep}: \"{ver}\""));
    }
    if !prompt::confirm("Add these dependencies to pubspec.yaml?", true)? {
        logger::warning("Skipping pub dependency installation.");
        return Ok(false);
    }
    Ok(true)
}

fn create_add_progress_bar(
    resolved_components: &[String],
    index: &RegistryIndex,
    preset: &str,
    effective_dry_run: bool,
) -> Option<indicatif::ProgressBar> {
    let total_files: usize = resolved_components
        .iter()
        .map(|name| {
            index
                .components
                .iter()
                .find(|c| c.name == *name)
                .map_or(0, |c| c.files_for_preset(preset).len())
        })
        .sum();
    if effective_dry_run || total_files == 0 {
        return None;
    }
    let bar = indicatif::ProgressBar::new(total_files as u64);
    let style = indicatif::ProgressStyle::default_bar()
        .template("{spinner:.green} [{elapsed_precise}] [{bar:40.cyan/blue}] {pos}/{len} {msg}")
        .unwrap_or_else(|_| indicatif::ProgressStyle::default_bar())
        .progress_chars("#>-");
    bar.set_style(style);
    bar.set_message("Copying component files...");
    Some(bar)
}

fn format_add_detail_lines(all_details: &[OperationDetail]) -> Vec<String> {
    let ok_mark = logger::paint_stdout("\u{2714}", 32);
    let warn_mark = logger::paint_stdout("\u{26a0}", 33);
    let mut copied_count = 0usize;
    let mut skipped_count = 0usize;
    let mut success_details = Vec::new();
    let mut skip_details = Vec::new();
    for detail in all_details {
        match detail.status {
            OperationStatus::Copied
            | OperationStatus::Overwritten
            | OperationStatus::ConflictResolvedOverwrite => {
                let tag = match detail.status {
                    OperationStatus::Copied => "New",
                    OperationStatus::Overwritten => "Updated",
                    _ => "Conflict overwritten",
                };
                copied_count += 1;
                success_details.push(format!(
                    "  {ok_mark} {} ({tag}) -> {}",
                    detail.file_name, detail.path
                ));
            }
            _ => {
                let tag = match detail.status {
                    OperationStatus::UpToDate => "Up-to-date",
                    OperationStatus::SkippedLocalCustomization => "Skipped, local customization",
                    _ => "Conflict skipped",
                };
                skipped_count += 1;
                skip_details.push(format!(
                    "  {warn_mark} {} ({tag}) -> {}",
                    detail.file_name, detail.path
                ));
            }
        }
    }
    let mut lines = vec![String::new()];
    if copied_count > 0 {
        lines.push(format!("{ok_mark} {copied_count} file(s) added/updated:"));
        lines.extend(success_details);
    }
    if skipped_count > 0 {
        lines.push(format!("{warn_mark} {skipped_count} file(s) skipped:"));
        lines.extend(skip_details);
    }
    lines
}

fn print_add_details(all_details: &[OperationDetail]) {
    for line in format_add_detail_lines(all_details) {
        logger::stdout(&line);
    }
}

fn print_add_summary(
    components_to_add: &[String],
    index: &RegistryIndex,
    config: &JustUIConfig,
    dry_run: bool,
) {
    let mut summary_items: Vec<SummaryItem> = Vec::new();
    for name in components_to_add {
        if let Some(component) = index.components.iter().find(|c| c.name == *name) {
            let target_dir = component.install_dir(
                &config.components_dir,
                &config.tokens_dir,
                &config.shared_dir,
            );
            summary_items.push(SummaryItem {
                label: name.clone(),
                value: format!("v{}  {}", component.version, target_dir),
            });
        }
    }
    if !summary_items.is_empty() && !dry_run {
        logger::success("Components added successfully");
        logger::summary(
            &format!("{} component(s) added successfully", summary_items.len()),
            &summary_items,
        );
    }
}

fn format_batch_error(dry_run: bool, failed_name: &str, succeeded: &[&str]) -> String {
    let verb = if dry_run { "plan" } else { "add" };
    let suffix = if dry_run {
        ""
    } else {
        "; some files or dependencies may already have changed"
    };
    if succeeded.is_empty() {
        format!("failed to {verb} component {failed_name}{suffix}")
    } else {
        format!(
            "failed to {verb} component {failed_name} (succeeded: {}){suffix}",
            succeeded.join(", ")
        )
    }
}

fn execute_add_batch(
    components_to_add: &[String],
    index: &RegistryIndex,
    client: &RegistryClient,
    config: &JustUIConfig,
    pb_files: Option<&indicatif::ProgressBar>,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
) -> Result<()> {
    let mut visited = HashSet::new();
    let mut total_stats = DryRunStats::new();
    let mut all_details = Vec::new();
    let mut succeeded: Vec<&str> = Vec::new();
    let mut pubspec_backup_origin: Option<Vec<u8>> = None;
    let mut failure: Option<(&str, anyhow::Error)> = None;

    for comp_name in components_to_add {
        match add_component_inner(
            comp_name,
            index,
            client,
            &mut visited,
            opts,
            overwrite,
            overwrite,
            &mut pubspec_backup_origin,
        ) {
            Ok((stats, details)) => {
                total_stats.merge(&stats);
                all_details.extend(details);
                succeeded.push(comp_name.as_str());
            }
            Err(e) => {
                failure = Some((comp_name.as_str(), e));
                break;
            }
        }
    }

    if let Some(bar) = pb_files {
        bar.finish_with_message("Done!");
    }
    if let Some((failed_name, e)) = failure {
        return Err(e.context(format_batch_error(opts.dry_run, failed_name, &succeeded)));
    }
    if opts.dry_run {
        logger::stdout(&format!(
            "\nDry-run summary: {} files to write, {} skipped, {} conflicts",
            total_stats.will_write, total_stats.skipped, total_stats.conflicts
        ));
    } else {
        print_add_details(&all_details);
    }
    print_add_summary(components_to_add, index, config, opts.dry_run);
    Ok(())
}

/// Installs selected components from the configured registry into the project.
///
/// # Errors
/// Returns an error if config/registry cannot be read, the registry or `pubDependencies`
/// prompt is rejected, downloads fail checksum checks, or a target path is unsafe.
pub fn run(
    components: Vec<String>,
    dry_run: bool,
    show_diff: bool,
    all: bool,
    overwrite: bool,
    auto_yes: bool,
) -> Result<()> {
    let effective_dry_run = dry_run || show_diff;
    let config = load_add_config()?;
    ensure_selection_args(&components, all, auto_yes, overwrite)?;
    let (client, index) = fetch_trusted_index(&config.registry_url, effective_dry_run)?;
    let components_to_add = select_components_to_add(components, &index, all)?;
    if components_to_add.is_empty() {
        return Ok(());
    }

    let resolved_components = resolve_all_components(&components_to_add, &index)?;
    let install_pub_deps = if effective_dry_run {
        true
    } else {
        confirm_missing_pub_deps(&resolved_components, &index, auto_yes)?
    };
    let pb_files = create_add_progress_bar(
        &resolved_components,
        &index,
        &config.preset,
        effective_dry_run,
    );
    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: &config.components_dir,
            tokens: &config.tokens_dir,
            shared: &config.shared_dir,
        },
        dry_run: effective_dry_run,
        show_diff,
        auto_yes,
        pb: pb_files.as_ref(),
        preset: &config.preset,
        dart_target: config.dart_target,
        pub_deps_policy: if install_pub_deps {
            PubDepsPolicy::Install
        } else {
            PubDepsPolicy::Skip
        },
    };
    execute_add_batch(
        &components_to_add,
        &index,
        &client,
        &config,
        pb_files.as_ref(),
        &opts,
        overwrite,
    )
}

pub fn resolve_dependencies_recursive(
    name: &str,
    index: &RegistryIndex,
    visited: &mut HashSet<String>,
    resolved: &mut Vec<String>,
) -> Result<()> {
    let mut stack = Vec::new();
    resolve_deps_inner(name, index, visited, &mut stack, resolved)
}

fn resolve_deps_inner(
    name: &str,
    index: &RegistryIndex,
    visited: &mut HashSet<String>,
    stack: &mut Vec<String>,
    resolved: &mut Vec<String>,
) -> Result<()> {
    if stack.iter().any(|s| s == name) {
        let mut cycle_path = stack.join(" -> ");
        cycle_path.push_str(" -> ");
        cycle_path.push_str(name);
        anyhow::bail!("dependency cycle detected: {cycle_path}");
    }
    if visited.contains(name) {
        return Ok(());
    }

    let component = index
        .components
        .iter()
        .find(|c| c.name == name)
        .ok_or_else(|| anyhow::anyhow!("Component \"{name}\" not found in registry"))?;

    stack.push(name.to_string());
    for dep in &component.registry_dependencies {
        resolve_deps_inner(dep, index, visited, stack, resolved)?;
    }
    stack.pop();

    visited.insert(name.to_string());
    resolved.push(name.to_string());
    Ok(())
}

#[allow(
    clippy::too_many_arguments,
    reason = "legacy component installer signature"
)]
pub fn add_component(
    name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    components_dir: &str,
    tokens_dir: &str,
    shared_dir: &str,
    visited: &mut HashSet<String>,
    dry_run: bool,
    show_diff: bool,
    auto_yes: bool,
    pb: &Option<indicatif::ProgressBar>,
    preset: &str,
    dart_target: crate::utils::env_resolver::DartTarget,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    let opts = AddComponentOptions {
        dirs: InstallDirs {
            components: components_dir,
            tokens: tokens_dir,
            shared: shared_dir,
        },
        dry_run,
        show_diff,
        auto_yes,
        pb: pb.as_ref(),
        preset,
        dart_target,
        pub_deps_policy: PubDepsPolicy::Install,
    };
    add_component_with_options(name, index, client, visited, &opts)
}

pub(crate) fn add_component_with_options(
    name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    visited: &mut HashSet<String>,
    opts: &AddComponentOptions<'_>,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    let mut pubspec_backup_origin: Option<Vec<u8>> = None;
    add_component_inner(
        name,
        index,
        client,
        visited,
        opts,
        false,
        false,
        &mut pubspec_backup_origin,
    )
}

pub(crate) fn add_component_with_options_with_backup(
    name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    visited: &mut HashSet<String>,
    opts: &AddComponentOptions<'_>,
    pubspec_backup_origin: &mut Option<Vec<u8>>,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    add_component_inner(
        name,
        index,
        client,
        visited,
        opts,
        false,
        false,
        pubspec_backup_origin,
    )
}

/// Installs `name` with `overwrite` applied only to `name`, never to transitive `registryDependencies`.
pub(crate) fn add_component_with_overwrite_root_only(
    name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    visited: &mut HashSet<String>,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    let mut pubspec_backup_origin: Option<Vec<u8>> = None;
    add_component_inner(
        name,
        index,
        client,
        visited,
        opts,
        overwrite,
        false,
        &mut pubspec_backup_origin,
    )
}

pub(crate) fn parse_expected_sha256(
    file: &crate::registry::RegistryFile,
) -> Result<crate::utils::path_guard::Sha256Hex> {
    let raw = file
        .checksum
        .strip_prefix("sha256:")
        .unwrap_or(&file.checksum);
    crate::utils::path_guard::Sha256Hex::new(raw.trim())
        .map_err(|e| anyhow::anyhow!("Invalid registry checksum for \"{}\": {e}", file.name))
}

fn verify_downloaded_checksums(
    files: &[crate::registry::RegistryFile],
    contents: &[String],
) -> Result<Vec<crate::utils::path_guard::Sha256Hex>> {
    let mut expected_hashes = Vec::with_capacity(files.len());
    for (file, content) in files.iter().zip(contents) {
        let actual = crate::utils::path_guard::Sha256Hex::from_bytes(content.as_bytes());
        let expected = parse_expected_sha256(file)?;
        if actual != expected {
            return Err(anyhow::Error::new(crate::errors::CliError::Integrity {
                target: file.name.clone(),
                expected: expected.to_string(),
                actual: actual.to_string(),
            }));
        }
        expected_hashes.push(expected);
    }
    Ok(expected_hashes)
}

#[expect(clippy::too_many_arguments, reason = "recursive dependency installer")]
fn install_component_deps(
    deps: &[String],
    index: &RegistryIndex,
    client: &RegistryClient,
    visited: &mut HashSet<String>,
    opts: &AddComponentOptions<'_>,
    dep_overwrite: bool,
    overwrite_deps: bool,
    pubspec_backup_origin: &mut Option<Vec<u8>>,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    let mut stats = DryRunStats::new();
    let mut details = Vec::new();
    for dep in deps {
        let (dep_stats, dep_details) = add_component_inner(
            dep,
            index,
            client,
            visited,
            opts,
            dep_overwrite,
            overwrite_deps,
            pubspec_backup_origin,
        )?;
        stats.merge(&dep_stats);
        details.extend(dep_details);
    }
    Ok((stats, details))
}

fn install_component_files(
    component: &crate::registry::RegistryComponent,
    index: &RegistryIndex,
    client: &RegistryClient,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
    stats: &mut DryRunStats,
) -> Result<Vec<OperationDetail>> {
    let target_dir =
        component.install_dir(opts.dirs.components, opts.dirs.tokens, opts.dirs.shared);
    let files = component.files_for_preset(opts.preset);
    let downloaded_contents = download_component_files(client, &files)?;
    let expected_hashes = verify_downloaded_checksums(&files, &downloaded_contents)?;
    let mut details = Vec::with_capacity(files.len());
    for ((file, content), expected_hash) in files
        .iter()
        .zip(downloaded_contents.iter())
        .zip(expected_hashes.iter())
    {
        if let Some(bar) = opts.pb {
            bar.inc(1);
            bar.set_message(format!("Processing {}...", file.name));
        }
        let detail = process_and_install_file(
            component,
            file,
            content,
            expected_hash,
            index,
            &target_dir,
            opts,
            overwrite,
            stats,
        )?;
        details.push(detail);
    }
    Ok(details)
}

#[expect(clippy::too_many_arguments, reason = "component installer pipeline")]
fn add_component_inner(
    name: &str,
    index: &RegistryIndex,
    client: &RegistryClient,
    visited: &mut HashSet<String>,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
    overwrite_deps: bool,
    pubspec_backup_origin: &mut Option<Vec<u8>>,
) -> Result<(DryRunStats, Vec<OperationDetail>)> {
    if visited.contains(name) {
        return Ok((DryRunStats::new(), Vec::new()));
    }
    visited.insert(name.to_string());

    let component = index
        .components
        .iter()
        .find(|c| c.name == name)
        .ok_or_else(|| anyhow::anyhow!("Component \"{name}\" not found in registry"))?;

    let (mut stats, mut details) = install_component_deps(
        &component.registry_dependencies,
        index,
        client,
        visited,
        opts,
        overwrite && overwrite_deps,
        overwrite_deps,
        pubspec_backup_origin,
    )?;

    logger::info(&format!(
        "Adding component \"{}\" (v{})...",
        component.name, component.version
    ));
    details.extend(install_component_files(
        component, index, client, opts, overwrite, &mut stats,
    )?);

    if opts.pub_deps_policy == PubDepsPolicy::Install
        && !component.pub_dependencies.is_empty()
        && !opts.dry_run
    {
        install_pub_dependencies_tracked(&component.pub_dependencies, pubspec_backup_origin)?;
    }
    if !opts.dry_run {
        logger::success(&format!(
            "Component \"{}\" added successfully.",
            component.name
        ));
    }
    Ok((stats, details))
}

async fn fetch_files_async(
    client: &RegistryClient,
    files: &[crate::registry::RegistryFile],
) -> Result<Vec<String>> {
    use std::sync::Arc;
    use tokio::sync::Semaphore;
    use tokio::task::JoinSet;

    let semaphore = Arc::new(Semaphore::new(4));
    let mut join_set = JoinSet::new();
    for (idx, file) in files.iter().enumerate() {
        let sem = Arc::clone(&semaphore);
        let client_ref = client.clone();
        let path = file.path.clone();
        let name = file.name.clone();
        join_set.spawn(async move {
            let _permit = sem.acquire().await.map_err(|e| anyhow::anyhow!("{e}"))?;
            let body = client_ref
                .fetch_file_content_async(&path)
                .await
                .with_context(|| format!("failed to fetch \"{name}\""))?;
            Ok::<(usize, String), anyhow::Error>((idx, body))
        });
    }
    let mut results = vec![String::new(); files.len()];
    while let Some(res) = join_set.join_next().await {
        let (idx, content) = res.map_err(|e| anyhow::anyhow!("{e}"))??;
        results[idx] = content;
    }
    Ok(results)
}

fn download_component_files(
    client: &RegistryClient,
    files: &[crate::registry::RegistryFile],
) -> Result<Vec<String>> {
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread {
            return tokio::task::block_in_place(|| {
                handle.block_on(fetch_files_async(client, files))
            });
        }
        return std::thread::scope(|s| {
            s.spawn(|| {
                tokio::runtime::Builder::new_current_thread()
                    .enable_all()
                    .build()
                    .map_err(|e| anyhow::anyhow!("{e}"))?
                    .block_on(fetch_files_async(client, files))
            })
            .join()
            .unwrap_or_else(|_| Err(anyhow::anyhow!("worker thread panicked")))
        });
    }
    files
        .iter()
        .map(|file| {
            client
                .fetch_file_content(&file.path)
                .with_context(|| format!("failed to fetch \"{}\"", file.name))
        })
        .collect()
}

fn rewrite_verified_file(
    file: &crate::registry::RegistryFile,
    content: &str,
    expected_hash: &crate::utils::path_guard::Sha256Hex,
    comp_name: &str,
    index: &RegistryIndex,
    pkg_name: &str,
    opts: &AddComponentOptions<'_>,
) -> (String, String) {
    let mut rewritten = import_rewriter::rewrite(
        content,
        &file.path,
        comp_name,
        index,
        opts.dirs.components,
        opts.dirs.tokens,
        opts.dirs.shared,
        opts.preset,
        pkg_name,
    );
    rewritten =
        crate::utils::constructor_transpiler::apply_dart_target(&rewritten, opts.dart_target);
    let material_target =
        crate::utils::env_resolver::resolve_material_target(std::path::Path::new("."));
    rewritten = crate::utils::env_resolver::apply_material_target(&rewritten, material_target);

    let local_hash = sha256_hex(rewritten.as_bytes());
    let final_content =
        import_rewriter::inject_metadata(&rewritten, expected_hash.as_str(), &local_hash);
    (rewritten, final_content)
}

pub(crate) fn resolve_safe_project_path(
    target_path: &std::path::Path,
) -> Result<(crate::utils::path_guard::ProjectRelPath, std::path::PathBuf)> {
    let project_rel = if target_path.is_absolute() {
        let cwd = std::env::current_dir().context("determining current working directory")?;
        crate::utils::path_guard::ProjectRelPath::from_project_root(&cwd, target_path)
            .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    } else {
        crate::utils::path_guard::ProjectRelPath::new(target_path)
            .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    };
    let joined = crate::utils::path_guard::safe_join(std::path::Path::new("."), &project_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))?;
    Ok((project_rel, joined))
}

pub(crate) fn resolve_safe_project_file(
    target_dir: &str,
    file_name: &str,
) -> Result<(crate::utils::path_guard::ProjectRelPath, std::path::PathBuf)> {
    use crate::utils::path_guard::{ProjectRelPath, safe_join};
    let dir_path = std::path::Path::new(target_dir);
    let project_rel = if dir_path.is_absolute() {
        let cwd = std::env::current_dir().context("determining current working directory")?;
        let stripped = dir_path.strip_prefix(&cwd).map_err(|_| {
            anyhow::anyhow!(
                "Invalid target path: path escapes project root: {}",
                dir_path.display()
            )
        })?;
        if stripped.as_os_str().is_empty() {
            ProjectRelPath::from_segment(file_name)
                .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
        } else {
            ProjectRelPath::from_project_root(&cwd, dir_path)
                .and_then(|dir_rel| dir_rel.join_segment(file_name))
                .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
        }
    } else if !target_dir.is_empty()
        && !target_dir.contains(['\\', ':', '\0'])
        && dir_path
            .components()
            .all(|c| matches!(c, std::path::Component::CurDir))
    {
        ProjectRelPath::from_segment(file_name)
            .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    } else {
        ProjectRelPath::new(dir_path)
            .and_then(|dir_rel| dir_rel.join_segment(file_name))
            .map_err(|e| anyhow::anyhow!("Invalid target path: {e}"))?
    };
    let joined = safe_join(std::path::Path::new("."), &project_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))?;
    Ok((project_rel, joined))
}

fn resolve_component_target_path(
    target_dir: &str,
    local_file_name: &str,
) -> Result<std::path::PathBuf> {
    let (_, joined) = resolve_safe_project_file(target_dir, local_file_name)?;
    Ok(joined)
}

fn decide_file_write(
    target_path: &std::path::Path,
    local_file_name: &str,
    expected_hash: &str,
    rewritten_content: &str,
    final_content: &str,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
) -> Result<(bool, bool, String, OperationStatus)> {
    if !target_path.exists() {
        return Ok((true, false, String::new(), OperationStatus::Copied));
    }
    if opts.dry_run {
        return resolve_conflict_dry(
            target_path,
            local_file_name,
            expected_hash,
            rewritten_content,
            opts.auto_yes,
            overwrite,
        );
    }
    let (sw, st) = resolve_conflict(
        target_path,
        local_file_name,
        expected_hash,
        rewritten_content,
        final_content,
        opts.auto_yes,
        overwrite,
    )?;
    Ok((sw, false, String::new(), st))
}

pub(crate) fn write_file_backup(
    target_path: &std::path::Path,
    backup_path: &std::path::Path,
    local_file_name: &str,
) -> Result<()> {
    let original_bytes =
        std::fs::read(target_path).with_context(|| format!("reading {}", target_path.display()))?;
    crate::utils::path_guard::atomic_write(backup_path, &original_bytes)?;
    logger::stdout(&format!(
        "  - Backed up {local_file_name} to {}",
        backup_path.display()
    ));
    Ok(())
}

fn write_overwrite_backup(
    target_dir: &str,
    local_file_name: &str,
    target_path: &std::path::Path,
) -> Result<()> {
    let backup_name = format!("{local_file_name}.bak");
    let backup_path = resolve_component_target_path(target_dir, &backup_name)?;
    write_file_backup(target_path, &backup_path, local_file_name)
}

struct InstallTarget<'a> {
    target_dir: &'a str,
    local_file_name: &'a str,
    target_path: &'a std::path::Path,
    file_exists: bool,
    pkg_name: &'a str,
}

fn finalize_install_file(
    target: &InstallTarget<'_>,
    rewritten_content: &str,
    final_content: &str,
    expected_hash: &str,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
    stats: &mut DryRunStats,
) -> Result<OperationDetail> {
    let (should_write, conflict_detected, local_clean_for_diff, status) = decide_file_write(
        target.target_path,
        target.local_file_name,
        expected_hash,
        rewritten_content,
        final_content,
        opts,
        overwrite,
    )?;

    if opts.show_diff {
        print_file_diff(
            target.file_exists,
            target.local_file_name,
            &local_clean_for_diff,
            rewritten_content,
        );
    }
    if !opts.dry_run && should_write && target.file_exists {
        write_overwrite_backup(
            target.target_dir,
            target.local_file_name,
            target.target_path,
        )?;
    }
    write_or_log_file(
        target.target_path,
        target.target_dir,
        target.local_file_name,
        final_content,
        opts.dry_run,
        should_write,
        conflict_detected,
        stats,
    )?;

    if target.local_file_name.ends_with("_theme.dart") {
        maybe_register_theme_extension(
            target.target_path,
            final_content,
            target.target_dir,
            opts.dirs.tokens,
            target.pkg_name,
            target.local_file_name,
            opts.dry_run,
        )?;
    }
    Ok(OperationDetail {
        file_name: target.local_file_name.to_string(),
        status,
        path: std::path::Path::new(target.target_dir)
            .join(target.local_file_name)
            .display()
            .to_string(),
    })
}

#[expect(clippy::too_many_arguments, reason = "install pipeline inputs")]
fn process_and_install_file(
    component: &crate::registry::RegistryComponent,
    file: &crate::registry::RegistryFile,
    content: &str,
    expected_hash: &crate::utils::path_guard::Sha256Hex,
    index: &RegistryIndex,
    target_dir: &str,
    opts: &AddComponentOptions<'_>,
    overwrite: bool,
    stats: &mut DryRunStats,
) -> Result<OperationDetail> {
    let pkg_name = pubspec_editor::get_package_name(std::path::Path::new("pubspec.yaml"))
        .unwrap_or_else(|_| "flutter_app".to_string());
    let (rewritten_content, final_content) = rewrite_verified_file(
        file,
        content,
        expected_hash,
        &component.name,
        index,
        &pkg_name,
        opts,
    );

    let local_file_name = component.local_file_name(&file.name);
    let target_path = resolve_component_target_path(target_dir, &local_file_name)?;
    let target = InstallTarget {
        target_dir,
        local_file_name: &local_file_name,
        target_path: &target_path,
        file_exists: target_path.exists(),
        pkg_name: &pkg_name,
    };
    finalize_install_file(
        &target,
        &rewritten_content,
        &final_content,
        expected_hash.as_str(),
        opts,
        overwrite,
        stats,
    )
}

fn format_new_file_header(name: &str) -> String {
    let name = logger::terminal_text(name);
    format!("[registry] {name} (new file)")
}

fn print_file_diff(file_exists: bool, name: &str, local_clean: &str, rewritten: &str) {
    if file_exists {
        diff_formatter::print_unified_diff(name, local_clean, rewritten, 3);
    } else {
        logger::stdout(&format_new_file_header(name));
        for line in rewritten.lines() {
            let line = logger::terminal_text(line);
            logger::stdout(&format!("+ {line}"));
        }
    }
}

#[expect(clippy::too_many_arguments, reason = "dry-run vs atomic write sink")]
fn write_or_log_file(
    target_path: &std::path::Path,
    target_dir: &str,
    local_file_name: &str,
    final_content: &str,
    dry_run: bool,
    should_write: bool,
    conflict_detected: bool,
    stats: &mut DryRunStats,
) -> Result<()> {
    if dry_run {
        if conflict_detected {
            stats.conflicts += 1;
            logger::stdout(&format!(
                "  [dry-run] Conflict (will write if selected): {local_file_name}"
            ));
        } else if should_write {
            stats.will_write += 1;
            logger::stdout(&format!(
                "  [dry-run] Will write: {}",
                target_path.display()
            ));
        } else {
            stats.skipped += 1;
        }
    } else if should_write {
        crate::utils::path_guard::atomic_write(target_path, final_content)?;
        crate::utils::dart_formatter::format_and_refresh_metadata(target_path)?;
        logger::stdout(&format!(
            "  - Copied {local_file_name} to {}",
            std::path::Path::new(target_dir).display()
        ));
    }
    Ok(())
}

fn dart_import_uri(pkg_name: &str, target_dir: &str, local_file_name: &str) -> String {
    let normalized = target_dir.replace('\\', "/");
    let trimmed = normalized.trim_matches('/');
    let clean_dir = if trimmed == "lib" {
        ""
    } else {
        trimmed
            .strip_prefix("lib/")
            .map_or(trimmed, |r| r.trim_matches('/'))
    };
    if clean_dir.is_empty() {
        format!("package:{pkg_name}/{local_file_name}")
    } else {
        format!("package:{pkg_name}/{clean_dir}/{local_file_name}")
    }
}

fn theme_material_candidates(
    tokens_rel: &crate::utils::path_guard::ProjectRelPath,
) -> Result<Vec<crate::utils::path_guard::ProjectRelPath>> {
    use crate::utils::path_guard::ProjectRelPath;
    let raw = [
        tokens_rel
            .join_segment("theme")
            .and_then(|p| p.join_segment("theme_data_material.dart"))?,
        tokens_rel.join_segment("theme_data_material.dart")?,
        ProjectRelPath::new("lib/core/theme/theme_data_material.dart")?,
        ProjectRelPath::new("lib/core/theme_data_material.dart")?,
    ];
    let mut unique = Vec::new();
    for path in raw {
        if !unique.contains(&path) {
            unique.push(path);
        }
    }
    Ok(unique)
}

pub(crate) fn maybe_register_theme_extension(
    target_path: &std::path::Path,
    final_content: &str,
    target_dir: &str,
    tokens_dir: &str,
    pkg_name: &str,
    local_file_name: &str,
    dry_run: bool,
) -> Result<()> {
    let theme_content = match std::fs::read_to_string(target_path) {
        Ok(content) => content,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => final_content.to_string(),
        Err(e) => {
            return Err(e).with_context(|| format!("reading theme file {}", target_path.display()));
        }
    };
    let Some(theme_class) = extract_theme_class_name(&theme_content) else {
        return Ok(());
    };
    let import_uri = dart_import_uri(pkg_name, target_dir, local_file_name);
    let (tokens_rel, _) = resolve_safe_project_path(std::path::Path::new(tokens_dir))?;
    let cwd = std::env::current_dir().context("determining current working directory")?;
    for candidate in theme_material_candidates(&tokens_rel)? {
        let theme_file = crate::utils::path_guard::safe_join(std::path::Path::new("."), &candidate)
            .map_err(|e| anyhow::anyhow!("Unsafe target path: {e}"))?;
        if !theme_file.exists() {
            continue;
        }
        if dry_run {
            logger::stdout(&format!(
                "  - [DRY-RUN] Would register {theme_class}.defaults in {}",
                theme_file.display()
            ));
            break;
        }
        // Pass an absolute path so theme_editor does not re-parse Windows `.\` separators.
        let abs_theme_file = cwd.join(candidate.as_path());
        if crate::utils::theme_editor::register_theme_extension(
            &abs_theme_file,
            pkg_name,
            &import_uri,
            &theme_class,
        )? {
            logger::stdout(&format!(
                "  - Registered {theme_class}.defaults in {}",
                theme_file.display()
            ));
            break;
        }
    }
    Ok(())
}

pub(crate) fn install_pub_dependencies(
    pub_deps: &std::collections::HashMap<String, String>,
) -> Result<()> {
    let mut origin = None;
    install_pub_dependencies_tracked(pub_deps, &mut origin)
}

fn install_pub_dependencies_tracked(
    pub_deps: &std::collections::HashMap<String, String>,
    backup_origin: &mut Option<Vec<u8>>,
) -> Result<()> {
    let (pubspec_rel, safe_pubspec) =
        resolve_safe_project_path(std::path::Path::new("pubspec.yaml"))?;
    let (_, safe_backup) = resolve_safe_project_path(std::path::Path::new("pubspec.yaml.bak"))?;
    // Pass an absolute path so pubspec_editor does not re-parse Windows `.\` separators.
    let abs_pubspec = std::env::current_dir()
        .context("determining current working directory")?
        .join(pubspec_rel.as_path());
    let original_bytes = match backup_origin.as_ref() {
        Some(bytes) => bytes.clone(),
        None => std::fs::read(&safe_pubspec)
            .with_context(|| format!("reading {}", safe_pubspec.display()))?,
    };
    let mut backup_written = backup_origin.is_some();
    let mut deps: Vec<(&String, &String)> = pub_deps.iter().collect();
    deps.sort_by_key(|(a, _)| *a);

    let mut first_err: Option<anyhow::Error> = None;
    for (dep, version) in deps {
        pubspec_editor::validate_pub_dependency(dep, version)?;
        if pubspec_editor::has_dependency(&safe_pubspec, dep) {
            continue;
        }
        if !backup_written {
            crate::utils::path_guard::atomic_write(&safe_backup, &original_bytes)
                .with_context(|| format!("writing backup {}", safe_backup.display()))?;
            *backup_origin = Some(original_bytes.clone());
            backup_written = true;
        }
        match pubspec_editor::add_dependency(&abs_pubspec, dep, version) {
            Ok(()) => {
                logger::success(&format!(
                    "Added dependency \"{dep}: {version}\" to pubspec.yaml."
                ));
            }
            Err(e) => {
                first_err = Some(e.context(format!("could not add dependency {dep}")));
                break;
            }
        }
    }
    if backup_written {
        // pubspec_editor::add_dependency rewrites pubspec.yaml.bak on every call;
        // restore the pre-command bytes so adding 2+ deps never clobbers the original backup.
        crate::utils::path_guard::atomic_write(&safe_backup, &original_bytes)
            .with_context(|| format!("writing backup {}", safe_backup.display()))?;
    }
    if let Some(err) = first_err {
        return Err(err);
    }
    Ok(())
}

fn resolve_meta_conflict(
    local_content: &str,
    meta: &import_rewriter::JustUIMetadata,
    local_file_name: &str,
    expected_hash: &str,
    rewritten_content: &str,
    auto_yes: bool,
    overwrite: bool,
) -> Result<(bool, OperationStatus)> {
    let local_clean = import_rewriter::strip_metadata(local_content);
    let current_local_hash = sha256_hex(local_clean.as_bytes());
    let mode_prefix = if overwrite { "overwrite" } else { "auto" };

    if current_local_hash == meta.local_hash {
        if meta.registry_hash == expected_hash {
            logger::stdout(&format!("  - {local_file_name} is already up-to-date."));
            return Ok((false, OperationStatus::UpToDate));
        }
        let reason = "not modified locally";
        if auto_yes || overwrite {
            logger::stdout(&format!(
                "[{mode_prefix}] Overwriting {local_file_name} ({reason})"
            ));
        } else {
            logger::info(&format!(
                "  - Updating {local_file_name} to latest registry version."
            ));
        }
        return Ok((true, OperationStatus::Overwritten));
    }

    if overwrite {
        logger::stdout(&format!(
            "[overwrite] Overwriting {local_file_name} (modified locally)"
        ));
        return Ok((true, OperationStatus::ConflictResolvedOverwrite));
    }
    if meta.registry_hash == expected_hash {
        let prefix = if auto_yes { "[auto] " } else { "  - " };
        logger::stdout(&format!(
            "{prefix}Skipping {local_file_name} (modified locally)"
        ));
        return Ok((false, OperationStatus::SkippedLocalCustomization));
    }
    if auto_yes {
        logger::stdout(&format!(
            "[auto] Skipping {local_file_name} (modified locally)"
        ));
        return Ok((false, OperationStatus::ConflictResolvedSkip));
    }
    logger::warning(&format!(
        "Conflict: Local file \"{local_file_name}\" has been modified, and a registry update is available."
    ));
    let status = if conflict_prompt(local_file_name, &local_clean, rewritten_content)? {
        OperationStatus::ConflictResolvedOverwrite
    } else {
        OperationStatus::ConflictResolvedSkip
    };
    Ok((status == OperationStatus::ConflictResolvedOverwrite, status))
}

fn resolve_untracked_conflict(
    local_content: &str,
    local_file_name: &str,
    expected_hash: &str,
    rewritten_content: &str,
    auto_yes: bool,
    overwrite: bool,
) -> Result<(bool, OperationStatus)> {
    let local_hash = sha256_hex(local_content.as_bytes());
    if local_hash == expected_hash {
        logger::stdout(&format!(
            "  - {local_file_name} is already up-to-date (no metadata)."
        ));
        return Ok((false, OperationStatus::UpToDate));
    }
    if overwrite {
        logger::stdout(&format!(
            "[overwrite] Overwriting {local_file_name} (no metadata)"
        ));
        return Ok((true, OperationStatus::ConflictResolvedOverwrite));
    }
    if auto_yes {
        logger::stdout(&format!(
            "[auto] Skipping {local_file_name} (differs locally, no metadata)"
        ));
        return Ok((false, OperationStatus::SkippedLocalCustomization));
    }
    logger::warning(&format!(
        "Conflict: Local file \"{local_file_name}\" exists and differs (no metadata)."
    ));
    if conflict_prompt(local_file_name, local_content, rewritten_content)? {
        Ok((true, OperationStatus::ConflictResolvedOverwrite))
    } else {
        Ok((false, OperationStatus::ConflictResolvedSkip))
    }
}

fn resolve_conflict(
    target_path: &std::path::Path,
    local_file_name: &str,
    expected_hash: &str,
    rewritten_content: &str,
    _final_content: &str,
    auto_yes: bool,
    overwrite: bool,
) -> Result<(bool, OperationStatus)> {
    let raw = std::fs::read_to_string(target_path)
        .with_context(|| format!("reading {}", target_path.display()))?;
    let local_content = raw.replace("\r\n", "\n");

    if let Some(meta) = import_rewriter::parse_metadata(&local_content) {
        resolve_meta_conflict(
            &local_content,
            &meta,
            local_file_name,
            expected_hash,
            rewritten_content,
            auto_yes,
            overwrite,
        )
    } else {
        resolve_untracked_conflict(
            &local_content,
            local_file_name,
            expected_hash,
            rewritten_content,
            auto_yes,
            overwrite,
        )
    }
}

fn resolve_meta_conflict_dry(
    local_content: &str,
    meta: &import_rewriter::JustUIMetadata,
    local_file_name: &str,
    expected_hash: &str,
    auto_yes: bool,
    overwrite: bool,
) -> (bool, bool, String, OperationStatus) {
    let local_clean = import_rewriter::strip_metadata(local_content);
    let current_local_hash = sha256_hex(local_clean.as_bytes());

    if current_local_hash == meta.local_hash {
        if meta.registry_hash == expected_hash {
            logger::stdout(&format!(
                "  [dry-run] Already up-to-date: {local_file_name}"
            ));
            (false, false, local_clean, OperationStatus::UpToDate)
        } else {
            (true, false, local_clean, OperationStatus::Overwritten)
        }
    } else if overwrite {
        logger::stdout(&format!(
            "  [dry-run] Will overwrite (modified locally): {local_file_name}"
        ));
        (
            true,
            false,
            local_clean,
            OperationStatus::ConflictResolvedOverwrite,
        )
    } else if meta.registry_hash == expected_hash {
        logger::stdout(&format!(
            "  [dry-run] Skipped (modified locally): {local_file_name}"
        ));
        (
            false,
            false,
            local_clean,
            OperationStatus::SkippedLocalCustomization,
        )
    } else if auto_yes {
        logger::stdout(&format!(
            "  [dry-run] Skipped (modified locally): {local_file_name}"
        ));
        (
            false,
            false,
            local_clean,
            OperationStatus::ConflictResolvedSkip,
        )
    } else {
        (
            true,
            true,
            local_clean,
            OperationStatus::ConflictResolvedOverwrite,
        )
    }
}

fn resolve_untracked_conflict_dry(
    local_content: &str,
    local_file_name: &str,
    expected_hash: &str,
    overwrite: bool,
) -> (bool, bool, String, OperationStatus) {
    let local_hash = sha256_hex(local_content.as_bytes());
    let owned = local_content.to_string();
    if local_hash == expected_hash {
        logger::stdout(&format!(
            "  [dry-run] Already up-to-date: {local_file_name}"
        ));
        (false, false, owned, OperationStatus::UpToDate)
    } else if overwrite {
        logger::stdout(&format!(
            "  [dry-run] Will overwrite (no metadata): {local_file_name}"
        ));
        (
            true,
            false,
            owned,
            OperationStatus::ConflictResolvedOverwrite,
        )
    } else {
        logger::stdout(&format!(
            "  [dry-run] Skipped (modified locally): {local_file_name}"
        ));
        (
            false,
            false,
            owned,
            OperationStatus::SkippedLocalCustomization,
        )
    }
}

fn resolve_conflict_dry(
    target_path: &std::path::Path,
    local_file_name: &str,
    expected_hash: &str,
    _rewritten_content: &str,
    auto_yes: bool,
    overwrite: bool,
) -> Result<(bool, bool, String, OperationStatus)> {
    let raw = std::fs::read_to_string(target_path)
        .with_context(|| format!("reading {}", target_path.display()))?;
    let local_content = raw.replace("\r\n", "\n");

    let result = if let Some(meta) = import_rewriter::parse_metadata(&local_content) {
        resolve_meta_conflict_dry(
            &local_content,
            &meta,
            local_file_name,
            expected_hash,
            auto_yes,
            overwrite,
        )
    } else {
        resolve_untracked_conflict_dry(&local_content, local_file_name, expected_hash, overwrite)
    };
    Ok(result)
}

fn conflict_prompt(
    local_file_name: &str,
    local_content: &str,
    rewritten_content: &str,
) -> Result<bool> {
    loop {
        let action = prompt::ask(
            "  Choose action: [o] Overwrite, [s] Skip, [d] Show Diff",
            "s",
        )?
        .to_lowercase();

        match action.as_str() {
            "o" => return Ok(true),
            "s" => return Ok(false),
            "d" => {
                diff_formatter::print_unified_diff(
                    local_file_name,
                    local_content,
                    rewritten_content,
                    3,
                );
            }
            _ => {
                logger::error("Invalid option. Choose o, s, or d.");
            }
        }
    }
}

pub fn sha256_hex(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

static THEME_CLASS_REGEX: std::sync::LazyLock<Regex> = std::sync::LazyLock::new(|| {
    Regex::new(r"class\s+(?:const\s+)?([A-Za-z0-9_]+Theme(?:Data)?)")
        .expect("invariant: theme class regex is valid")
});

fn extract_theme_class_name(content: &str) -> Option<String> {
    if !content.contains("extends ThemeExtension") {
        return None;
    }
    THEME_CLASS_REGEX
        .captures(content)
        .map(|cap| cap[1].to_string())
}

#[cfg(test)]
#[path = "add_tests.rs"]
mod tests;
