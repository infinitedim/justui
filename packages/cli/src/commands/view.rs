#![expect(
    clippy::format_push_string,
    clippy::missing_errors_doc,
    clippy::needless_pass_by_value,
    clippy::print_stdout,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use std::io::{self, IsTerminal, Write};

use crate::config::JustUIConfig;
use crate::errors::CliError;
use crate::registry::{RegistryClient, RegistryComponent, RegistryFile, RegistryIndex};
use crate::utils::path_guard::Sha256Hex;
use crate::utils::{logger, trust_store};

pub fn run(
    component: String,
    file_filter: Option<String>,
    raw: bool,
    auto_yes: bool,
) -> Result<()> {
    run_with_options(
        component,
        file_filter,
        raw,
        auto_yes,
        io::stdout().is_terminal(),
        logger::stdout,
    )
}

fn load_registry_settings() -> (String, String) {
    if let Ok(content) = std::fs::read_to_string(JustUIConfig::CONFIG_FILE_NAME) {
        let config = JustUIConfig::from_yaml(&content);
        (config.registry_url, config.preset)
    } else {
        (
            JustUIConfig::DEFAULT_REGISTRY_URL.to_string(),
            "default".to_string(),
        )
    }
}

fn find_component<'a>(index: &'a RegistryIndex, component: &str) -> Result<&'a RegistryComponent> {
    if let Some(c) = index.components.iter().find(|c| c.name == component) {
        return Ok(c);
    }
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
}

fn print_component_header(
    comp: &RegistryComponent,
    file_count: usize,
    emit_stdout: &mut impl FnMut(&str),
) {
    let safe_name = logger::terminal_text(&comp.name);
    let safe_ver = logger::terminal_text(&comp.version);
    let safe_desc = logger::terminal_text(&comp.description);
    let name_ver = format!("  {safe_name} (v{safe_ver})  ");
    let desc_line = format!("  {safe_desc}  ");
    let inner_width = name_ver
        .chars()
        .count()
        .max(desc_line.chars().count())
        .max(44);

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
        logger::terminal_text(&comp.registry_dependencies.join(", ")).into_owned()
    };
    let pub_deps_str = if comp.pub_dependencies.is_empty() {
        "(none)".to_string()
    } else {
        let joined = comp
            .pub_dependencies
            .iter()
            .map(|(k, v)| format!("{k}: {v}"))
            .collect::<Vec<_>>()
            .join(", ");
        logger::terminal_text(&joined).into_owned()
    };

    emit_stdout(&format!(
        "Category      : {}",
        logger::terminal_text(&comp.category)
    ));
    emit_stdout(&format!("Dependencies  : {reg_deps}"));
    emit_stdout(&format!("Pub deps      : {pub_deps_str}"));
    emit_stdout(&format!("File count    : {file_count} file(s)"));
    emit_stdout("");
}

fn select_files(
    preset_files: Vec<RegistryFile>,
    file_filter: Option<&str>,
    comp_name: &str,
) -> Result<Vec<RegistryFile>> {
    if let Some(name_filter) = file_filter {
        let found = preset_files.into_iter().find(|f| f.name == name_filter);
        return found
            .ok_or_else(|| {
                anyhow::anyhow!("File \"{name_filter}\" not found in component \"{comp_name}\".")
            })
            .map(|f| vec![f]);
    }
    Ok(preset_files)
}

fn verify_file_checksum(file: &RegistryFile, content: &str) -> Result<()> {
    let expected_str = file.checksum.replace("sha256:", "");
    let expected = Sha256Hex::new(expected_str.trim())
        .map_err(|e| anyhow::anyhow!("invalid registry checksum for {}: {e}", file.name))?;
    let actual = Sha256Hex::from_bytes(content.as_bytes());
    if actual != expected {
        return Err(anyhow::Error::new(CliError::Integrity {
            target: file.name.clone(),
            expected: expected.to_string(),
            actual: actual.to_string(),
        }));
    }
    Ok(())
}

fn format_raw_content(content: &str, sanitize_for_tty: bool) -> String {
    let stripped = content.strip_suffix('\n').unwrap_or(content);
    if !sanitize_for_tty {
        return stripped.to_string();
    }
    // Preserve line breaks while escaping ANSI, control, and bidi characters per line.
    stripped
        .split('\n')
        .map(|line| logger::terminal_text(line).into_owned())
        .collect::<Vec<_>>()
        .join("\n")
}

fn print_formatted_file(file: &RegistryFile, content: &str, emit_stdout: &mut impl FnMut(&str)) {
    let safe_file_name = logger::terminal_text(&file.name);
    let header_prefix = format!("── {safe_file_name} ");
    let dash_fill = if header_prefix.chars().count() < 48 {
        "─".repeat(48 - header_prefix.chars().count())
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
        let safe_line = logger::terminal_text(line);
        emit_stdout(&format!(
            "  {:>width$} │ {}",
            i + 1,
            safe_line,
            width = line_num_width
        ));
    }

    emit_stdout(&"─".repeat(48));
}

fn prompt_show_next_file() -> Option<bool> {
    print!("Show next file? [Y/n]: ");
    if let Err(e) = io::stdout().flush()
        && e.kind() == io::ErrorKind::BrokenPipe
    {
        return None;
    }
    let mut input = String::new();
    if io::stdin().read_line(&mut input).is_err() {
        return Some(false);
    }
    Some(!input.trim().eq_ignore_ascii_case("n"))
}

fn run_with_options(
    component: String,
    file_filter: Option<String>,
    raw: bool,
    auto_yes: bool,
    stdout_is_tty: bool,
    mut emit_stdout: impl FnMut(&str),
) -> Result<()> {
    let (registry_url, preset) = load_registry_settings();
    trust_store::ensure_registry_trusted_for_preview(&registry_url)?;

    let client = RegistryClient::new(registry_url);
    let index = client
        .fetch_index()
        .map_err(|e| anyhow::anyhow!("Failed to fetch registry: {e}"))?;

    let comp = find_component(&index, &component)?;
    let preset_files = comp.files_for_preset(&preset);
    if !raw {
        print_component_header(comp, preset_files.len(), &mut emit_stdout);
    }

    let files_to_show = select_files(preset_files, file_filter.as_deref(), &comp.name)?;
    let total_files = files_to_show.len();
    for (file_idx, file) in files_to_show.iter().enumerate() {
        let content = client
            .fetch_file_content(&file.path)
            .map_err(|e| anyhow::anyhow!("Failed to fetch \"{}\": {e}", file.name))?;
        verify_file_checksum(file, &content)?;

        if raw {
            emit_stdout(&format_raw_content(&content, stdout_is_tty));
            continue;
        }
        print_formatted_file(file, &content, &mut emit_stdout);

        if file_idx < total_files - 1
            && !auto_yes
            && io::stdout().is_terminal()
            && io::stdin().is_terminal()
        {
            match prompt_show_next_file() {
                None => return Ok(()),
                Some(false) => break,
                Some(true) => {}
            }
        }
    }

    Ok(())
}

#[cfg(test)]
#[path = "view_tests.rs"]
mod tests;
