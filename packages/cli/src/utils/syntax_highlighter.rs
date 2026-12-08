//! Lightweight, zero-dependency ANSI syntax highlighter for Dart source code.
//!
//! # Invariants
//! - All slicing occurs on UTF-8 character boundaries; invalid or multibyte input never panics.
//! - Every emitted ANSI escape sequence is reset (`\x1B[0m`) before the end of each line so
//!   colors never leak across unified diff lines.
//! - Unknown file extensions fall back to returning unmodified plain lines.

const ANSI_RESET: &str = "\x1B[0m";
const ANSI_COMMENT: &str = "\x1B[90m";
const ANSI_STRING: &str = "\x1B[33m";
const ANSI_KEYWORD: &str = "\x1B[35m";
const ANSI_TYPE: &str = "\x1B[36m";
const ANSI_NUMBER: &str = "\x1B[36m";
const ANSI_ANNOTATION: &str = "\x1B[36m";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LexState {
    Normal,
    BlockComment { depth: usize },
    TripleString { quote: char, raw: bool },
}

/// Highlights `code` line by line for terminal output when `extension` is supported (`dart`).
///
/// Unknown extensions return the input lines unmodified.
#[must_use]
pub fn highlight_code(code: &str, extension: &str) -> Vec<String> {
    if !extension.eq_ignore_ascii_case("dart") {
        let mut lines: Vec<String> = code.lines().map(str::to_string).collect();
        if lines.is_empty() && !code.is_empty() {
            lines.push(String::new());
        }
        return lines;
    }

    let mut state = LexState::Normal;
    let mut highlighted_lines: Vec<String> = code
        .lines()
        .map(|line| highlight_dart_line(line, &mut state))
        .collect();

    if highlighted_lines.is_empty() && !code.is_empty() {
        highlighted_lines.push(String::new());
    }

    highlighted_lines
}

fn push_ansi(out: &mut String, color: &str, text: &str) {
    if !text.is_empty() {
        out.push_str(color);
        out.push_str(text);
        out.push_str(ANSI_RESET);
    }
}

const fn is_ident_start(c: char) -> bool {
    c.is_ascii_alphabetic() || c == '_' || c == '$'
}

const fn is_ident_continue(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_' || c == '$'
}

const DART_KEYWORDS: &str = "\
abstract as assert async await base break case catch class const continue covariant default \
deferred do else enum export extends extension external factory false final finally for get hide \
if implements import in interface is late library mixin new null on operator part required \
rethrow return sealed set show static super switch sync this throw true try typedef var void \
while with yield";

const DART_BUILTIN_TYPES: &str = "\
bool double dynamic int num Duration Function Future Iterable List Map Never Null Object Set \
Stream String";

fn is_dart_keyword(word: &str) -> bool {
    DART_KEYWORDS.split_ascii_whitespace().any(|kw| kw == word)
}

fn is_dart_builtin_type(word: &str) -> bool {
    DART_BUILTIN_TYPES
        .split_ascii_whitespace()
        .any(|ty| ty == word)
}

fn scan_ident_end(line: &str, start: usize) -> usize {
    let mut end = start;
    for (rel, ch) in line[start..].char_indices() {
        if is_ident_continue(ch) {
            end = start + rel + ch.len_utf8();
        } else {
            break;
        }
    }
    end
}

fn scan_digits_end(line: &str, start: usize) -> (usize, bool) {
    let mut end = start;
    let mut has_digit = false;
    for (rel, ch) in line[start..].char_indices() {
        if !ch.is_ascii_digit() && ch != '_' {
            break;
        }
        has_digit |= ch.is_ascii_digit();
        end = start + rel + 1;
    }
    (end, has_digit)
}

fn scan_exponent_end(line: &str, start: usize) -> usize {
    if !line[start..].starts_with(['e', 'E']) {
        return start;
    }
    let exp_start = start + 1 + usize::from(line[start + 1..].starts_with(['+', '-']));
    let (end, has_digit) = scan_digits_end(line, exp_start);
    if has_digit { end } else { start }
}

fn scan_number_end(line: &str, start: usize) -> usize {
    let rest = &line[start..];
    if rest.starts_with("0x") || rest.starts_with("0X") {
        let mut end = start + 2;
        for (rel, ch) in line[end..].char_indices() {
            if !ch.is_ascii_hexdigit() && ch != '_' {
                break;
            }
            end = start + 2 + rel + ch.len_utf8();
        }
        return end;
    }

    let (mut end, seen_dot) = if rest.starts_with('.') {
        (scan_digits_end(line, start + 1).0, true)
    } else {
        (scan_digits_end(line, start).0, false)
    };
    if !seen_dot
        && line[end..].starts_with('.')
        && line[end + 1..]
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_digit())
    {
        end = scan_digits_end(line, end + 1).0;
    }
    scan_exponent_end(line, end)
}

fn consume_block_comment(line: &str, start: usize, mut depth: usize) -> (usize, usize) {
    let mut i = start;
    while i < line.len() && depth > 0 {
        let rest = &line[i..];
        if rest.starts_with("/*") {
            depth += 1;
            i += 2;
        } else if rest.starts_with("*/") {
            depth -= 1;
            i += 2;
        } else if let Some(ch) = rest.chars().next() {
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    (i, depth)
}

fn consume_quoted_string(line: &str, start: usize, quote: char, raw: bool) -> usize {
    let mut i = start;
    let mut escaped = false;
    for (rel, ch) in line[start..].char_indices() {
        let next_idx = start + rel + ch.len_utf8();
        if escaped {
            escaped = false;
            i = next_idx;
            continue;
        }
        if !raw && ch == '\\' {
            escaped = true;
            i = next_idx;
            continue;
        }
        if ch == quote {
            return next_idx;
        }
        i = next_idx;
    }
    i
}

fn consume_triple_string(line: &str, start: usize, quote: char, raw: bool) -> (usize, bool) {
    let delim = if quote == '\'' { "'''" } else { "\"\"\"" };
    let mut i = start;
    while i < line.len() {
        let rest = &line[i..];
        if !raw && rest.starts_with('\\') {
            i += 1;
            if let Some(next_ch) = line[i..].chars().next() {
                i += next_ch.len_utf8();
            }
            continue;
        }
        if rest.starts_with(delim) {
            return (i + delim.len(), true);
        }
        if let Some(ch) = rest.chars().next() {
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    (line.len(), false)
}

fn try_highlight_string(
    line: &str,
    start: usize,
    out: &mut String,
    state: &mut LexState,
) -> Option<usize> {
    let rest = &line[start..];
    let (raw, prefix_len) = if rest.starts_with("r'") || rest.starts_with("r\"") {
        (true, 1)
    } else {
        (false, 0)
    };
    let q_rest = &line[start + prefix_len..];
    let quote = if q_rest.starts_with("'''") || q_rest.starts_with('\'') {
        '\''
    } else if q_rest.starts_with("\"\"\"") || q_rest.starts_with('"') {
        '"'
    } else {
        return None;
    };

    if q_rest.starts_with("'''") || q_rest.starts_with("\"\"\"") {
        let body_start = start + prefix_len + 3;
        let (end, closed) = consume_triple_string(line, body_start, quote, raw);
        push_ansi(out, ANSI_STRING, &line[start..end]);
        if !closed {
            *state = LexState::TripleString { quote, raw };
        }
        return Some(end);
    }

    let end = consume_quoted_string(line, start + prefix_len + 1, quote, raw);
    push_ansi(out, ANSI_STRING, &line[start..end]);
    Some(end)
}

fn highlight_dart_line(line: &str, state: &mut LexState) -> String {
    let mut out = String::with_capacity(line.len());
    let mut i = 0;

    while i < line.len() {
        match *state {
            LexState::BlockComment { depth } => {
                let (end, rem_depth) = consume_block_comment(line, i, depth);
                push_ansi(&mut out, ANSI_COMMENT, &line[i..end]);
                *state = if rem_depth == 0 {
                    LexState::Normal
                } else {
                    LexState::BlockComment { depth: rem_depth }
                };
                i = end;
            }
            LexState::TripleString { quote, raw } => {
                let (end, closed) = consume_triple_string(line, i, quote, raw);
                push_ansi(&mut out, ANSI_STRING, &line[i..end]);
                if closed {
                    *state = LexState::Normal;
                }
                i = end;
            }
            LexState::Normal => i = step_normal_token(line, i, &mut out, state),
        }
    }

    out
}

fn step_normal_token(line: &str, i: usize, out: &mut String, state: &mut LexState) -> usize {
    let rest = &line[i..];
    if rest.starts_with("//") {
        push_ansi(out, ANSI_COMMENT, rest);
        return line.len();
    }
    if rest.starts_with("/*") {
        let (end, rem_depth) = consume_block_comment(line, i + 2, 1);
        push_ansi(out, ANSI_COMMENT, &line[i..end]);
        if rem_depth > 0 {
            *state = LexState::BlockComment { depth: rem_depth };
        }
        return end;
    }
    if let Some(end) = try_highlight_string(line, i, out, state) {
        return end;
    }
    let Some(ch) = rest.chars().next() else {
        return line.len();
    };
    if ch == '@' {
        let end = scan_ident_end(line, i + 1);
        push_ansi(out, ANSI_ANNOTATION, &line[i..end]);
        return end;
    }
    let is_leading_dot_float = ch == '.'
        && !line[..i].ends_with('.')
        && rest.as_bytes().get(1).is_some_and(u8::is_ascii_digit);
    if ch.is_ascii_digit() || is_leading_dot_float {
        let end = scan_number_end(line, i);
        push_ansi(out, ANSI_NUMBER, &line[i..end]);
        return end;
    }
    if is_ident_start(ch) {
        let end = scan_ident_end(line, i);
        let word = &line[i..end];
        if is_dart_keyword(word) {
            push_ansi(out, ANSI_KEYWORD, word);
        } else if is_dart_builtin_type(word) || ch.is_ascii_uppercase() {
            push_ansi(out, ANSI_TYPE, word);
        } else {
            out.push_str(word);
        }
        return end;
    }
    out.push(ch);
    i + ch.len_utf8()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_highlight_code_unknown_extension_fallback() {
        let lines = highlight_code("plain text line", "unknown_ext_123");
        assert_eq!(lines.len(), 1);
        assert_eq!(lines[0], "plain text line");
        assert!(!lines[0].contains("\x1B["));
    }

    #[test]
    fn test_highlight_code_dart_tokens_and_ansi_reset() {
        let code = "@override\n// heading\nclass MyWidget extends StatelessWidget {\n  final String label = 'hi \\'there\\'';\n  final int count = 42;\n}";
        let lines = highlight_code(code, "dart");
        assert_eq!(lines.len(), 6);
        assert!(lines[0].contains("\x1B[36m@override\x1B[0m"));
        assert!(lines[1].contains("\x1B[90m// heading\x1B[0m"));
        assert!(lines[2].contains("\x1B[35mclass\x1B[0m"));
        assert!(lines[2].contains("\x1B[36mMyWidget\x1B[0m"));
        assert!(lines[3].contains("\x1B[33m'hi \\'there\\''\x1B[0m"));
        assert!(lines[4].contains("\x1B[36m42\x1B[0m"));
    }

    #[test]
    fn test_highlight_code_multiline_comments_and_strings() {
        let code = "/* outer\n/* inner */\nstill comment */\nfinal s = '''line1\nline2''';";
        let lines = highlight_code(code, "dart");
        assert_eq!(lines.len(), 5);
        assert!(lines[1].ends_with(ANSI_RESET));
        assert!(lines[2].starts_with(ANSI_COMMENT));
        assert!(lines[3].contains(ANSI_STRING));
        assert!(lines[4].starts_with(ANSI_STRING));
        assert!(lines[4].ends_with(';'));
    }

    #[test]
    fn test_highlight_code_multibyte_utf8_and_empty() {
        assert!(highlight_code("", "dart").is_empty());
        assert_eq!(highlight_code("\n", "dart"), vec![""]);

        let code = "// caf\u{00E9} \u{2500}\nfinal hex = 0xFF3B82F6; final pi = 3.14; final s = r\"raw\";\nfinal sci = 1e5 + 1.5e-5 + .5 + .25e+2;\n@";
        let lines = highlight_code(code, "dart");
        assert_eq!(lines.len(), 4);
        assert!(lines[0].contains("caf\u{00E9} \u{2500}"));
        assert!(lines[1].contains("\x1B[36m0xFF3B82F6\x1B[0m"));
        assert!(lines[1].contains("\x1B[36m3.14\x1B[0m"));
        assert!(lines[1].contains("\x1B[33mr\"raw\"\x1B[0m"));
        assert!(lines[2].contains("\x1B[36m1e5\x1B[0m"));
        assert!(lines[2].contains("\x1B[36m1.5e-5\x1B[0m"));
        assert!(lines[2].contains("\x1B[36m.5\x1B[0m"));
        assert!(lines[2].contains("\x1B[36m.25e+2\x1B[0m"));
        assert!(lines[3].contains('@'));
    }
}
