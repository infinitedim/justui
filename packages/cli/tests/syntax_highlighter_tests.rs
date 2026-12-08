use justui_cli::utils::syntax_highlighter::highlight_code;

fn strip_ansi(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut chars = input.chars().peekable();
    while let Some(ch) = chars.next() {
        if ch == '\x1b' && chars.peek() == Some(&'[') {
            chars.next();
            for seq_ch in chars.by_ref() {
                if seq_ch.is_ascii_alphabetic() {
                    break;
                }
            }
        } else {
            out.push(ch);
        }
    }
    out
}

fn has_balanced_ansi_reset(line: &str) -> bool {
    let mut active = false;
    let bytes = line.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == 0x1b && bytes.get(i + 1) == Some(&b'[') {
            if let Some(rel_end) = bytes[i + 2..].iter().position(|b| b.is_ascii_alphabetic()) {
                let end = i + 2 + rel_end;
                let seq = &line[i + 2..end];
                if bytes[end] == b'm' {
                    active = !(seq == "0" || seq.is_empty());
                }
                i = end + 1;
                continue;
            }
            return false;
        }
        i += 1;
    }
    !active
}

fn assert_roundtrip_and_reset(code: &str, ext: &str) -> Vec<String> {
    let highlighted = highlight_code(code, ext);
    let expected_lines: Vec<&str> = code.lines().collect();
    assert_eq!(
        highlighted.len(),
        expected_lines.len(),
        "line count mismatch for ext={ext:?}"
    );
    for (idx, (line, orig)) in highlighted.iter().zip(expected_lines.iter()).enumerate() {
        assert!(
            has_balanced_ansi_reset(line),
            "line {idx} has unclosed or malformed ANSI sequence: {line:?}"
        );
        assert_eq!(
            strip_ansi(line),
            *orig,
            "line {idx} text corrupted after stripping ANSI: {line:?}"
        );
    }
    highlighted
}

#[test]
fn plain_text_fallback_preserves_unknown_extensions() {
    let code = "void main() {\n  // keep plain\n\n  return;\n}";
    for ext in ["txt", "md", "yaml", "unknown", ""] {
        let lines = assert_roundtrip_and_reset(code, ext);
        assert_eq!(
            lines,
            vec!["void main() {", "  // keep plain", "", "  return;", "}"]
        );
    }
}

#[test]
fn empty_and_whitespace_inputs_do_not_panic() {
    assert!(highlight_code("", "dart").is_empty());
    assert_roundtrip_and_reset("\n", "dart");
    assert_roundtrip_and_reset("   \n\t\n", "dart");
}

#[test]
fn highlights_core_dart_token_categories() {
    let code = concat!(
        "/// Doc comment\n",
        "/* block comment */\n",
        "@override\n",
        "class MyWidget extends StatelessWidget {\n",
        "  final int count = 42;\n",
        "  final double ratio = 3.14;\n",
        "  final int hex = 0xFF;\n",
        "  final String msg = 'hello';\n",
        "  // trailing comment\n",
        "}"
    );
    let lines = assert_roundtrip_and_reset(code, "dart");
    for (idx, line) in lines.iter().enumerate().take(9) {
        assert!(
            line.contains("\x1b["),
            "expected Dart token highlighting on line {idx}: {line:?}"
        );
    }
}

#[test]
fn preserves_word_boundaries_for_identifiers() {
    let code = "final classroom = 1;\nfinal finalized = 2;\nfinal v123 = 3;\nfinal myWidget = 4;";
    let lines = assert_roundtrip_and_reset(code, "dart");
    assert!(
        lines[0].contains("classroom"),
        "split classroom: {:?}",
        lines[0]
    );
    assert!(
        lines[1].contains("finalized"),
        "split finalized: {:?}",
        lines[1]
    );
    assert!(lines[2].contains("v123"), "split v123: {:?}", lines[2]);
    assert!(
        lines[3].contains("myWidget"),
        "split myWidget: {:?}",
        lines[3]
    );
}

#[test]
fn handles_strings_with_escapes_urls_raw_and_triple_quotes() {
    let code = concat!(
        "final url = 'https://example.com/a//b';\n",
        "final esc1 = 'it\\'s fine';\n",
        "final esc2 = 'path\\\\';\n",
        "final esc3 = \"say \\\"hi\\\"\";\n",
        "final raw = r'raw\\';\n",
        "final multi = '''line one\n",
        "line two''';\n",
        "final num_sep = 1_000_000;"
    );
    let lines = assert_roundtrip_and_reset(code, "dart");
    assert!(
        lines[2].contains("'path\\\\'") || strip_ansi(&lines[2]) == "final esc2 = 'path\\\\';",
        "escaped backslash broke string: {:?}",
        lines[2]
    );
}

#[test]
fn handles_multiline_block_comments_and_unterminated_constructs() {
    let multiline_comment = "/* outer\nstill in comment\nend */ final x = 1;";
    let lines = assert_roundtrip_and_reset(multiline_comment, "dart");
    assert!(
        lines[1].contains("\x1b["),
        "expected line 2 of multiline block comment to be highlighted: {:?}",
        lines[1]
    );

    let unterminated = "final s = 'unterminated\n/* also unterminated\nline 3";
    assert_roundtrip_and_reset(unterminated, "dart");
}

#[test]
fn handles_multibyte_utf8_and_pathological_tokens() {
    let code = concat!(
        "// halo \u{1F680} caf\u{00E9} \u{65E5}\u{672C}\u{8A9E}\n",
        "final text = '\u{00FC}ber \u{2728} // not comment';\n",
        "final sym = @ / /// '''''' \"\"\"\"\"\" ''' \\\\ 0x 1..2;"
    );
    assert_roundtrip_and_reset(code, "dart");
}
