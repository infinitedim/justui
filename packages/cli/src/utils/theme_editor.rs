//! Theme file editing utilities for Dart theme registration and preset sync.
//!
//! # Invariants
//! - Never remove or reformat `// CLI:REGISTER_EXTENSIONS` in `theme_data_material.dart`.
//! - `update_bootstrap_preset` resolves paths only through `path_guard::safe_join` and writes
//!   through `path_guard::atomic_write`.
//! - Preset names are validated as safe Dart identifiers before rewriting `just_theme.dart`.

use anyhow::{Context, Result};
use regex::Regex;
use std::path::{Component, Path, PathBuf};
use std::sync::LazyLock;
use thiserror::Error;

use crate::utils::logger;
use crate::utils::path_guard::{PathGuardError, ProjectRelPath, atomic_write, safe_join};

static PRESET_VALUE_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^(?:JustThemePreset\.[a-z][a-z0-9_]*|\.[a-z][a-z0-9_]*)$")
        .expect("invariant: preset value regex is valid")
});

static PRESET_IDENT_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-z][a-z0-9_]*$").expect("invariant: preset ident regex is valid")
});

/// Errors returned when updating `lib/core/theme/just_theme.dart`.
#[derive(Debug, Error)]
pub(crate) enum ThemeEditorError {
    #[error("invalid preset identifier: {0}")]
    InvalidPreset(String),
    #[error(transparent)]
    PathGuard(#[from] PathGuardError),
    #[error("io error on {path}: {source}")]
    Io {
        path: PathBuf,
        #[source]
        source: std::io::Error,
    },
}

/// Outcome of attempting to sync the active preset in `lib/core/theme/just_theme.dart`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ThemeUpdateOutcome {
    /// The file was updated atomically on disk.
    Updated,
    /// Recognizable `JustThemeData` calls were found and already used the target preset.
    AlreadySynced,
    /// The file was missing, customized, or had no rewritable `JustThemeData` calls.
    Skipped,
}

fn dart_preset_enum_value(preset: &str) -> Result<String, ThemeEditorError> {
    if !PRESET_IDENT_REGEX.is_match(preset) {
        return Err(ThemeEditorError::InvalidPreset(preset.to_string()));
    }
    if preset == "default" {
        Ok("JustThemePreset.default_".to_string())
    } else {
        Ok(format!("JustThemePreset.{preset}"))
    }
}

fn is_ident_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

fn skip_quoted_bytes(bytes: &[u8], start: usize, delim: &[u8], raw: bool) -> usize {
    let mut i = start;
    while i < bytes.len() {
        if !raw && bytes[i] == b'\\' {
            i += 2;
            continue;
        }
        if bytes[i..].starts_with(delim) {
            return i + delim.len();
        }
        i += 1;
    }
    bytes.len()
}

fn advance_non_code(bytes: &[u8], i: usize) -> Option<usize> {
    if bytes[i..].starts_with(b"//") {
        let mut j = i + 2;
        while j < bytes.len() && bytes[j] != b'\n' {
            j += 1;
        }
        return Some(j);
    }
    if bytes[i..].starts_with(b"/*") {
        // Dart allows nested /* ... */ block comments, so track nesting depth.
        let mut depth: usize = 1;
        let mut j = i + 2;
        while j + 1 < bytes.len() && depth > 0 {
            if bytes[j] == b'/' && bytes[j + 1] == b'*' {
                depth += 1;
                j += 2;
            } else if bytes[j] == b'*' && bytes[j + 1] == b'/' {
                depth -= 1;
                j += 2;
            } else {
                j += 1;
            }
        }
        return Some(if depth == 0 { j } else { bytes.len() });
    }
    let is_raw = bytes[i] == b'r'
        && (i == 0 || !is_ident_byte(bytes[i - 1]))
        && matches!(bytes.get(i + 1), Some(b'\'' | b'"'));
    let q_idx = if is_raw { i + 1 } else { i };
    for delim in [b"'''".as_slice(), b"\"\"\"".as_slice(), b"'", b"\""] {
        if bytes[q_idx..].starts_with(delim) {
            return Some(skip_quoted_bytes(bytes, q_idx + delim.len(), delim, is_raw));
        }
    }
    None
}

fn find_matching_paren(src: &str, open_idx: usize) -> Option<usize> {
    let bytes = src.as_bytes();
    let mut depth: usize = 0;
    let mut i = open_idx;
    while i < bytes.len() {
        if let Some(next_i) = advance_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'(' => depth += 1,
            b')' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    return Some(i);
                }
            }
            _ => {}
        }
        i += 1;
    }
    None
}

fn next_theme_type_end(src: &str, from: usize) -> Option<usize> {
    const PREFIX: &[u8] = b"JustThemeData";
    let bytes = src.as_bytes();
    let mut i = from;
    while i < bytes.len() {
        if let Some(next_i) = advance_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        if bytes[i..].starts_with(PREFIX) && (i == 0 || !is_ident_byte(bytes[i - 1])) {
            return Some(i + PREFIX.len());
        }
        i += 1;
    }
    None
}

fn next_theme_call_open_paren(src: &str, from: usize) -> Option<usize> {
    let mut cursor = from;
    while let Some(after) = next_theme_type_end(src, cursor) {
        let rest = &src[after..];
        if rest.starts_with(".fromSeed(") {
            return Some(after + ".fromSeed".len());
        }
        if rest.starts_with(".inkAndPaper(") {
            return Some(after + ".inkAndPaper".len());
        }
        if rest.starts_with('(') {
            return Some(after);
        }
        cursor = after;
    }
    None
}

fn skip_theme_trivia(src: &str) -> &str {
    let mut rest = src.trim_start();
    while rest.starts_with("//") || rest.starts_with("/*") {
        let Some(after) = advance_non_code(rest.as_bytes(), 0) else {
            break;
        };
        rest = rest[after..].trim_start();
    }
    rest
}

fn uses_builtin_theme(src: &str) -> bool {
    let mut cursor = 0;
    while let Some(after) = next_theme_type_end(src, cursor) {
        cursor = after;
        let Some(member) = skip_theme_trivia(&src[after..]).strip_prefix('.') else {
            continue;
        };
        let member = skip_theme_trivia(member);
        if ["light", "dark", "neobrutalismLight", "neobrutalismDark"]
            .iter()
            .any(|name| {
                member
                    .strip_prefix(name)
                    .is_some_and(|rest| !rest.bytes().next().is_some_and(is_ident_byte))
            })
        {
            return true;
        }
    }
    false
}

fn split_top_level_arg_spans(args: &str) -> Vec<(usize, usize)> {
    let bytes = args.as_bytes();
    let mut spans = Vec::new();
    let mut depth: usize = 0;
    let mut start = 0;
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'(' | b'[' | b'{' => depth += 1,
            b')' | b']' | b'}' => depth = depth.saturating_sub(1),
            b',' if depth == 0 => {
                spans.push((start, i));
                start = i + 1;
            }
            _ => {}
        }
        i += 1;
    }
    spans.push((start, bytes.len()));
    spans
}

fn trim_code_bounds(src: &str, start: usize, end: usize) -> Option<(usize, usize)> {
    let bytes = src.as_bytes();
    let mut i = start;
    let mut first_code: Option<usize> = None;
    let mut last_code_end = start;
    while i < end {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
            continue;
        }
        if bytes[i..end].starts_with(b"//") || bytes[i..end].starts_with(b"/*") {
            i = advance_non_code(bytes, i)?.min(end);
            continue;
        }
        let next_i = advance_non_code(bytes, i).map_or(i + 1, |n| n.min(end));
        if first_code.is_none() {
            first_code = Some(i);
        }
        last_code_end = next_i;
        i = next_i;
    }
    first_code.map(|s| (s, last_code_end))
}

fn named_argument<'a>(args: &'a str, name: &str) -> Option<&'a str> {
    split_top_level_arg_spans(args)
        .into_iter()
        .find_map(|(start, end)| {
            let (start, end) = trim_code_bounds(args, start, end)?;
            let value = args[start..end]
                .strip_prefix(name)?
                .trim_start()
                .strip_prefix(':')?;
            let (start, end) = trim_code_bounds(value, 0, value.len())?;
            Some(&value[start..end])
        })
}

fn explicit_font_name<'a>(args: &'a str, parameter: &str) -> Option<&'a str> {
    let typography = named_argument(args, "typography")?;
    let typography = typography
        .strip_prefix("const ")
        .unwrap_or(typography)
        .trim_start();
    let font_args = [
        "JustTypographyScheme.fromFontFamily(",
        "DefaultTypographyScheme(",
    ]
    .iter()
    .find_map(|constructor| typography.strip_prefix(constructor))?
    .strip_suffix(')')?;
    let literal = named_argument(font_args, parameter)?;
    let name = if let Some(single) = literal.strip_prefix('\'') {
        single.strip_suffix('\'')?
    } else {
        literal.strip_prefix('"')?.strip_suffix('"')?
    };
    (!name.is_empty() && !name.contains(['\'', '"', '\\', '$', '\r', '\n'])).then_some(name)
}

/// Reports whether every recognizable bootstrap theme supplies a different
/// literal font for this role. Unresolved Dart expressions keep the warning.
pub(crate) fn overrides_bootstrap_font(content: &str, parameter: &str, family: &str) -> bool {
    if uses_builtin_theme(content) {
        return false;
    }
    let mut cursor = 0;
    while let Some(open) = next_theme_call_open_paren(content, cursor) {
        let Some(close) = find_matching_paren(content, open) else {
            return false;
        };
        if explicit_font_name(&content[open + 1..close], parameter)
            .is_none_or(|name| name == family)
        {
            return false;
        }
        cursor = close + 1;
    }
    cursor != 0
}

fn try_replace_existing_preset(args: &str, dart_preset: &str) -> Option<(String, bool)> {
    for (span_start, span_end) in split_top_level_arg_spans(args) {
        let Some((code_start, code_end)) = trim_code_bounds(args, span_start, span_end) else {
            continue;
        };
        let Some(after_kw) = args[code_start..code_end].strip_prefix("preset") else {
            continue;
        };
        let after_kw_ws = after_kw.trim_start();
        let Some(after_colon) = after_kw_ws.strip_prefix(':') else {
            continue;
        };
        let colon_offset = code_end - after_colon.len();
        let Some((val_start, val_end)) = trim_code_bounds(args, colon_offset, code_end) else {
            return Some((args.to_string(), false));
        };
        let val = &args[val_start..val_end];
        if !PRESET_VALUE_REGEX.is_match(val) {
            return Some((args.to_string(), false));
        }
        let mut out = String::with_capacity(args.len() + dart_preset.len());
        out.push_str(&args[..val_start]);
        out.push_str(dart_preset);
        out.push_str(&args[val_end..]);
        return Some((out, true));
    }
    None
}

fn insert_preset_arg(args: &str, dart_preset: &str) -> String {
    let Some((_, last_code_end)) = trim_code_bounds(args, 0, args.len()) else {
        return if args.contains('\n') {
            format!("\n  preset: {dart_preset},\n")
        } else {
            format!("preset: {dart_preset}")
        };
    };
    let has_comma = args[..last_code_end].ends_with(',');
    let comma = if has_comma { "" } else { "," };
    let after_code = &args[last_code_end..];

    if !args.contains('\n') {
        return format!(
            "{}{comma} preset: {dart_preset}{after_code}",
            &args[..last_code_end]
        );
    }
    let indent = args
        .lines()
        .find_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with("//") || trimmed.starts_with("/*") {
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
    let after_trimmed = after_code.trim_end_matches([' ', '\t', '\r', '\n']);
    format!(
        "{}{comma}{after_trimmed}\n{indent}preset: {dart_preset},\n",
        &args[..last_code_end]
    )
}

fn rewrite_bootstrap_theme_preset(content: &str, dart_preset: &str) -> Option<(String, bool)> {
    let mut out = String::with_capacity(content.len() + 64);
    let mut cursor = 0;
    let mut any_rewritable = false;

    while let Some(open_idx) = next_theme_call_open_paren(content, cursor) {
        let Some(close_idx) = find_matching_paren(content, open_idx) else {
            break;
        };
        out.push_str(&content[cursor..=open_idx]);
        let args = &content[open_idx + 1..close_idx];
        match try_replace_existing_preset(args, dart_preset) {
            Some((updated_args, true)) => {
                any_rewritable = true;
                out.push_str(&updated_args);
            }
            Some((unchanged_args, false)) => {
                out.push_str(&unchanged_args);
            }
            None => {
                any_rewritable = true;
                out.push_str(&insert_preset_arg(args, dart_preset));
            }
        }
        out.push(')');
        cursor = close_idx + 1;
    }

    if !any_rewritable {
        return None;
    }
    out.push_str(&content[cursor..]);
    let changed = out != content;
    Some((out, changed))
}

/// Updates the `preset:` argument on active `JustThemeData` constructor calls
/// inside a generated `just_theme.dart` file.
pub(crate) fn update_bootstrap_preset(
    project_root: &Path,
    theme_rel: &ProjectRelPath,
    preset: &str,
) -> Result<ThemeUpdateOutcome, ThemeEditorError> {
    let dart_preset = dart_preset_enum_value(preset)?;
    let theme_file_path = safe_join(project_root, theme_rel)?;
    if !theme_file_path.exists() {
        return Ok(ThemeUpdateOutcome::Skipped);
    }

    let content =
        std::fs::read_to_string(&theme_file_path).map_err(|source| ThemeEditorError::Io {
            path: theme_file_path.clone(),
            source,
        })?;

    let Some((updated, changed)) = rewrite_bootstrap_theme_preset(&content, &dart_preset) else {
        return Ok(ThemeUpdateOutcome::Skipped);
    };

    if !changed {
        return Ok(ThemeUpdateOutcome::AlreadySynced);
    }

    atomic_write(&theme_file_path, &updated)?;
    Ok(ThemeUpdateOutcome::Updated)
}

fn resolve_theme_path(theme_file_path: &Path) -> Result<PathBuf> {
    let (root, relative) = if theme_file_path.is_relative() {
        (
            std::env::current_dir()?,
            ProjectRelPath::new(theme_file_path)?,
        )
    } else {
        if theme_file_path
            .components()
            .any(|c| matches!(c, Component::ParentDir))
        {
            return Err(PathGuardError::PathEscape(theme_file_path.display().to_string()).into());
        }
        let parent = theme_file_path.parent().ok_or_else(|| {
            anyhow::anyhow!("invalid theme file path: {}", theme_file_path.display())
        })?;
        let file_name = theme_file_path.file_name().ok_or_else(|| {
            anyhow::anyhow!("invalid theme file path: {}", theme_file_path.display())
        })?;
        (parent.to_path_buf(), ProjectRelPath::new(file_name)?)
    };
    Ok(safe_join(&root, &relative)?)
}

fn line_end_after(content: &str, idx: usize) -> usize {
    match content[idx..].find('\n') {
        Some(rel) => idx + rel + 1,
        None => content.len(),
    }
}

fn has_extension_registration(content: &str, theme_class_name: &str) -> bool {
    let bytes = content.as_bytes();
    let defaults_pat = format!("{theme_class_name}.defaults");
    let legacy_pat = format!("const {theme_class_name}()");
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        let prev_is_ident = i > 0 && is_ident_byte(bytes[i - 1]);
        if !prev_is_ident {
            if let Some(after) = content[i..].strip_prefix(&defaults_pat)
                && !after.bytes().next().is_some_and(is_ident_byte)
            {
                return true;
            }
            if content[i..].starts_with(&legacy_pat) {
                return true;
            }
        }
        i += 1;
    }
    false
}

fn find_register_anchor(content: &str, marker: &str) -> Option<(usize, usize, String)> {
    let bytes = content.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i..].starts_with(b"//") {
            let line_start = content[..i].rfind('\n').map_or(0, |n| n + 1);
            let before = &content[line_start..i];
            let comment_end = content[i..]
                .find(['\r', '\n'])
                .map_or(content.len(), |rel| i + rel);
            if before.bytes().all(|b| b == b' ' || b == b'\t')
                && content[i..comment_end].trim() == marker
            {
                return Some((line_start, comment_end, before.to_string()));
            }
            i = comment_end;
            continue;
        }
        if let Some(next_i) = advance_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        i += 1;
    }
    None
}

fn parse_import_directive(content: &str, start: usize) -> Option<(String, usize)> {
    let rest = content[start..].strip_prefix("import")?;
    let first_after = rest.bytes().next()?;
    if !first_after.is_ascii_whitespace() {
        return None;
    }
    let after_ws = rest.trim_start();
    let quote_offset = start + "import".len() + (rest.len() - after_ws.len());
    let quote = content.as_bytes().get(quote_offset).copied()?;
    if quote != b'\'' && quote != b'"' {
        return None;
    }
    let uri_start = quote_offset + 1;
    let bytes = content.as_bytes();
    let mut j = uri_start;
    while j < bytes.len() && bytes[j] != quote && bytes[j] != b'\n' && bytes[j] != b'\r' {
        if bytes[j] == b'\\' {
            j = (j + 2).min(bytes.len());
            continue;
        }
        j += 1;
    }
    if bytes.get(j) != Some(&quote) {
        return None;
    }
    let uri = content[uri_start..j].to_string();
    let mut k = j + 1;
    while k < bytes.len() {
        if let Some(next_k) = advance_non_code(bytes, k) {
            k = next_k;
            continue;
        }
        if bytes[k] == b';' {
            return Some((uri, k + 1));
        }
        k += 1;
    }
    None
}

fn collect_import_insert_points(content: &str) -> (Option<usize>, Option<usize>) {
    let bytes = content.as_bytes();
    let mut brace_depth = 0usize;
    let mut at_stmt_boundary = true;
    let mut last_pkg_end: Option<usize> = None;
    let mut last_import_end: Option<usize> = None;
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
            continue;
        }
        if bytes[i..].starts_with(b"//") || bytes[i..].starts_with(b"/*") {
            i = advance_non_code(bytes, i).unwrap_or(bytes.len());
            continue;
        }
        if let Some(next_i) = advance_non_code(bytes, i) {
            at_stmt_boundary = false;
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'{' => {
                brace_depth += 1;
                at_stmt_boundary = false;
            }
            b'}' => {
                brace_depth = brace_depth.saturating_sub(1);
                at_stmt_boundary = false;
            }
            b';' => at_stmt_boundary = true,
            b'i' if brace_depth == 0
                && at_stmt_boundary
                && let Some((uri, semi_end)) = parse_import_directive(content, i) =>
            {
                let line_end = line_end_after(content, semi_end);
                if uri.starts_with("package:") {
                    last_pkg_end = Some(line_end);
                }
                last_import_end = Some(line_end);
                at_stmt_boundary = true;
                i = semi_end;
                continue;
            }
            _ => at_stmt_boundary = false,
        }
        i += 1;
    }
    (last_pkg_end, last_import_end)
}

fn find_import_insertion(content: &str, target_uri: &str, eol: &str) -> Option<(usize, String)> {
    let bytes = content.as_bytes();
    let mut brace_depth = 0usize;
    let mut at_stmt_boundary = true;
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
            continue;
        }
        if bytes[i..].starts_with(b"//") || bytes[i..].starts_with(b"/*") {
            i = advance_non_code(bytes, i).unwrap_or(bytes.len());
            continue;
        }
        if let Some(next_i) = advance_non_code(bytes, i) {
            at_stmt_boundary = false;
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'{' => {
                brace_depth += 1;
                at_stmt_boundary = false;
            }
            b'}' => {
                brace_depth = brace_depth.saturating_sub(1);
                at_stmt_boundary = false;
            }
            b';' => at_stmt_boundary = true,
            b'i' if brace_depth == 0
                && at_stmt_boundary
                && let Some((uri, semi_end)) = parse_import_directive(content, i) =>
            {
                if uri == target_uri {
                    return None;
                }
                at_stmt_boundary = true;
                i = semi_end;
                continue;
            }
            _ => at_stmt_boundary = false,
        }
        i += 1;
    }
    let (last_pkg_end, last_import_end) = collect_import_insert_points(content);
    let insert_at = if target_uri.starts_with("package:") {
        last_pkg_end.or(last_import_end).unwrap_or(0)
    } else {
        last_import_end.unwrap_or(0)
    };
    let line = if insert_at == content.len() && insert_at > 0 && !content.ends_with('\n') {
        format!("{eol}import '{target_uri}';{eol}")
    } else {
        format!("import '{target_uri}';{eol}")
    };
    Some((insert_at, line))
}

/// Registers a component's `ThemeExtension` class inside `lib/core/theme/theme_data_material.dart`.
///
/// # Errors
/// Returns an error if the target path fails `safe_join` validation or if reading or writing fails.
pub fn register_theme_extension(
    theme_file_path: &Path,
    _package_name: &str,
    component_import_path: &str,
    theme_class_name: &str,
) -> Result<bool> {
    let safe_path = resolve_theme_path(theme_file_path)?;
    if !safe_path.exists() {
        return Ok(false);
    }

    let content = std::fs::read_to_string(&safe_path)
        .with_context(|| format!("Failed to read theme file at {}", safe_path.display()))?;

    if has_extension_registration(&content, theme_class_name) {
        return Ok(false);
    }

    let reg_marker = "// CLI:REGISTER_EXTENSIONS";
    let Some((anchor_start, anchor_end, indent)) = find_register_anchor(&content, reg_marker)
    else {
        logger::warning(&format!(
            "missing '{reg_marker}' anchor in {}; skipping {theme_class_name}.defaults registration",
            safe_path.display()
        ));
        return Ok(false);
    };

    let eol = if content.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    };
    let mut final_content = content.clone();
    let replacement = format!("{indent}{theme_class_name}.defaults,{eol}{indent}{reg_marker}");
    final_content.replace_range(anchor_start..anchor_end, &replacement);

    if let Some((insert_at, import_stmt)) =
        find_import_insertion(&final_content, component_import_path, eol)
    {
        final_content.insert_str(insert_at, &import_stmt);
    }

    if final_content == content {
        return Ok(false);
    }
    atomic_write(&safe_path, &final_content)
        .with_context(|| format!("Failed to update theme file at {}", safe_path.display()))?;
    Ok(true)
}

#[cfg(test)]
#[path = "theme_editor_tests.rs"]
mod tests;
