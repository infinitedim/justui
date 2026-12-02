//! Theme file editing utilities for Dart theme registration and preset sync.
//!
//! # Invariants
//! - Never remove or reformat `// CLI:REGISTER_EXTENSIONS` in `theme_data_material.dart`.
//! - All theme writes use `path_guard::atomic_write`.
//! - Preset names are validated as safe Dart identifiers before rewriting `just_theme.dart`.

#![expect(
    clippy::missing_errors_doc,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::{Context, Result};
use regex::Regex;
use std::path::Path;
use std::sync::LazyLock;

static PRESET_ARG_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b(preset\s*:\s*)(?:JustThemePreset\.[a-zA-Z0-9_]+|\.[a-zA-Z0-9_]+)")
        .expect("invariant: preset arg regex is valid")
});

static PRESET_IDENT_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-z][a-z0-9_]*$").expect("invariant: preset ident regex is valid")
});

/// Outcome of attempting to sync the active preset in `lib/core/theme/just_theme.dart`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ThemeUpdateOutcome {
    /// The file was updated atomically on disk.
    Updated,
    /// Recognizable `JustThemeData` calls were found and already used the target preset.
    AlreadySynced,
    /// The file was missing or customized without recognizable `JustThemeData` calls.
    Skipped,
}

fn dart_preset_enum_value(preset: &str) -> Result<String> {
    if !PRESET_IDENT_REGEX.is_match(preset) {
        anyhow::bail!("invalid preset identifier: {preset}");
    }
    if preset == "default" {
        Ok("JustThemePreset.default_".to_string())
    } else {
        Ok(format!("JustThemePreset.{preset}"))
    }
}

fn find_matching_paren(src: &str, open_idx: usize) -> Option<usize> {
    let bytes = src.as_bytes();
    let mut depth: usize = 0;
    let mut quote: Option<u8> = None;
    let mut i = open_idx;
    while i < bytes.len() {
        let b = bytes[i];
        let next = bytes.get(i + 1).copied();
        if let Some(q) = quote {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == q {
                quote = None;
            }
        } else if b == b'/' && next == Some(b'/') {
            i += 2;
            while i < bytes.len() && bytes[i] != b'\n' {
                i += 1;
            }
            continue;
        } else if b == b'/' && next == Some(b'*') {
            i += 2;
            while i + 1 < bytes.len() && !(bytes[i] == b'*' && bytes[i + 1] == b'/') {
                i += 1;
            }
            i += 2;
            continue;
        } else {
            match b {
                b'\'' | b'"' => quote = Some(b),
                b'(' => depth += 1,
                b')' => {
                    depth = depth.saturating_sub(1);
                    if depth == 0 {
                        return Some(i);
                    }
                }
                _ => {}
            }
        }
        i += 1;
    }
    None
}

fn next_theme_call_open_paren(src: &str, from: usize) -> Option<usize> {
    const PREFIX: &str = "JustThemeData";
    let mut search_from = from;
    while let Some(rel) = src[search_from..].find(PREFIX) {
        let start = search_from + rel;
        let prev_ok = start == 0
            || !src[..start]
                .chars()
                .next_back()
                .is_some_and(|c| c.is_ascii_alphanumeric() || c == '_');
        let after = start + PREFIX.len();
        search_from = after;
        if !prev_ok {
            continue;
        }
        let rest = &src[after..];
        if rest.starts_with(".fromSeed(") {
            return Some(after + ".fromSeed".len());
        }
        if rest.starts_with('(') {
            return Some(after);
        }
    }
    None
}

fn insert_preset_arg(args: &str, dart_preset: &str) -> String {
    let trimmed_end = args.trim_end();
    let trailing_ws = &args[trimmed_end.len()..];
    let needs_comma = !trimmed_end.is_empty() && !trimmed_end.ends_with(',');
    let comma = if needs_comma { "," } else { "" };

    if args.contains('\n') {
        let indent = args
            .lines()
            .find_map(|line| {
                let t = line.trim();
                if t.is_empty() {
                    None
                } else {
                    Some(
                        line.chars()
                            .take_while(|c| c.is_whitespace())
                            .collect::<String>(),
                    )
                }
            })
            .unwrap_or_else(|| "  ".to_string());
        let tail = if trailing_ws.contains('\n') {
            trailing_ws
        } else {
            "\n"
        };
        format!("{trimmed_end}{comma}\n{indent}preset: {dart_preset},{tail}")
    } else if trimmed_end.is_empty() {
        format!("preset: {dart_preset}")
    } else {
        format!("{trimmed_end}{comma} preset: {dart_preset}")
    }
}

fn rewrite_bootstrap_theme_preset(content: &str, dart_preset: &str) -> Option<String> {
    let mut out = String::with_capacity(content.len() + 64);
    let mut cursor = 0;
    let mut found_call = false;

    while let Some(open_idx) = next_theme_call_open_paren(content, cursor) {
        let Some(close_idx) = find_matching_paren(content, open_idx) else {
            break;
        };
        found_call = true;
        out.push_str(&content[cursor..=open_idx]);
        let args = &content[open_idx + 1..close_idx];
        if PRESET_ARG_REGEX.is_match(args) {
            let replaced = PRESET_ARG_REGEX.replace_all(args, format!("${{1}}{dart_preset}"));
            out.push_str(&replaced);
        } else {
            out.push_str(&insert_preset_arg(args, dart_preset));
        }
        out.push(')');
        cursor = close_idx + 1;
    }

    if !found_call {
        return None;
    }
    out.push_str(&content[cursor..]);
    Some(out)
}

/// Updates the `preset:` argument on `JustThemeData` / `JustThemeData.fromSeed` calls
/// inside a generated `just_theme.dart` file.
///
/// Missing or customized files without recognizable `JustThemeData` calls return
/// `Ok(ThemeUpdateOutcome::Skipped)` without modifying disk.
///
/// # Errors
/// Returns an error if `preset` is not a valid Dart identifier, or if reading/writing fails.
pub fn update_bootstrap_preset(theme_file_path: &Path, preset: &str) -> Result<ThemeUpdateOutcome> {
    let dart_preset = dart_preset_enum_value(preset)?;
    if !theme_file_path.exists() {
        return Ok(ThemeUpdateOutcome::Skipped);
    }

    let content = std::fs::read_to_string(theme_file_path)
        .with_context(|| format!("reading theme file {}", theme_file_path.display()))?;

    let Some(updated) = rewrite_bootstrap_theme_preset(&content, &dart_preset) else {
        return Ok(ThemeUpdateOutcome::Skipped);
    };

    if updated == content {
        return Ok(ThemeUpdateOutcome::AlreadySynced);
    }

    crate::utils::path_guard::atomic_write(theme_file_path, &updated)
        .with_context(|| format!("updating theme file {}", theme_file_path.display()))?;
    Ok(ThemeUpdateOutcome::Updated)
}

/// Registers a component's `ThemeExtension` class inside `lib/core/theme/theme_data_material.dart`.
pub fn register_theme_extension(
    theme_file_path: &Path,
    _package_name: &str,
    component_import_path: &str,
    theme_class_name: &str,
) -> Result<bool> {
    if !theme_file_path.exists() {
        return Ok(false);
    }

    let content = std::fs::read_to_string(theme_file_path)
        .with_context(|| format!("Failed to read theme file at {}", theme_file_path.display()))?;

    // Check if the theme class instance or defaults is already registered
    let class_instance_pattern = format!("{theme_class_name}.defaults");
    let legacy_instance_pattern = format!("const {theme_class_name}()");
    if content.contains(&class_instance_pattern) || content.contains(&legacy_instance_pattern) {
        return Ok(false);
    }

    let reg_marker = "// CLI:REGISTER_EXTENSIONS";

    if !content.contains(reg_marker) {
        return Ok(false);
    }

    let import_line = format!("import '{component_import_path}';");
    let mut lines: Vec<String> = content
        .lines()
        .map(std::string::ToString::to_string)
        .collect();

    // Insert import statement respecting Dart directives_ordering:
    // package: imports are placed with existing package imports and before relative imports
    if !lines.iter().any(|l| l.contains(component_import_path)) {
        let mut last_pkg_import_idx = None;
        let mut last_import_idx = 0;

        for (idx, line) in lines.iter().enumerate() {
            let trimmed = line.trim();
            if trimmed.starts_with("import ") {
                last_import_idx = idx + 1;
                if trimmed.starts_with("import 'package:")
                    || trimmed.starts_with("import \"package:")
                {
                    last_pkg_import_idx = Some(idx + 1);
                }
            }
        }

        let insert_idx = if component_import_path.starts_with("package:") {
            last_pkg_import_idx.unwrap_or(last_import_idx)
        } else {
            last_import_idx
        };
        lines.insert(insert_idx, import_line);
    }

    let updated_content = lines.join("\n");

    let indent = updated_content
        .lines()
        .find(|l| l.contains(reg_marker))
        .map_or_else(
            || "        ".to_string(),
            |l| {
                l.chars()
                    .take_while(|c| c.is_whitespace())
                    .collect::<String>()
            },
        );

    let search = format!("{indent}{reg_marker}");
    let replacement = format!("{indent}{theme_class_name}.defaults,\n{indent}{reg_marker}");
    let final_content = if updated_content.contains(&search) {
        updated_content.replace(&search, &replacement)
    } else {
        updated_content.replace(reg_marker, &replacement)
    };

    if final_content == content {
        Ok(false)
    } else {
        crate::utils::path_guard::atomic_write(theme_file_path, &final_content).with_context(
            || {
                format!(
                    "Failed to update theme file at {}",
                    theme_file_path.display()
                )
            },
        )?;
        Ok(true)
    }
}

#[cfg(test)]
#[path = "theme_editor_tests.rs"]
mod tests;
