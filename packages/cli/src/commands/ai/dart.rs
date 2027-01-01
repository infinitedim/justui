//! Read public Dart declarations only. Never evaluate project code or emit source comments.
//! Keep offset-based scans on ASCII delimiters and skip nested bodies as a unit.

use regex::Regex;
use std::collections::BTreeMap;
use std::fmt::Write;
use std::sync::LazyLock;

static DECL: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?m)^[ \t]*(?:abstract |base |sealed |final |interface |mixin )*(class|enum|mixin) (?:const )?([A-Z]\w*)(<[^>{}]+>)?")
        .expect("invariant: Dart class, enum, or mixin header")
});

static FIELD: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[ \t]*(?:late )?(?:final )?([\w<>?,. ()\s]+?)\s+(\w+) *(?:;|=)")
        .expect("invariant: Dart field")
});

static FORWARD: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\bthis\.(\w+)").expect("invariant: initializing formal"));

// Track nested Dart interpolation separately from string delimiters. In a raw
// literal even a final backslash is data. Malformed literals consume the tail.
fn skip_literal(text: &str, raw: bool, depth: u8) -> &str {
    if depth > 32 {
        return "";
    }
    let width = if text.starts_with("'''") || text.starts_with("\"\"\"") {
        3
    } else {
        1
    };
    let delimiter = &text[..width];
    let mut rest = &text[width..];
    while !rest.is_empty() {
        if let Some(tail) = rest.strip_prefix(delimiter) {
            return tail;
        }
        if !raw && let Some(tail) = rest.strip_prefix("\x24{") {
            rest = skip_interpolation(tail, depth + 1);
        } else {
            if !raw {
                rest = rest.strip_prefix('\\').unwrap_or(rest);
            }
            rest = step(rest);
        }
    }
    rest
}

fn step(text: &str) -> &str {
    &text[text.chars().next().map_or(0, char::len_utf8)..]
}

fn skip_comment(mut rest: &str) -> &str {
    if rest.starts_with("//") {
        return rest.split_once('\n').map_or("", |(_, tail)| tail);
    }
    rest = &rest[2..];
    let mut depth = 1;
    while depth > 0 && !rest.is_empty() {
        if let Some(tail) = rest.strip_prefix("*/") {
            depth -= 1;
            rest = tail;
        } else if let Some(tail) = rest.strip_prefix("/*") {
            depth += 1;
            rest = tail;
        } else {
            rest = step(rest);
        }
    }
    rest
}

fn skip_interpolation(mut rest: &str, depth: u8) -> &str {
    let mut braces = 1;
    while !rest.is_empty() && braces > 0 {
        if rest.starts_with("//") || rest.starts_with("/*") {
            rest = skip_comment(rest);
        } else if rest.starts_with(['\'', '"']) {
            rest = skip_literal(rest, false, depth);
        } else if rest.starts_with("r'") || rest.starts_with("r\"") {
            rest = skip_literal(&rest[1..], true, depth);
        } else {
            if rest.starts_with('{') {
                braces += 1;
            }
            if rest.starts_with('}') {
                braces -= 1;
            }
            rest = step(rest);
        }
    }
    rest
}

/// Discard strings, comments and markup before looking for declarations. String defaults
/// may contain private application data, so show the type without the literal value.
fn clean(source: &str) -> String {
    let mut code = String::with_capacity(source.len());
    let mut rest = source;
    while !rest.is_empty() {
        if rest.starts_with("//") || rest.starts_with("/*") {
            code.push(if rest.starts_with("//") { '\n' } else { ' ' });
            rest = skip_comment(rest);
        } else if rest.starts_with(['\'', '"']) || rest.starts_with("r'") || rest.starts_with("r\"")
        {
            let raw = rest.starts_with('r');
            rest = skip_literal(rest.trim_start_matches('r'), raw, 0);
            code.push_str("<string>");
        } else if let Some(ch) = rest.chars().next() {
            code.push(
                if ch.is_ascii_graphic() && !matches!(ch, '\x60' | '#' | '|') || ch == '\n' {
                    ch
                } else {
                    ' '
                },
            );
            rest = &rest[ch.len_utf8()..];
        }
    }
    code
}

fn balanced(text: &str, open: char, close: char) -> Option<&str> {
    let mut depth = 0_usize;
    for (offset, ch) in text.char_indices() {
        if ch == open {
            depth += 1;
        } else if ch == close {
            depth = depth.checked_sub(1)?;
            if depth == 0 {
                return text.get(1..offset);
            }
        }
    }
    None
}

fn signature(params: &str, fields: &BTreeMap<&str, &str>) -> String {
    let typed = FORWARD.replace_all(params, |caps: &regex::Captures<'_>| {
        fields
            .get(&caps[1])
            .map_or_else(|| caps[0].to_string(), |ty| format!("{ty} {}", &caps[1]))
    });
    typed
        .split_ascii_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .replace("required final ", "required ")
        .replace("final ", "")
        .replace("{ ", "{")
        .replace(", }", "}")
        .replace(", ]", "]")
        .replace(", )", ")")
        .trim_end_matches(',')
        .to_owned()
}

// A declaration starts after the preceding top-level semicolon or method body.
// Do not confuse a widget instantiated inside build() with a named constructor.
fn top_level(body: &str) -> impl Iterator<Item = &str> {
    let mut depth = 0_usize;
    let mut start = 0;
    body.char_indices().filter_map(move |(index, ch)| {
        match ch {
            '(' | '{' | '[' => depth += 1,
            ')' | '}' | ']' => depth = depth.saturating_sub(1),
            _ => {}
        }
        if depth != 0 || !matches!(ch, ';' | '}') {
            return None;
        }
        let mut item = body[start..=index].trim_start();
        start = index + 1;
        while item.starts_with('@') {
            item = item.split_once('\n')?.1.trim_start();
        }
        Some(item)
    })
}

fn constructors(name: &str, header: &str, body: &str, out: &mut String) {
    let fields = top_level(body)
        .filter(|item| item.ends_with(';'))
        .filter_map(|item| FIELD.captures(item))
        .filter_map(|c| Some((c.get(2)?.as_str(), c.get(1)?.as_str())))
        .collect();
    let header = header.trim_start();
    if header.starts_with('(')
        && let Some(params) = balanced(header, '(', ')')
    {
        let params = signature(params, &fields);
        let _ = writeln!(out, "{name}({params})");
    }
    for candidate in top_level(body) {
        let line = candidate.lines().next().unwrap_or_default();
        let constructor = line
            .strip_prefix("const ")
            .or_else(|| line.strip_prefix("factory "))
            .unwrap_or(line);
        let Some(suffix) = constructor
            .strip_prefix(name)
            .or_else(|| constructor.strip_prefix("new "))
        else {
            continue;
        };
        let Some((part, _)) = suffix.split_once('(') else {
            continue;
        };
        if !part.is_empty()
            && (!part.starts_with('.') && !constructor.starts_with("new ")
                || !part
                    .trim_start_matches('.')
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '_')
                || part.trim_start_matches('.').starts_with('_'))
        {
            continue;
        }
        let Some(open) = line.find('(') else { continue };
        if let Some(params) = balanced(&candidate[open..], '(', ')') {
            let dot = if part.is_empty() || part.starts_with('.') {
                ""
            } else {
                "."
            };
            let params = signature(params, &fields);
            let _ = writeln!(out, "{name}{dot}{part}({params})");
        }
    }
}

static META: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"@\w+(?:\.\w+)*").expect("invariant: Dart enum annotation"));

fn strip_annotations(body: &str) -> String {
    let mut out = String::with_capacity(body.len());
    let mut cursor = 0;
    while let Some(found) = META.find_at(body, cursor) {
        out.push_str(&body[cursor..found.start()]);
        let after = &body[found.end()..];
        if after.starts_with('(')
            && let Some(inner) = balanced(after, '(', ')')
        {
            cursor = found.end() + inner.len() + 2;
        } else {
            cursor = found.end();
        }
    }
    out.push_str(&body[cursor..]);
    out
}

fn variants(body: &str) -> String {
    let mut depth = 0_u32;
    let mut values = Vec::new();
    let mut value = String::new();
    let stripped = strip_annotations(body);
    for ch in stripped.chars().chain([';']) {
        match ch {
            '(' | '{' | '[' => depth += 1,
            ')' | '}' | ']' => depth = depth.saturating_sub(1),
            ',' | ';' if depth == 0 => {
                if !value.is_empty() && !value.starts_with('_') {
                    values.push(std::mem::take(&mut value));
                }
                value.clear();
                if ch == ';' {
                    break;
                }
            }
            c if depth == 0 && (c.is_ascii_alphanumeric() || c == '_') => value.push(c),
            _ => {}
        }
    }
    values.join(", ")
}

fn class_tail(header: &str) -> Option<&str> {
    if header.starts_with('(') {
        let params = balanced(header, '(', ')')?;
        return header.get(params.len() + 2..);
    }
    Some(header)
}

pub(super) fn declarations(source: &str) -> String {
    let code = clean(source);
    let mut out = String::new();
    for item in top_level(&code) {
        if item.starts_with("Future<")
            || item.starts_with("void ")
            || item.starts_with("Just")
            || item.starts_with("List<")
        {
            write_callable(item, "", &mut out);
        }
    }
    let mut next = 0;
    for caps in DECL.captures_iter(&code) {
        let Some(found) = caps.get(0) else { continue };
        if found.start() < next {
            continue;
        }
        let name = &caps[2];
        let tail = code[found.end()..].trim_start();
        let Some(body_start) = class_tail(tail) else {
            continue;
        };
        let Some(idx) = body_start.find(['{', ';']) else {
            continue;
        };
        let body = if body_start[idx..].starts_with(';') {
            next = code.len() - body_start.len() + idx + 1;
            ""
        } else {
            let Some(body) = balanced(&body_start[idx..], '{', '}') else {
                continue;
            };
            next = code.len() - body_start.len() + idx + body.len() + 2;
            body
        };
        if &caps[1] == "enum" {
            let _ = writeln!(out, "enum {name} {{ {} }}", variants(body));
        } else {
            let keyword = &caps[1];
            let _ = writeln!(
                out,
                "{keyword} {name}{}",
                caps.get(3).map_or("", |m| m.as_str())
            );
            constructors(name, tail, body, &mut out);
            for item in top_level(body) {
                if item.starts_with("static ") || name.ends_with("Controller") {
                    write_callable(item, name, &mut out);
                }
            }
        }
    }
    out
}

fn write_callable(item: &str, owner: &str, out: &mut String) {
    let Some((head, _)) = item.split_once('(') else {
        return;
    };
    if head.contains(['=', ';', '{']) {
        return;
    }
    let Some((returns, method)) = head.rsplit_once(' ') else {
        return;
    };
    if !method.starts_with(char::is_lowercase)
        || method.contains(['.', ':', '{'])
        || matches!(returns, "const" | "new" | "factory")
    {
        return;
    }
    if let Some(params) = balanced(&item[head.len()..], '(', ')') {
        let dot = if owner.is_empty() { "" } else { "." };
        let params = signature(params, &BTreeMap::new());
        let _ = writeln!(
            out,
            "{} {owner}{dot}{method}({params})",
            returns.trim_start_matches("static ")
        );
    }
}

pub(super) fn members(source: &str, class: &str) -> String {
    let code = clean(source);
    let mut out = String::new();
    let Some(header) = DECL.captures_iter(&code).find(|caps| &caps[2] == class) else {
        return out;
    };
    let Some(matched) = header.get(0) else {
        return out;
    };
    let tail = code[matched.end()..].trim_start();
    let declaration = class_tail(tail).unwrap_or_default();
    let Some(open) = declaration.find('{') else {
        return out;
    };
    let Some(body) = balanced(&declaration[open..], '{', '}') else {
        return out;
    };
    for (offset, _) in body.match_indices("\n  ") {
        let candidate = &body[offset + 3..];
        let line = candidate.lines().next().unwrap_or_default();
        if !line.starts_with(char::is_alphabetic) || line.starts_with("const ") {
            continue;
        }
        let prefix = line.split(['=', ';', '{']).next().unwrap_or_default();
        if let Some((head, _)) = prefix.split_once('(') {
            if head.contains(" _") {
                continue;
            }
            if let Some(params) = balanced(&candidate[head.len()..], '(', ')') {
                let prefix = if head.starts_with("static ") {
                    format!("{class}.")
                } else {
                    String::new()
                };
                let method = head.split_ascii_whitespace().last().unwrap_or_default();
                let _ = writeln!(
                    out,
                    "{prefix}{method}({})",
                    signature(params, &BTreeMap::new())
                );
            }
        } else if prefix.contains(" get ") {
            let _ = writeln!(out, "{}", prefix.trim());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decl_handles_class_enum_and_mixin() {
        let source = r"
class Plain {}
enum Kind { alpha, beta }
mixin Pressable on Widget {
  static void reset() {}
}
base mixin Trackable {}
mixin class Combo {}
abstract mixin class AbstractCombo<T> {}
";
        let out = declarations(source);
        assert!(out.contains("class Plain\n"), "got: {out}");
        assert!(out.contains("enum Kind { alpha, beta }\n"), "got: {out}");
        assert!(out.contains("mixin Pressable\n"), "got: {out}");
        assert!(out.contains("Pressable.reset()\n"), "got: {out}");
        assert!(out.contains("mixin Trackable\n"), "got: {out}");
        assert!(out.contains("class Combo\n"), "got: {out}");
        assert!(out.contains("class AbstractCombo<T>\n"), "got: {out}");
        assert_eq!(members(source, "Pressable"), "Pressable.reset()\n");
    }

    #[test]
    fn field_and_forward_regexes_type_initializing_formals() {
        let source = r"
class Sample {
  final String label;
  final int count;
  const Sample({required this.label, this.count = 0});
}
";
        let out = declarations(source);
        assert!(
            out.contains("Sample({required String label, int count = 0})\n"),
            "got: {out}"
        );
    }

    #[test]
    fn meta_strips_nested_parentheses_in_enum_annotations() {
        let raw =
            r"@pkg.Meta(inner(1, deeper(2)), second(3)) beta, @Custom(nested(@Inner(x()))) gamma,";
        assert_eq!(strip_annotations(raw), " beta,  gamma,");
        let source = r"
enum Token {
  @deprecated
  alpha,
  @pkg.Meta(inner(1, deeper(2)), second(3))
  beta,
  @Custom(nested(@Inner(x())))
  gamma,
}
";
        let out = declarations(source);
        assert_eq!(out, "enum Token { alpha, beta, gamma }\n");
    }
}
