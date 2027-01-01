//! Formats local and registry source differences for the terminal.

use similar::{ChangeTag, DiffOp, TextDiff};
use std::cmp::max;

use crate::utils::logger;

pub enum DiffKind {
    Unchanged,
    Added,
    Removed,
}

pub struct DiffLine {
    pub kind: DiffKind,
    pub text: String,

    pub local_line_num: usize,

    pub remote_line_num: usize,
}

pub fn calculate_diff(local: &str, remote: &str) -> Vec<DiffLine> {
    let local_norm = local.replace("\r\n", "\n");
    let remote_norm = remote.replace("\r\n", "\n");

    let diff = TextDiff::from_lines(&local_norm, &remote_norm);
    let mut result = Vec::new();

    for change in diff.iter_all_changes() {
        let (kind, local_num, remote_num) = match change.tag() {
            ChangeTag::Equal => (
                DiffKind::Unchanged,
                change.old_index().map_or(0, |i| i + 1),
                change.new_index().map_or(0, |i| i + 1),
            ),
            ChangeTag::Delete => (
                DiffKind::Removed,
                change.old_index().map_or(0, |i| i + 1),
                0,
            ),
            ChangeTag::Insert => (DiffKind::Added, 0, change.new_index().map_or(0, |i| i + 1)),
        };
        result.push(DiffLine {
            kind,
            text: change.value().trim_end_matches('\n').to_string(),
            local_line_num: local_num,
            remote_line_num: remote_num,
        });
    }
    result
}

pub fn print_unified_diff(file_name: &str, local: &str, remote: &str, context_count: usize) {
    let local_norm = local.replace("\r\n", "\n");
    let remote_norm = remote.replace("\r\n", "\n");

    let diff = TextDiff::from_lines(&local_norm, &remote_norm);

    let file_name = logger::terminal_text(file_name);
    let has_changes = diff.iter_all_changes().any(|c| c.tag() != ChangeTag::Equal);
    if !has_changes {
        logger::success(&format!("  {file_name}: No changes detected."));
        return;
    }

    let highlight = logger::stdout_has_color().then(|| {
        (
            highlight_source(&local_norm),
            highlight_source(&remote_norm),
        )
    });
    let fn_chars = file_name.chars().count();
    let border_length = max(40, fn_chars + 8);
    let dash_count = border_length.saturating_sub(fn_chars + 4);
    let header_dashes = "\u{2500}".repeat(dash_count);
    logger::stdout(&format!("\u{250c}\u{2500} {file_name} {header_dashes}"));

    for group in diff.grouped_ops(context_count) {
        print_hunk_header(&group);
        for change in group.iter().flat_map(|op| diff.iter_changes(op)) {
            let text = logger::terminal_text(change.value().trim_end_matches('\n'));
            let (prefix, color, colored_text) = match change.tag() {
                ChangeTag::Insert => (
                    "+",
                    32,
                    highlight
                        .as_ref()
                        .and_then(|(_, remote)| change.new_index().and_then(|idx| remote.get(idx))),
                ),
                ChangeTag::Delete => (
                    "-",
                    31,
                    highlight
                        .as_ref()
                        .and_then(|(local, _)| change.old_index().and_then(|idx| local.get(idx))),
                ),
                ChangeTag::Equal => (
                    " ",
                    0,
                    highlight
                        .as_ref()
                        .and_then(|(_, remote)| change.new_index().and_then(|idx| remote.get(idx))),
                ),
            };
            let line = format!(
                "\u{2502} {prefix}  {}",
                colored_text.map_or(text.as_ref(), String::as_str)
            );
            if color == 0 {
                logger::stdout(&line);
            } else {
                logger::stdout(&logger::paint_stdout(&line, color));
            }
        }
    }

    let footer = format!("\u{2514}{}", "\u{2500}".repeat(border_length));
    logger::stdout(&footer);
}

fn highlight_source(code: &str) -> Vec<String> {
    // Escape content before adding ANSI syntax markup and preserve line offsets.
    let safe_code: String = code
        .split_inclusive('\n')
        .map(|line| {
            line.strip_suffix('\n').map_or_else(
                || logger::terminal_text(line).into_owned(),
                |text| format!("{}\n", logger::terminal_text(text)),
            )
        })
        .collect();
    super::syntax_highlighter::highlight_code(&safe_code, "dart")
}

fn print_hunk_header(group: &[DiffOp]) {
    let local_start = group
        .iter()
        .find_map(|op| {
            let range = op.old_range();
            (!range.is_empty()).then_some(range.start + 1)
        })
        .unwrap_or(0);
    let remote_start = group
        .iter()
        .find_map(|op| {
            let range = op.new_range();
            (!range.is_empty()).then_some(range.start + 1)
        })
        .unwrap_or(0);
    let local_count: usize = group.iter().map(|op| op.old_range().len()).sum();
    let remote_count: usize = group.iter().map(|op| op.new_range().len()).sum();
    let header =
        format!("\u{2502} @@ -{local_start},{local_count} +{remote_start},{remote_count} @@");
    logger::stdout(&logger::paint_stdout(&header, 36));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_print_unified_diff() {
        let local = "class JustButton {}\n";
        let remote = "class JustButton {}\n";
        // Should handle equal files without panic
        print_unified_diff("just_button.dart", local, remote, 2);

        let local_diff = "void main() {\n  print('hello');\n}\n";
        let remote_diff = "void main() {\n  print('world');\n  // new comment\n}\n";
        print_unified_diff("test.dart", local_diff, remote_diff, 2);
    }
}
