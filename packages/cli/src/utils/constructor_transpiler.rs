//! Dart constructor transpiler converting between conventional and primary-constructor syntax.
//!
//! # Invariants
//! - Only converts classes whose shape is unambiguously supported; all other code is returned unchanged.
//! - Uses a shared Dart-aware scanner so comments, raw strings, triple-quoted strings, escapes,
//!   and `${...}` interpolations are never mistaken for code delimiters.

use regex::Regex;
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};
use std::fmt::Write as _;
use std::sync::LazyLock;

use crate::utils::env_resolver::DartTarget;
use crate::utils::logger;

static FIELD_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?m)(?:^|\n)([ \t]*(?:(?:///[^\r\n]*\r?\n|@[A-Za-z_][A-Za-z0-9_.]*(?:\([^;\r\n()]*\))?[ \t]*(?:\r?\n|[ \t]+))[ \t]*)*)final\s+([^;{}=]+?)\s+([a-zA-Z0-9_]+)\s*(?:=\s*([^;{}]+?))?\s*;",
    )
    .expect("invariant: field regex is valid")
});

static CLASS_HEADER_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?m)^([ \t]*)((?:(?:abstract|sealed|base|interface|final|mixin)\s+)*)class\s+(const\s+)?([A-Za-z_][A-Za-z0-9_]*)",
    )
    .expect("invariant: class header regex is valid")
});

static NEW_CTOR_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?m)^([ \t]*)((?:(?:const|factory|external)[ \t]+)*)new\b[ \t]*([A-Za-z_][A-Za-z0-9_]*)?[ \t]*\(",
    )
    .expect("invariant: new constructor regex is valid")
});

pub(crate) fn is_dart_ident_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'$'
}

fn match_quote_delim(bytes: &[u8], i: usize) -> Option<(&'static [u8], bool)> {
    let rest = bytes.get(i..)?;
    if rest.starts_with(b"'''") {
        Some((b"'''", true))
    } else if rest.starts_with(b"\"\"\"") {
        Some((b"\"\"\"", true))
    } else if rest.starts_with(b"'") {
        Some((b"'", false))
    } else if rest.starts_with(b"\"") {
        Some((b"\"", false))
    } else {
        None
    }
}

fn skip_line_comment(bytes: &[u8], start: usize) -> usize {
    let mut j = start + 2;
    while j < bytes.len() && bytes[j] != b'\n' {
        j += 1;
    }
    j
}

fn skip_block_comment(bytes: &[u8], start: usize) -> usize {
    let mut depth = 1usize;
    let mut j = start + 2;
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
    if depth == 0 { j } else { bytes.len() }
}

fn skip_raw_string(bytes: &[u8], start: usize, delim: &[u8], is_triple: bool) -> usize {
    let mut j = start + delim.len();
    while j < bytes.len() {
        if bytes[j..].starts_with(delim) {
            return j + delim.len();
        }
        if !is_triple && bytes[j] == b'\n' {
            return j;
        }
        j += 1;
    }
    bytes.len()
}

struct StringFrame {
    delim: &'static [u8],
    is_triple: bool,
    in_interp: bool,
    brace_depth: usize,
}

fn is_raw_string_start(bytes: &[u8], i: usize) -> bool {
    bytes.get(i) == Some(&b'r')
        && (i == 0 || !is_dart_ident_byte(bytes[i - 1]))
        && matches!(bytes.get(i + 1), Some(b'\'' | b'"'))
}

fn skip_dart_string_with_interp(
    bytes: &[u8],
    start: usize,
    delim: &'static [u8],
    is_triple: bool,
) -> usize {
    let mut stack = vec![StringFrame {
        delim,
        is_triple,
        in_interp: false,
        brace_depth: 0,
    }];
    let mut j = start + delim.len();

    while j < bytes.len() && !stack.is_empty() {
        let Some(frame) = stack.last_mut() else {
            break;
        };
        if !frame.in_interp {
            if bytes[j] == b'\\' {
                j = (j + 2).min(bytes.len());
            } else if bytes[j] == b'$' && bytes.get(j + 1) == Some(&b'{') {
                frame.in_interp = true;
                frame.brace_depth = 1;
                j += 2;
            } else if bytes[j..].starts_with(frame.delim) {
                j += frame.delim.len();
                stack.pop();
            } else if !frame.is_triple && bytes[j] == b'\n' {
                stack.pop();
            } else {
                j += 1;
            }
            continue;
        }

        if bytes[j..].starts_with(b"//") {
            j = skip_line_comment(bytes, j);
        } else if bytes[j..].starts_with(b"/*") {
            j = skip_block_comment(bytes, j);
        } else if is_raw_string_start(bytes, j)
            && let Some((d, triple)) = match_quote_delim(bytes, j + 1)
        {
            j = skip_raw_string(bytes, j + 1, d, triple);
        } else if let Some((d, triple)) = match_quote_delim(bytes, j) {
            j += d.len();
            stack.push(StringFrame {
                delim: d,
                is_triple: triple,
                in_interp: false,
                brace_depth: 0,
            });
        } else if bytes[j] == b'{' {
            frame.brace_depth += 1;
            j += 1;
        } else if bytes[j] == b'}' {
            frame.brace_depth -= 1;
            j += 1;
            if frame.brace_depth == 0 {
                frame.in_interp = false;
            }
        } else {
            j += 1;
        }
    }

    j
}

/// Advances past a Dart comment or string literal starting at byte offset `i`.
///
/// Handles `//` line comments, nested `/* ... */` block comments, raw strings,
/// single/double and triple-quoted strings, escapes, and `${...}` interpolations.
pub(crate) fn advance_dart_non_code(bytes: &[u8], i: usize) -> Option<usize> {
    let rest = bytes.get(i..)?;
    if rest.starts_with(b"//") {
        return Some(skip_line_comment(bytes, i));
    }
    if rest.starts_with(b"/*") {
        return Some(skip_block_comment(bytes, i));
    }
    if is_raw_string_start(bytes, i)
        && let Some((delim, is_triple)) = match_quote_delim(bytes, i + 1)
    {
        return Some(skip_raw_string(bytes, i + 1, delim, is_triple));
    }
    if let Some((delim, is_triple)) = match_quote_delim(bytes, i) {
        return Some(skip_dart_string_with_interp(bytes, i, delim, is_triple));
    }
    None
}

/// Collects sorted, non-overlapping byte ranges for all comments and string literals.
pub(crate) fn scan_non_code_ranges(code: &str) -> Vec<(usize, usize)> {
    let bytes = code.as_bytes();
    let mut ranges = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            ranges.push((i, next_i));
            i = next_i.max(i + 1);
        } else {
            i += 1;
        }
    }
    ranges
}

pub(crate) fn in_non_code(ranges: &[(usize, usize)], offset: usize) -> bool {
    ranges
        .binary_search_by(|&(start, end)| {
            if offset < start {
                Ordering::Greater
            } else if offset >= end {
                Ordering::Less
            } else {
                Ordering::Equal
            }
        })
        .is_ok()
}

fn find_matching_brace(code: &str, open_brace_idx: usize) -> Option<usize> {
    find_matching_delimiter(code, open_brace_idx, b'{', b'}')
}

fn find_matching_delimiter(code: &str, open_idx: usize, open: u8, close: u8) -> Option<usize> {
    let bytes = code.as_bytes();
    if bytes.get(open_idx) != Some(&open) {
        return None;
    }
    let mut depth = 0usize;
    let mut i = open_idx;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        let b = bytes[i];
        if b == open {
            depth += 1;
        } else if b == close {
            depth -= 1;
            if depth == 0 {
                return Some(i);
            }
        }
        i += 1;
    }
    None
}

fn find_matching_angle(code: &str, open_angle_idx: usize) -> Option<usize> {
    let bytes = code.as_bytes();
    if bytes.get(open_angle_idx) != Some(&b'<') {
        return None;
    }
    let mut depth = 0usize;
    let mut i = open_angle_idx;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'<' if matches!(bytes.get(i + 1), Some(b'=' | b'<')) => i += 2,
            b'<' => {
                depth += 1;
                i += 1;
            }
            b'>' if i > 0 && bytes[i - 1] == b'=' => i += 1,
            b'>' => {
                depth -= 1;
                if depth == 0 {
                    return Some(i);
                }
                i += 1;
            }
            b'{' | b';' => return None,
            _ => i += 1,
        }
    }
    None
}

fn find_top_level_byte(code: &str, start: usize, targets: &[u8]) -> Option<usize> {
    let bytes = code.as_bytes();
    let mut i = start;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        if targets.contains(&bytes[i]) {
            return Some(i);
        }
        i += 1;
    }
    None
}

/// Returns the `{}` nesting depth at `offset` within `text`, ignoring comments and strings.
fn brace_depth_at(text: &str, offset: usize) -> usize {
    let bytes = &text.as_bytes()[..offset.min(text.len())];
    let mut depth = 0usize;
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'{' => depth += 1,
            b'}' => depth = depth.saturating_sub(1),
            _ => {}
        }
        i += 1;
    }
    depth
}

#[derive(Default)]
struct DelimDepth {
    paren: usize,
    brace: usize,
    bracket: usize,
    angle: usize,
}

impl DelimDepth {
    fn is_zero(&self) -> bool {
        self.paren == 0 && self.brace == 0 && self.bracket == 0 && self.angle == 0
    }

    fn step(&mut self, bytes: &[u8], i: usize) -> usize {
        match bytes[i] {
            b'(' => self.paren += 1,
            b')' => self.paren = self.paren.saturating_sub(1),
            b'{' => self.brace += 1,
            b'}' => self.brace = self.brace.saturating_sub(1),
            b'[' => self.bracket += 1,
            b']' => self.bracket = self.bracket.saturating_sub(1),
            b'<' if matches!(bytes.get(i + 1), Some(b'=' | b'<')) => return 2,
            b'<' => self.angle += 1,
            b'>' if i > 0 && bytes[i - 1] == b'=' => {}
            b'>' => self.angle = self.angle.saturating_sub(1),
            _ => {}
        }
        1
    }
}

/// Splits a constructor parameter list by top-level commas, respecting nested parentheses,
/// brackets, braces, angle brackets, strings, and comments.
fn split_parameters(raw: &str) -> Vec<String> {
    let bytes = raw.as_bytes();
    let mut chunks = Vec::new();
    let mut depth = DelimDepth::default();
    let mut start = 0;
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        if bytes[i] == b',' && depth.is_zero() {
            let chunk = raw[start..i].trim();
            if !chunk.is_empty() {
                chunks.push(chunk.to_string());
            }
            start = i + 1;
            i += 1;
            continue;
        }
        i += depth.step(bytes, i);
    }
    let last = raw[start..].trim();
    if !last.is_empty() {
        chunks.push(last.to_string());
    }
    chunks
}

/// Finds the first top-level `=` that introduces a default value (not `==`, `=>`, `<=`, `>=`, `!=`).
fn find_default_separator(decl: &str) -> Option<usize> {
    let bytes = decl.as_bytes();
    let mut depth = DelimDepth::default();
    let mut i = 0;
    while i < bytes.len() {
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            i = next_i;
            continue;
        }
        if bytes[i] == b'=' && depth.is_zero() {
            let next = bytes.get(i + 1).copied();
            let prev = if i > 0 { Some(bytes[i - 1]) } else { None };
            let is_operator = matches!(next, Some(b'=' | b'>'))
                || matches!(prev, Some(b'=' | b'!' | b'<' | b'>'));
            if !is_operator {
                return Some(i);
            }
        }
        i += depth.step(bytes, i);
    }
    None
}

struct FieldInfo {
    leading_meta: Vec<String>,
    type_name: String,
    default_value: Option<String>,
    span: (usize, usize),
}

struct ClassInfo {
    full_start: usize,
    open_brace_idx: usize,
    close_brace_idx: usize,
    modifiers: String,
    class_name: String,
    type_params: String,
    heritage: String,
}

fn first_non_ws_offset(text: &str, from: usize) -> usize {
    text[from..]
        .bytes()
        .position(|b| !b.is_ascii_whitespace())
        .map_or(from, |rel| from + rel)
}

fn extract_leading_meta(raw_prefix: &str) -> Vec<String> {
    raw_prefix
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(str::to_string)
        .collect()
}

fn collect_primary_candidate_classes(code: &str, non_code: &[(usize, usize)]) -> Vec<ClassInfo> {
    let mut classes = Vec::new();
    for cap in CLASS_HEADER_REGEX.captures_iter(code) {
        let (Some(full_match), Some(name_match)) = (cap.get(0), cap.get(4)) else {
            continue;
        };
        if in_non_code(non_code, first_non_ws_offset(code, full_match.start())) {
            continue;
        }
        let modifiers = cap.get(2).map_or("", |m| m.as_str()).to_string();
        let class_name = name_match.as_str().to_string();
        let mut cursor = first_non_ws_offset(code, name_match.end());
        let type_params = if code.as_bytes().get(cursor) == Some(&b'<') {
            match find_matching_angle(code, cursor) {
                Some(end_angle) => {
                    let tp = code[cursor..=end_angle].to_string();
                    cursor = end_angle + 1;
                    tp
                }
                None => String::new(),
            }
        } else {
            String::new()
        };
        let Some(open_brace_idx) = find_top_level_byte(code, cursor, b"{") else {
            continue;
        };
        let raw_heritage = code[cursor..open_brace_idx].trim();
        if raw_heritage.starts_with('(') {
            continue;
        }
        let Some(close_brace_idx) = find_matching_brace(code, open_brace_idx) else {
            continue;
        };
        classes.push(ClassInfo {
            full_start: full_match.start(),
            open_brace_idx,
            close_brace_idx,
            modifiers,
            class_name,
            type_params,
            heritage: raw_heritage.to_string(),
        });
    }
    classes.sort_by_key(|c| std::cmp::Reverse(c.full_start));
    classes
}

fn find_single_generative_ctor(
    class_body: &str,
    non_code_body: &[(usize, usize)],
    class_name: &str,
) -> Option<(usize, bool, usize)> {
    let ctor_pattern = format!(
        r"(?m)(?:^|\n)([ \t]*(?:///[^\r\n]*\r?\n[ \t]*)*)(const\s+)?{}(\.[a-zA-Z0-9_]+)?\s*\(",
        regex::escape(class_name)
    );
    let ctor_find_regex = Regex::new(&ctor_pattern).ok()?;
    let mut generative_ctors = Vec::new();
    for cap in ctor_find_regex.captures_iter(class_body) {
        let Some(full) = cap.get(0) else {
            continue;
        };
        let start = full.start();
        let open_paren_idx = full.end() - 1;
        if in_non_code(non_code_body, open_paren_idx)
            || brace_depth_at(class_body, open_paren_idx) != 0
        {
            continue;
        }
        let trimmed_prefix = class_body[..start].trim_end();
        if [
            "factory", "return", "=", "=>", "new", ":", "(", ",", "[", "?", "throw",
        ]
        .iter()
        .any(|tok| trimmed_prefix.ends_with(tok))
        {
            continue;
        }
        let is_const = cap.get(2).is_some();
        let named_sub = cap.get(3).is_some();
        generative_ctors.push((start, is_const, named_sub, open_paren_idx));
    }
    if generative_ctors.len() != 1 {
        return None;
    }
    let (start, is_const, named_sub, open_paren_idx) = generative_ctors.remove(0);
    (!named_sub).then_some((start, is_const, open_paren_idx))
}

fn collect_class_fields(
    class_body: &str,
    non_code_body: &[(usize, usize)],
) -> HashMap<String, FieldInfo> {
    let mut fields = HashMap::new();
    for cap in FIELD_REGEX.captures_iter(class_body) {
        let (Some(full_cap), Some(type_cap), Some(name_cap)) = (cap.get(0), cap.get(2), cap.get(3))
        else {
            continue;
        };
        if in_non_code(non_code_body, name_cap.start())
            || brace_depth_at(class_body, name_cap.start()) != 0
        {
            continue;
        }
        let leading_meta = cap
            .get(1)
            .map_or_else(Vec::new, |m| extract_leading_meta(m.as_str()));
        let type_name = type_cap
            .as_str()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        let default_value = cap.get(4).map(|m| m.as_str().trim().to_string());
        fields.insert(
            name_cap.as_str().to_string(),
            FieldInfo {
                leading_meta,
                type_name,
                default_value,
                span: (full_cap.start(), full_cap.end()),
            },
        );
    }
    fields
}

fn push_field_param(
    out: &mut Vec<String>,
    f_info: &FieldInfo,
    required: bool,
    name: &str,
    default_override: Option<&str>,
) {
    for meta in &f_info.leading_meta {
        out.push(format!("  {meta}"));
    }
    let req_kw = if required { "required " } else { "" };
    let default_val = default_override.or(f_info.default_value.as_deref());
    if let Some(d_val) = default_val {
        out.push(format!(
            "  {req_kw}final {} {name} = {d_val},",
            f_info.type_name
        ));
    } else {
        out.push(format!("  {req_kw}final {} {name},", f_info.type_name));
    }
}

struct PrimaryParamBuild {
    params: Vec<String>,
    field_spans: Vec<(usize, usize)>,
}

fn build_primary_params(
    named_params_content: &str,
    fields: &HashMap<String, FieldInfo>,
) -> Option<PrimaryParamBuild> {
    let mut new_params = Vec::new();
    let mut field_spans = Vec::new();
    let mut seen_fields = HashSet::new();

    for chunk in split_parameters(named_params_content) {
        let trimmed = chunk.trim();
        if trimmed.is_empty() {
            continue;
        }
        if trimmed.starts_with("super.") || trimmed.starts_with("required super.") {
            new_params.push(format!("  {trimmed},"));
        } else if let Some(rest) = trimmed.strip_prefix("required this.") {
            let p_name = rest.trim();
            let f_info = fields.get(p_name)?;
            if !seen_fields.insert(p_name.to_string()) {
                return None;
            }
            push_field_param(&mut new_params, f_info, true, p_name, None);
            field_spans.push(f_info.span);
        } else {
            let rest = trimmed.strip_prefix("this.")?.trim();
            let (p_name, d_override) = match find_default_separator(rest) {
                Some(idx) => (rest[..idx].trim(), Some(rest[idx + 1..].trim())),
                None => (rest, None),
            };
            let f_info = fields.get(p_name)?;
            if (d_override.is_some() && f_info.default_value.is_some())
                || !seen_fields.insert(p_name.to_string())
            {
                return None;
            }
            push_field_param(&mut new_params, f_info, false, p_name, d_override);
            field_spans.push(f_info.span);
        }
    }

    (!new_params.is_empty()).then_some(PrimaryParamBuild {
        params: new_params,
        field_spans,
    })
}

fn clean_class_body(body: &str) -> String {
    let mut cleaned = Vec::new();
    let mut prev_empty = false;
    for line in body.lines() {
        if line.trim().is_empty() {
            if !prev_empty {
                cleaned.push("");
                prev_empty = true;
            }
        } else {
            cleaned.push(line);
            prev_empty = false;
        }
    }
    cleaned.join("\n")
}

fn try_convert_class_to_primary(class_info: &ClassInfo, class_body: &str) -> Option<String> {
    let non_code_body = scan_non_code_ranges(class_body);
    let (ctor_start, is_const, open_paren_idx) =
        find_single_generative_ctor(class_body, &non_code_body, &class_info.class_name)?;
    let close_paren_idx = find_matching_delimiter(class_body, open_paren_idx, b'(', b')')?;
    let after_paren = class_body[close_paren_idx + 1..].trim_start();
    if !after_paren.starts_with(';') {
        return None;
    }
    let semi_offset = find_top_level_byte(class_body, close_paren_idx + 1, b";")?;
    let inner = class_body[open_paren_idx + 1..close_paren_idx].trim();
    if !inner.starts_with('{') || !inner.ends_with('}') {
        return None;
    }
    let fields = collect_class_fields(class_body, &non_code_body);
    let built = build_primary_params(&inner[1..inner.len() - 1], &fields)?;
    let (new_params, field_spans) = (built.params, built.field_spans);

    let mut spans = Vec::with_capacity(field_spans.len() + 1);
    spans.push((ctor_start, semi_offset + 1));
    spans.extend(field_spans);
    spans.sort_by_key(|&(s, _)| s);
    if spans.windows(2).any(|w| w[0].1 > w[1].0) {
        return None;
    }
    spans.reverse();
    let mut new_body = class_body.to_string();
    for (s, e) in spans {
        if s < e && e <= new_body.len() {
            new_body.replace_range(s..e, "");
        }
    }
    let cleaned_body = clean_class_body(&new_body);
    let class_kw = if is_const { "class const" } else { "class" };
    let modifiers = if class_info.modifiers.is_empty() {
        String::new()
    } else {
        format!("{} ", class_info.modifiers.trim())
    };
    let heritage = if class_info.heritage.is_empty() {
        String::new()
    } else {
        format!(" {}", class_info.heritage)
    };
    Some(format!(
        "{modifiers}{class_kw} {}{}({{\n{}\n}}){heritage} {{{cleaned_body}\n}}",
        class_info.class_name,
        class_info.type_params,
        new_params.join("\n")
    ))
}

/// Transpiles Dart code using standard constructor syntax into primary constructor syntax.
///
/// Leaves unsupported classes and untouched regions completely unchanged.
#[must_use]
pub fn transpile_to_primary_constructor(code: &str) -> String {
    let non_code = scan_non_code_ranges(code);
    let classes = collect_primary_candidate_classes(code, &non_code);
    if classes.is_empty() {
        return code.to_string();
    }

    let mut result = code.to_string();
    let mut modified_any = false;
    for class_info in classes {
        let class_body = &result[class_info.open_brace_idx + 1..class_info.close_brace_idx];
        if let Some(new_class) = try_convert_class_to_primary(&class_info, class_body) {
            result.replace_range(
                class_info.full_start..=class_info.close_brace_idx,
                &new_class,
            );
            modified_any = true;
        }
    }
    if !modified_any {
        return code.to_string();
    }
    result
}

/// Rewrites code for the project's configured [`DartTarget`].
pub fn apply_dart_target(code: &str, target: DartTarget) -> String {
    match target {
        DartTarget::Primary => transpile_to_primary_constructor(code),
        DartTarget::Standard => {
            let (converted, skipped) = transpile_to_standard_constructor(code);
            for class_name in skipped {
                logger::warning(&format!(
                    "Class \"{class_name}\" could not be converted to a standard constructor and still \
                     uses primary-constructor syntax. Enable the `primary-constructors` \
                     experiment or convert it manually."
                ));
            }
            converted
        }
    }
}

enum PrimaryParam {
    Field {
        comments: Vec<String>,
        required: bool,
        type_name: String,
        name: String,
        default_value: Option<String>,
    },
    Super {
        comments: Vec<String>,
        text: String,
    },
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ParamGroup {
    Positional,
    Named,
    OptionalPositional,
}

fn strip_leading_comments(chunk: &str) -> &str {
    let bytes = chunk.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
        } else if bytes[i..].starts_with(b"//") {
            i = skip_line_comment(bytes, i);
        } else if bytes[i..].starts_with(b"/*") {
            i = skip_block_comment(bytes, i);
        } else {
            break;
        }
    }
    chunk[i..].trim_end()
}

fn consume_leading_meta(chunk: &str) -> (Vec<String>, &str) {
    let bytes = chunk.as_bytes();
    let mut meta = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
        } else if bytes[i..].starts_with(b"//") {
            let end = skip_line_comment(bytes, i);
            meta.push(chunk[i..end].trim().to_string());
            i = end;
        } else if bytes[i..].starts_with(b"/*") {
            let end = skip_block_comment(bytes, i);
            meta.push(chunk[i..end].trim().to_string());
            i = end;
        } else if bytes[i] == b'@' {
            let mut end = i + 1;
            while end < bytes.len() && (is_dart_ident_byte(bytes[end]) || bytes[end] == b'.') {
                end += 1;
            }
            if bytes.get(end) == Some(&b'(') {
                let Some(close) = find_matching_delimiter(chunk, end, b'(', b')') else {
                    break;
                };
                end = close + 1;
            }
            meta.push(chunk[i..end].trim().to_string());
            i = end;
        } else {
            break;
        }
    }
    (meta, chunk[i..].trim())
}

fn parse_primary_param(chunk: &str) -> Result<Option<PrimaryParam>, ()> {
    let (comments, decl_raw) = consume_leading_meta(chunk);
    if decl_raw.is_empty() {
        return Ok(None);
    }
    let (required, rest) = match decl_raw.strip_prefix("required") {
        Some(tail) if tail.as_bytes().first().is_some_and(u8::is_ascii_whitespace) => {
            (true, tail.trim_start())
        }
        _ => (false, decl_raw),
    };
    if rest.starts_with("super.") {
        let text = decl_raw
            .lines()
            .map(str::trim)
            .collect::<Vec<_>>()
            .join(" ");
        return Ok(Some(PrimaryParam::Super { comments, text }));
    }
    let rest = rest
        .strip_prefix("final")
        .filter(|tail| tail.as_bytes().first().is_some_and(u8::is_ascii_whitespace))
        .ok_or(())?
        .trim_start();
    let (signature_raw, default_value) = match find_default_separator(rest) {
        Some(idx) => (
            rest[..idx].trim_end(),
            Some(rest[idx + 1..].trim().to_string()),
        ),
        None => (rest.trim_end(), None),
    };
    let signature = signature_raw
        .lines()
        .map(str::trim)
        .collect::<Vec<_>>()
        .join(" ");
    let name_start = signature
        .char_indices()
        .rev()
        .take_while(|(_, c)| c.is_ascii_alphanumeric() || *c == '_')
        .last()
        .map(|(i, _)| i)
        .ok_or(())?;
    let name = signature[name_start..].to_string();
    let type_name = signature[..name_start].trim().to_string();
    if name.is_empty() || name.starts_with(|c: char| c.is_ascii_digit()) {
        return Err(());
    }
    Ok(Some(PrimaryParam::Field {
        comments,
        required,
        type_name,
        name,
        default_value,
    }))
}

fn parse_primary_params(raw: &str) -> Result<Vec<(ParamGroup, PrimaryParam)>, ()> {
    let mut params = Vec::new();
    for chunk in split_parameters(raw) {
        let body = strip_leading_comments(&chunk);
        let group_spec = match body.as_bytes().first().copied() {
            Some(b'{') => Some((ParamGroup::Named, b'{', b'}')),
            Some(b'[') => Some((ParamGroup::OptionalPositional, b'[', b']')),
            _ => None,
        };
        let Some((group, open, close)) = group_spec else {
            if let Some(param) = parse_primary_param(&chunk)? {
                params.push((ParamGroup::Positional, param));
            }
            continue;
        };
        let Some(end) = find_matching_delimiter(body, 0, open, close) else {
            return Err(());
        };
        if !strip_leading_comments(&body[end + 1..]).is_empty() {
            return Err(());
        }
        for inner_chunk in split_parameters(&body[1..end]) {
            if let Some(param) = parse_primary_param(&inner_chunk)? {
                params.push((group, param));
            }
        }
    }
    Ok(params)
}

fn render_standard_param(param: &PrimaryParam, param_indent: &str) -> String {
    let mut out = String::new();
    match param {
        PrimaryParam::Field {
            required,
            name,
            default_value,
            ..
        } => {
            out.push_str(param_indent);
            if *required {
                out.push_str("required ");
            }
            out.push_str("this.");
            out.push_str(name);
            if let Some(default_value) = default_value {
                out.push_str(" = ");
                out.push_str(default_value);
            }
        }
        PrimaryParam::Super { comments, text } => {
            for comment in comments {
                let _ = writeln!(out, "{param_indent}{comment}");
            }
            out.push_str(param_indent);
            out.push_str(text);
        }
    }
    out.push(',');
    out
}

fn render_standard_members(
    indent: &str,
    class_name: &str,
    is_const: bool,
    params: &[(ParamGroup, PrimaryParam)],
) -> String {
    let member_indent = format!("{indent}  ");
    let param_indent = format!("{indent}    ");
    let mut fields = Vec::new();
    for (_, param) in params {
        if let PrimaryParam::Field {
            comments,
            type_name,
            name,
            ..
        } = param
        {
            let mut field = String::new();
            for comment in comments {
                let _ = writeln!(field, "{member_indent}{comment}");
            }
            if type_name.is_empty() {
                let _ = write!(field, "{member_indent}final {name};");
            } else {
                let _ = write!(field, "{member_indent}final {type_name} {name};");
            }
            fields.push(field);
        }
    }
    let positional: Vec<String> = params
        .iter()
        .filter(|(g, _)| *g == ParamGroup::Positional)
        .map(|(_, p)| render_standard_param(p, &param_indent))
        .collect();
    let optional_group = params
        .iter()
        .find(|(g, _)| *g != ParamGroup::Positional)
        .map(|(g, _)| *g);
    let optional: Vec<String> = params
        .iter()
        .filter(|(g, _)| *g != ParamGroup::Positional)
        .map(|(_, p)| render_standard_param(p, &param_indent))
        .collect();
    let const_kw = if is_const { "const " } else { "" };
    let ctor = render_ctor_block(
        &member_indent,
        const_kw,
        class_name,
        &positional,
        optional_group,
        &optional,
    );
    let documented = params
        .iter()
        .any(|(_, p)| matches!(p, PrimaryParam::Field { comments, .. } if !comments.is_empty()));
    let sep = if documented { "\n\n" } else { "\n" };
    if fields.is_empty() {
        ctor
    } else {
        format!("{}\n\n{ctor}", fields.join(sep))
    }
}

fn render_ctor_block(
    member_indent: &str,
    const_kw: &str,
    class_name: &str,
    positional: &[String],
    optional_group: Option<ParamGroup>,
    optional: &[String],
) -> String {
    if positional.is_empty() && optional_group.is_none() {
        return format!("{member_indent}{const_kw}{class_name}();");
    }
    let mut ctor = format!("{member_indent}{const_kw}{class_name}(\n");
    if !positional.is_empty() {
        ctor.push_str(&positional.join("\n"));
        ctor.push('\n');
    }
    if let Some(group) = optional_group {
        let (open, close) = if group == ParamGroup::Named {
            ('{', '}')
        } else {
            ('[', ']')
        };
        if positional.is_empty() {
            ctor = format!("{member_indent}{const_kw}{class_name}({open}\n");
        } else {
            ctor.pop();
            let _ = writeln!(ctor, " {open}");
        }
        ctor.push_str(&optional.join("\n"));
        let _ = write!(ctor, "\n{member_indent}{close});");
    } else {
        let _ = write!(ctor, "{member_indent});");
    }
    ctor
}

fn rewrite_new_constructors(body: &str, class_name: &str) -> String {
    let non_code = scan_non_code_ranges(body);
    let mut result = String::with_capacity(body.len());
    let mut last = 0;
    for cap in NEW_CTOR_REGEX.captures_iter(body) {
        let Some(full) = cap.get(0) else {
            continue;
        };
        if in_non_code(&non_code, first_non_ws_offset(body, full.start()))
            || brace_depth_at(body, full.start()) != 0
        {
            continue;
        }
        result.push_str(&body[last..full.start()]);
        result.push_str(cap.get(1).map_or("", |m| m.as_str()));
        result.push_str(cap.get(2).map_or("", |m| m.as_str()));
        result.push_str(class_name);
        if let Some(name) = cap.get(3) {
            result.push('.');
            result.push_str(name.as_str());
        }
        result.push('(');
        last = full.end();
    }
    result.push_str(&body[last..]);
    result
}

struct Conversion {
    start: usize,
    end: usize,
    replacement: String,
}

fn convert_conventional_class_members(
    code: &str,
    cursor: usize,
    class_name: &str,
) -> Option<Conversion> {
    let open_brace = find_top_level_byte(code, cursor, b"{;")?;
    if code.as_bytes()[open_brace] != b'{' {
        return None;
    }
    let close_brace = find_matching_brace(code, open_brace)?;
    let body = &code[open_brace + 1..close_brace];
    let rewritten = rewrite_new_constructors(body, class_name);
    (rewritten != body).then_some(Conversion {
        start: open_brace + 1,
        end: close_brace,
        replacement: rewritten,
    })
}

fn convert_class_to_standard(
    code: &str,
    cap: &regex::Captures<'_>,
) -> Result<Option<Conversion>, String> {
    let (Some(full), Some(name_match)) = (cap.get(0), cap.get(4)) else {
        return Ok(None);
    };
    let indent = cap.get(1).map_or("", |m| m.as_str());
    let modifiers = cap.get(2).map_or("", |m| m.as_str());
    let is_const = cap.get(3).is_some();
    let class_name = name_match.as_str();
    let mut cursor = first_non_ws_offset(code, name_match.end());
    let type_params = if code.as_bytes().get(cursor) == Some(&b'<') {
        let Some(end) = find_matching_angle(code, cursor) else {
            return Ok(None);
        };
        let tp = &code[cursor..=end];
        cursor = end + 1;
        tp
    } else {
        ""
    };
    let open_paren = first_non_ws_offset(code, cursor);
    if code.as_bytes().get(open_paren) != Some(&b'(') {
        return Ok(convert_conventional_class_members(code, cursor, class_name));
    }
    let Some(close_paren) = find_matching_delimiter(code, open_paren, b'(', b')') else {
        return Err(class_name.to_string());
    };
    let Ok(params) = parse_primary_params(&code[open_paren + 1..close_paren]) else {
        return Err(class_name.to_string());
    };
    let Some(terminator) = find_top_level_byte(code, close_paren + 1, b"{;") else {
        return Err(class_name.to_string());
    };
    let heritage = code[close_paren + 1..terminator].trim();
    let (body_rest, end) = if code.as_bytes()[terminator] == b'{' {
        let Some(close_brace) = find_matching_brace(code, terminator) else {
            return Err(class_name.to_string());
        };
        let rest = code[terminator + 1..=close_brace].trim_start_matches(['\r', '\n']);
        (rewrite_new_constructors(rest, class_name), close_brace + 1)
    } else {
        (format!("{indent}}}"), terminator + 1)
    };
    let members = render_standard_members(indent, class_name, is_const, &params);
    let heritage_part = if heritage.is_empty() {
        String::new()
    } else {
        format!(" {heritage}")
    };
    let separator = if body_rest.trim_start().starts_with('}') {
        "\n"
    } else {
        "\n\n"
    };
    Ok(Some(Conversion {
        start: full.start(),
        end,
        replacement: format!(
            "{indent}{modifiers}class {class_name}{type_params}{heritage_part} {{\n{members}{separator}{body_rest}"
        ),
    }))
}

/// Transpiles Dart code written with primary constructors back into conventional constructors.
///
/// Classes with unsupported shapes are left untouched and their names are returned so the caller
/// can warn the user.
#[must_use]
pub fn transpile_to_standard_constructor(code: &str) -> (String, Vec<String>) {
    let non_code = scan_non_code_ranges(code);
    let mut conversions = Vec::new();
    let mut skipped = Vec::new();
    for cap in CLASS_HEADER_REGEX.captures_iter(code) {
        let Some(full) = cap.get(0) else {
            continue;
        };
        if in_non_code(&non_code, first_non_ws_offset(code, full.start())) {
            continue;
        }
        match convert_class_to_standard(code, &cap) {
            Ok(Some(conv)) => conversions.push(conv),
            Ok(None) => {}
            Err(name) => skipped.push(name),
        }
    }
    let mut result = code.to_string();
    for conversion in conversions.into_iter().rev() {
        result.replace_range(conversion.start..conversion.end, &conversion.replacement);
    }
    (result, skipped)
}

#[cfg(test)]
#[path = "constructor_transpiler_tests.rs"]
mod tests;
