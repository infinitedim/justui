#![expect(
    clippy::format_push_string,
    clippy::manual_let_else,
    clippy::missing_errors_doc,
    clippy::needless_pass_by_value,
    clippy::print_stdout,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use std::io::{self, IsTerminal, Write};

use crate::config::JustUIConfig;
use crate::registry::RegistryClient;
use crate::utils::logger;

pub fn run(
    component: String,
    file_filter: Option<String>,
    raw: bool,
    auto_yes: bool,
) -> Result<()> {
    run_with_stdout(component, file_filter, raw, auto_yes, |msg| {
        logger::stdout(msg);
    })
}

fn run_with_stdout(
    component: String,
    file_filter: Option<String>,
    raw: bool,
    auto_yes: bool,
    mut emit_stdout: impl FnMut(&str),
) -> Result<()> {
    let (registry_url, preset) =
        if let Ok(content) = std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME) {
            let config = JustUIConfig::from_yaml(&content);
            (config.registry_url, config.preset)
        } else {
            (
                JustUIConfig::DEFAULT_REGISTRY_URL.to_string(),
                "default".to_string(),
            )
        };

    let client = RegistryClient::new(registry_url);
    let index = match client.fetch_index() {
        Ok(idx) => idx,
        Err(e) => {
            anyhow::bail!("Failed to fetch registry: {e}");
        }
    };

    let comp = if let Some(c) = index.components.iter().find(|c| c.name == component) {
        c
    } else {
        let mut msg = format!("Component \"{component}\" not found in registry.");

        let query_lc = component.to_lowercase();
        let suggestions: Vec<&str> = index
            .components
            .iter()
            .filter(|c| c.name.to_lowercase().contains(&query_lc))
            .map(|c| c.name.as_str())
            .collect();

        if !suggestions.is_empty() {
            msg.push_str("\nDid you mean one of these?");
            for s in &suggestions {
                msg.push_str(&format!("\n  - {s}"));
            }
        }

        anyhow::bail!(msg);
    };

    let preset_files = comp.files_for_preset(&preset);
    if !raw {
        let name_ver = format!("  {} (v{})  ", comp.name, comp.version);
        let desc_line = format!("  {}  ", comp.description);
        let inner_width = name_ver.len().max(desc_line.len()).max(44);

        let top_border = format!("╔{}╗", "═".repeat(inner_width));
        let bot_border = format!("╚{}╝", "═".repeat(inner_width));

        let name_ver_padded = format!("║{name_ver:<inner_width$}║");
        let desc_padded = format!("║{desc_line:<inner_width$}║");

        emit_stdout(&top_border);
        emit_stdout(&name_ver_padded);
        emit_stdout(&desc_padded);
        emit_stdout(&bot_border);

        let reg_deps = if comp.registry_dependencies.is_empty() {
            "(none)".to_string()
        } else {
            comp.registry_dependencies.join(", ")
        };

        let pub_deps_str = if comp.pub_dependencies.is_empty() {
            "(none)".to_string()
        } else {
            comp.pub_dependencies
                .iter()
                .map(|(k, v)| format!("{k}: {v}"))
                .collect::<Vec<_>>()
                .join(", ")
        };

        emit_stdout(&format!("Category      : {}", comp.category));
        emit_stdout(&format!("Dependencies  : {reg_deps}"));
        emit_stdout(&format!("Pub deps      : {pub_deps_str}"));
        emit_stdout(&format!("File count    : {} file(s)", preset_files.len()));
        emit_stdout("");
    }

    let files_to_show: Vec<_> = if let Some(ref name_filter) = file_filter {
        let found = preset_files.into_iter().find(|f| &f.name == name_filter);
        match found {
            Some(f) => vec![f],
            None => {
                anyhow::bail!(
                    "File \"{}\" not found in component \"{}\".",
                    name_filter,
                    comp.name
                );
            }
        }
    } else {
        preset_files
    };

    let total_files = files_to_show.len();
    for (file_idx, file) in files_to_show.iter().enumerate() {
        let content = match client.fetch_file_content(&file.path) {
            Ok(c) => c,
            Err(e) => {
                anyhow::bail!("Failed to fetch \"{}\": {}", file.name, e);
            }
        };

        if raw {
            emit_stdout(content.strip_suffix('\n').unwrap_or(&content));
            continue;
        }

        let header_prefix = format!("── {} ", file.name);
        let dash_fill = if header_prefix.len() < 48 {
            "─".repeat(48 - header_prefix.len())
        } else {
            String::new()
        };
        emit_stdout(&format!("{header_prefix}{dash_fill}"));

        let lines: Vec<&str> = content.lines().collect();
        let total_lines = lines.len();
        let line_num_width = if total_lines >= 100 {
            3
        } else if total_lines >= 10 {
            2
        } else {
            1
        };

        for (i, line) in lines.iter().enumerate() {
            emit_stdout(&format!(
                "  {:>width$} │ {}",
                i + 1,
                line,
                width = line_num_width
            ));
        }

        emit_stdout(&"─".repeat(48));

        if file_idx < total_files - 1
            && !auto_yes
            && io::stdout().is_terminal()
            && io::stdin().is_terminal()
        {
            print!("Show next file? [Y/n]: ");
            if let Err(e) = io::stdout().flush()
                && e.kind() == io::ErrorKind::BrokenPipe
            {
                return Ok(());
            }
            let mut input = String::new();
            if io::stdin().read_line(&mut input).is_err() {
                break;
            }
            let trimmed = input.trim();
            if trimmed.eq_ignore_ascii_case("n") {
                break;
            }
        }
    }

    Ok(())
}

#[cfg(test)]
#[path = "view_tests.rs"]
mod tests;
