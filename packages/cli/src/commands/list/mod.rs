//! List registry components interactively or as plain text and versioned JSON.
//!
//! # Invariants
//! - Untrusted custom registries are verified with `trust_store::ensure_registry_trusted_for_preview`
//!   before fetching `index.json`.
//! - Local status checks validate every target path through `ProjectRelPath` and `safe_join`.

use anyhow::{Context, Result};
use crossterm::{event, terminal::enable_raw_mode};
use ratatui::{Terminal, backend::CrosstermBackend};
use std::io;
use std::path::{Path, PathBuf};

use crate::commands::diff::{DiffStatusType, classify_status};
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryComponent};
use crate::utils::path_guard::{ProjectRelPath, Sha256Hex, safe_join};
use crate::utils::{logger, trust_store};

mod ui;

use ui::run_interactive_tui;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum InputMode {
    Normal,
    Searching,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum KeyAction {
    None,
    Quit,
    ToggleSelect(usize),
    SelectAll,
    DeselectAll,
    InstallSelected,
}

#[derive(Debug)]
enum StatusError {
    UnsafePath(anyhow::Error),
    ReadFailed(anyhow::Error),
    InvalidChecksum(anyhow::Error),
}

impl StatusError {
    fn label(&self) -> &'static str {
        match self {
            Self::UnsafePath(_) => "Invalid Path",
            Self::ReadFailed(_) => "Read Error",
            Self::InvalidChecksum(_) => "Invalid Checksum",
        }
    }

    fn into_anyhow(self) -> anyhow::Error {
        match self {
            Self::UnsafePath(err) | Self::ReadFailed(err) | Self::InvalidChecksum(err) => err,
        }
    }
}

/// Lists components from the configured registry interactively, as text, or as JSON.
///
/// # Errors
/// Returns an error if reading the config fails, the registry is untrusted or unreachable,
/// JSON serialization fails, reading local component status fails, or TUI installation fails.
#[allow(
    clippy::needless_pass_by_value,
    reason = "public signature kept compatible with main.rs"
)]
pub fn run(category: Option<String>, json: bool) -> Result<()> {
    let config = load_list_config()?;
    trust_store::ensure_registry_trusted_for_preview(&config.registry_url)?;

    let pb_index = if json || logger::is_quiet() {
        None
    } else {
        let pb = indicatif::ProgressBar::new_spinner();
        pb.set_message("Fetching component registry...");
        pb.enable_steady_tick(std::time::Duration::from_millis(100));
        Some(pb)
    };

    let client = RegistryClient::new(config.registry_url.clone());
    let index_result = client.fetch_index();
    if let Some(pb) = pb_index {
        pb.finish_and_clear();
    }
    let mut index = index_result.map_err(|e| anyhow::anyhow!("Failed to list components: {e}"))?;

    if let Some(ref cat) = category {
        let cat_lc = cat.to_lowercase();
        index
            .components
            .retain(|c| c.category.to_lowercase() == cat_lc);
    }

    if json {
        let envelope = serde_json::json!({
            "version": 1,
            "components": index.components,
        });
        let json_str = serde_json::to_string_pretty(&envelope)?;
        logger::stdout(&json_str);
        return Ok(());
    }

    if index.components.is_empty() {
        logger::warning("No components found in the registry.");
        return Ok(());
    }

    let is_tty = crossterm::tty::IsTty::is_tty(&io::stdout())
        && std::env::var("CI").is_err()
        && std::env::var("JUSTUI_NON_INTERACTIVE").is_err()
        && cfg!(not(test));
    if !is_tty || enable_raw_mode().is_err() {
        return print_component_table(&index.components, &config);
    }

    let mut guard = crate::utils::terminal_guard::TerminalGuard::enter()?;
    let backend = CrosstermBackend::new(io::stdout());
    let mut terminal = Terminal::new(backend)?;

    run_interactive_tui(
        &mut terminal,
        || {
            if event::poll(std::time::Duration::from_millis(100))? {
                Ok(Some(event::read()?))
            } else {
                Ok(None)
            }
        },
        &index,
        &config,
        &mut guard,
    )
}

fn load_list_config() -> Result<JustUIConfig> {
    match std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME) {
        Ok(content) => JustUIConfig::try_from_yaml(&content)
            .with_context(|| format!("parsing {}", JustUIConfig::CONFIG_FILE_NAME)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(JustUIConfig::default()),
        Err(e) => Err(e).with_context(|| format!("reading {}", JustUIConfig::CONFIG_FILE_NAME)),
    }
}

fn print_component_table(components: &[RegistryComponent], config: &JustUIConfig) -> Result<()> {
    logger::stdout("=== JustUI Registry Components ===");
    let mut status_errors = Vec::new();
    for comp in components {
        let name = logger::terminal_text(&comp.name);
        let version = logger::terminal_text(&comp.version);
        let category = logger::terminal_text(&comp.category);
        let status = match inspect_component_status(comp, config) {
            Ok(label) => label,
            Err(err) => {
                let label = err.label().to_string();
                status_errors.push(format!("{name}: {}", err.into_anyhow()));
                label
            }
        };
        logger::stdout(&format!(
            "  {name:<20} v{version:<8} [{status:<12}] ({category})"
        ));
    }

    if !status_errors.is_empty() {
        anyhow::bail!(
            "failed to inspect status for {} component(s): {}",
            status_errors.len(),
            status_errors.join("; ")
        );
    }
    Ok(())
}

fn resolve_safe_local_path(target_path: &Path) -> Result<PathBuf, StatusError> {
    let project_rel = if target_path.is_absolute() {
        let cwd = std::env::current_dir()
            .context("reading current working directory")
            .map_err(StatusError::UnsafePath)?;
        ProjectRelPath::from_project_root(&cwd, target_path)
            .map_err(|e| StatusError::UnsafePath(anyhow::anyhow!("invalid target path: {e}")))?
    } else {
        ProjectRelPath::new(target_path)
            .map_err(|e| StatusError::UnsafePath(anyhow::anyhow!("invalid target path: {e}")))?
    };
    safe_join(Path::new("."), &project_rel)
        .map_err(|e| StatusError::UnsafePath(anyhow::anyhow!("unsafe target path: {e}")))
}

fn is_single_normal_segment(value: &str) -> bool {
    let mut components = Path::new(value).components();
    matches!(components.next(), Some(std::path::Component::Normal(_)))
        && components.next().is_none()
}

fn validate_status_path(
    comp: &RegistryComponent,
    target_dir: &str,
    local_file_name: &str,
) -> Result<PathBuf, StatusError> {
    let uses_name_dir = !comp.internal && comp.category != "tokens" && comp.category != "core";
    if !is_single_normal_segment(local_file_name)
        || (uses_name_dir && !is_single_normal_segment(&comp.name))
    {
        return Err(StatusError::UnsafePath(anyhow::anyhow!(
            "invalid component or file path segment for {}",
            logger::terminal_text(&comp.name)
        )));
    }
    let raw_path = Path::new(target_dir).join(local_file_name);
    resolve_safe_local_path(&raw_path)
}

fn inspect_component_status(
    comp: &RegistryComponent,
    config: &JustUIConfig,
) -> Result<String, StatusError> {
    let target_dir = comp.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );

    let files = comp.files_for_preset(&config.preset);
    if files.is_empty() {
        return Ok("N/A".to_string());
    }

    let mut existing_count = 0;
    let mut matching_count = 0;

    for file in &files {
        let local_file_name = comp.local_file_name(&file.name);
        let path = validate_status_path(comp, &target_dir, &local_file_name)?;

        let content = match std::fs::read_to_string(&path) {
            Ok(content) => content,
            Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
            Err(e) => {
                return Err(StatusError::ReadFailed(
                    anyhow::Error::new(e).context(format!("reading {}", path.display())),
                ));
            }
        };

        existing_count += 1;
        let local_content = content.replace("\r\n", "\n");
        let expected_hash_str = file
            .checksum
            .strip_prefix("sha256:")
            .unwrap_or(&file.checksum)
            .trim();
        let expected_hash = Sha256Hex::new(expected_hash_str).map_err(|e| {
            StatusError::InvalidChecksum(anyhow::anyhow!(
                "invalid checksum for {}: {e}",
                logger::terminal_text(&file.name)
            ))
        })?;
        if classify_status(&local_content, &expected_hash) == DiffStatusType::UpToDate {
            matching_count += 1;
        }
    }

    let label = if existing_count == 0 {
        "Not Installed"
    } else if matching_count == files.len() {
        "Installed"
    } else if existing_count == files.len() {
        "Outdated / Modified"
    } else {
        "Partially Installed"
    };
    Ok(label.to_string())
}

fn get_component_status(comp: &RegistryComponent, config: &JustUIConfig) -> String {
    inspect_component_status(comp, config).unwrap_or_else(|err| err.label().to_string())
}

#[cfg(test)]
mod tests;
