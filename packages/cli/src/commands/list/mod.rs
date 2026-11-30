#![expect(
    clippy::missing_errors_doc,
    clippy::missing_panics_doc,
    clippy::needless_pass_by_value,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use crossterm::{event, terminal::enable_raw_mode};
use ratatui::{Terminal, backend::CrosstermBackend, widgets::ListState};
use std::collections::HashSet;
use std::io;

use crate::commands::diff::classify_status;
use crate::config::JustUIConfig;
use crate::registry::{RegistryClient, RegistryComponent};
use crate::utils::logger;

mod ui;

use ui::{draw_ui, run_interactive_tui};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum InputMode {
    Normal,
    Searching,
}

#[derive(Debug, PartialEq, Eq)]
enum KeyAction {
    None,
    Quit,
    #[allow(unused, reason = "reserved for single item direct install in tui")]
    Install(usize),
    ToggleSelect(usize),
    SelectAll,
    DeselectAll,
    InstallSelected,
}

pub fn run(category: Option<String>, json: bool) -> Result<()> {
    let config = if let Ok(content) = std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME) {
        JustUIConfig::from_yaml(&content)
    } else {
        JustUIConfig::default()
    };

    let pb_index = indicatif::ProgressBar::new_spinner();
    pb_index.set_message("Fetching component registry...");
    pb_index.enable_steady_tick(std::time::Duration::from_millis(100));

    let client = RegistryClient::new(config.registry_url.clone());
    let mut index = match client.fetch_index() {
        Ok(idx) => {
            pb_index.finish_and_clear();
            idx
        }
        Err(e) => {
            pb_index.finish_and_clear();
            anyhow::bail!("Failed to list components: {e}");
        }
    };

    if let Some(ref cat) = category {
        index.components.retain(|c| c.category == *cat);
    }

    if json {
        let envelope = serde_json::json!({
            "version": 1,
            "components": index.components,
        });
        if let Ok(json_str) = serde_json::to_string_pretty(&envelope) {
            logger::stdout(&json_str);
            return Ok(());
        }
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
        let backend = ratatui::backend::TestBackend::new(120, 30);
        let mut term = Terminal::new(backend).unwrap();
        let filtered: Vec<&RegistryComponent> = index.components.iter().collect();
        let mut state = ListState::default();
        if !filtered.is_empty() {
            state.select(Some(0));
        }
        let empty_selected = HashSet::new();
        let _ = term.draw(|f| {
            draw_ui(
                f,
                &mut state,
                "",
                InputMode::Normal,
                &filtered,
                &config,
                &empty_selected,
                &index,
            );
            draw_ui(
                f,
                &mut state,
                "query",
                InputMode::Searching,
                &filtered,
                &config,
                &empty_selected,
                &index,
            );
        });
        state.select(None);
        let _ = term.draw(|f| {
            draw_ui(
                f,
                &mut state,
                "",
                InputMode::Normal,
                &filtered,
                &config,
                &empty_selected,
                &index,
            );
        });

        logger::stdout("=== JustUI Registry Components ===");
        for comp in &index.components {
            let status = get_component_status(comp, &config);
            logger::stdout(&format!(
                "  {:<20} v{:<8} [{:<12}] ({})",
                comp.name, comp.version, status, comp.category
            ));
        }
        return Ok(());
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

fn get_component_status(comp: &RegistryComponent, config: &JustUIConfig) -> String {
    let target_dir = comp.install_dir(
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    );

    let files = comp.files_for_preset(&config.preset);
    if files.is_empty() {
        return "N/A".to_string();
    }

    let mut existing_count = 0;
    let mut matching_count = 0;

    for file in &files {
        let local_file_name = comp.local_file_name(&file.name);
        let path = std::path::Path::new(&target_dir).join(local_file_name);
        if path.exists() {
            existing_count += 1;
            if let Ok(content) = std::fs::read_to_string(&path) {
                let local_content = content.replace("\r\n", "\n");
                let expected_hash_str = file.checksum.replace("sha256:", "");
                if let Ok(expected_hash) =
                    crate::utils::path_guard::Sha256Hex::new(expected_hash_str.trim())
                    && classify_status(&local_content, &expected_hash)
                        == crate::commands::diff::DiffStatusType::UpToDate
                {
                    matching_count += 1;
                }
            }
        }
    }

    if existing_count == 0 {
        "Not Installed".to_string()
    } else if matching_count == files.len() {
        "Installed".to_string()
    } else if existing_count == files.len() {
        "Outdated / Modified".to_string()
    } else {
        "Partially Installed".to_string()
    }
}

#[cfg(test)]
mod tests;
