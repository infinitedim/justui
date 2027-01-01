//! Central CLI output sinks and stream-specific presentation.

#![allow(
    clippy::print_stderr,
    reason = "logger module is the central stderr output sink"
)]

use colored::Colorize;
use std::borrow::Cow;
use std::io::{IsTerminal, Write};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};

static QUIET: AtomicBool = AtomicBool::new(false);
static VERBOSITY: AtomicU8 = AtomicU8::new(0);
static STDOUT_COLOR: AtomicBool = AtomicBool::new(false);
static STDOUT_ERROR: Mutex<Option<std::io::Error>> = Mutex::new(None);

/// Determines whether terminal colors should be enabled based on
/// flags, environment variables (`NO_COLOR`, `CLICOLOR_FORCE`), and stream TTY status.
pub fn should_color(stream_is_terminal: bool, no_color_flag: bool) -> bool {
    color_decision(
        stream_is_terminal,
        no_color_flag,
        std::env::var("NO_COLOR").ok().as_deref(),
        std::env::var("CLICOLOR_FORCE").ok().as_deref(),
    )
}

fn color_decision(
    stream_is_terminal: bool,
    no_color_flag: bool,
    no_color: Option<&str>,
    force: Option<&str>,
) -> bool {
    if no_color_flag {
        return false;
    }
    if let Some(val) = no_color
        && !val.is_empty()
    {
        return false;
    }
    if let Some(val) = force
        && val != "0"
    {
        return true;
    }
    stream_is_terminal
}

pub fn init(quiet: bool, verbose: u8, no_color: bool) {
    QUIET.store(quiet, Ordering::Relaxed);
    VERBOSITY.store(verbose, Ordering::Relaxed);
    STDOUT_COLOR.store(
        should_color(std::io::stdout().is_terminal(), no_color),
        Ordering::Relaxed,
    );
    let color_enabled = should_color(std::io::stderr().is_terminal(), no_color);
    colored::control::set_override(color_enabled);
}

pub(crate) fn stdout_has_color() -> bool {
    STDOUT_COLOR.load(Ordering::Relaxed)
}

pub(crate) fn paint_stdout(text: &str, color: u8) -> Cow<'_, str> {
    if stdout_has_color() {
        Cow::Owned(format!("\x1B[{color}m{text}\x1B[0m"))
    } else {
        Cow::Borrowed(text)
    }
}

/// Escapes control characters in untrusted text before terminal formatting.
pub(crate) fn terminal_text(text: &str) -> Cow<'_, str> {
    fn is_control(c: char) -> bool {
        c.is_control()
            || matches!(c, '\u{061c}' | '\u{200e}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
    }

    if !text.chars().any(is_control) {
        return Cow::Borrowed(text);
    }
    let mut escaped = String::with_capacity(text.len());
    for c in text.chars() {
        if is_control(c) {
            escaped.extend(c.escape_default());
        } else {
            escaped.push(c);
        }
    }
    Cow::Owned(escaped)
}

pub fn is_quiet() -> bool {
    QUIET.load(Ordering::Relaxed)
}

pub fn verbosity() -> u8 {
    VERBOSITY.load(Ordering::Relaxed)
}

pub fn success(msg: &str) {
    if is_quiet() {
        return;
    }
    eprintln!("{}", format!("✓ {msg}").green());
}

pub fn error(msg: &str) {
    eprintln!("{}", format!("✗ Error: {msg}").red());
}

pub fn warning(msg: &str) {
    if is_quiet() {
        return;
    }
    eprintln!("{}", format!("⚠ Warning: {msg}").yellow());
}

pub fn info(msg: &str) {
    if is_quiet() {
        return;
    }
    eprintln!("{}", format!("ℹ {msg}").cyan());
}

pub fn hint(msg: &str) {
    if is_quiet() {
        return;
    }
    eprintln!("{}", format!("hint: {msg}").cyan());
}

pub fn debug(msg: &str) {
    if is_quiet() || verbosity() < 1 {
        return;
    }
    eprintln!("{}", format!("[debug] {msg}").blue());
}

pub fn trace(msg: &str) {
    if is_quiet() || verbosity() < 2 {
        return;
    }
    eprintln!("{}", format!("[trace] {msg}").magenta());
}

fn write_stdout(out: &mut impl Write, msg: &str) -> std::io::Result<()> {
    writeln!(out, "{msg}")?;
    out.flush()
}

pub fn stdout(msg: &str) {
    let mut error = STDOUT_ERROR
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    if error.is_some() {
        return;
    }
    let mut out = std::io::stdout().lock();
    if let Err(e) = write_stdout(&mut out, msg) {
        *error = Some(e);
    }
}

/// Returns and clears the first output failure so the entry point can report it.
pub fn take_stdout_error() -> Option<std::io::Error> {
    STDOUT_ERROR
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
        .take()
}

fn display_width(text: &str) -> usize {
    text.chars().count()
}

fn format_panel(msg: &str) -> [String; 3] {
    let safe_msg = terminal_text(msg);
    let inner_width = display_width(&safe_msg) + 4;
    [
        format!("┌{}┐", "─".repeat(inner_width)),
        format!("│  {safe_msg}  │"),
        format!("└{}┘", "─".repeat(inner_width)),
    ]
}

pub fn panel(msg: &str) {
    if is_quiet() {
        return;
    }
    for line in format_panel(msg) {
        eprintln!("{}", line.cyan());
    }
}

fn format_summary(title: &str, items: &[SummaryItem]) -> Vec<String> {
    let safe_title = terminal_text(title);
    let title_line = format!("  ✔  {safe_title}");
    let item_lines: Vec<String> = items
        .iter()
        .map(|item| {
            let safe_label = terminal_text(&item.label);
            let safe_value = terminal_text(&item.value);
            let label_pad = 12_usize.saturating_sub(display_width(&safe_label));
            format!("  →  {safe_label}{} {safe_value}", " ".repeat(label_pad))
        })
        .collect();
    let inner_width = item_lines
        .iter()
        .map(|line| display_width(line))
        .max()
        .unwrap_or(0)
        .max(display_width(&title_line))
        .max(40);

    let pad = |s: &str| {
        let len = display_width(s);
        let padding = inner_width.saturating_sub(len);
        format!("│ {}{} │", s, " ".repeat(padding))
    };

    let mut lines = Vec::new();
    lines.push(format!("╭{}╮", "─".repeat(inner_width + 2)));
    lines.push(pad(&title_line));
    if !item_lines.is_empty() {
        lines.push(pad(""));
        for line in &item_lines {
            lines.push(pad(line));
        }
    }
    lines.push(format!("╰{}╯", "─".repeat(inner_width + 2)));
    lines
}

pub fn summary(title: &str, items: &[SummaryItem]) {
    if is_quiet() {
        return;
    }
    for line in format_summary(title, items) {
        eprintln!("{}", line.green());
    }
}

pub struct SummaryItem {
    pub label: String,
    pub value: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn output_failure_is_returned_to_the_caller() {
        struct BrokenWriter;
        impl Write for BrokenWriter {
            fn write(&mut self, _: &[u8]) -> std::io::Result<usize> {
                Err(std::io::Error::new(
                    std::io::ErrorKind::BrokenPipe,
                    "closed",
                ))
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        assert_eq!(
            write_stdout(&mut BrokenWriter, "hello").unwrap_err().kind(),
            std::io::ErrorKind::BrokenPipe
        );
    }

    #[test]
    fn test_logger_panel_and_summary() {
        panel("Test Panel Header");
        summary(
            "Test Summary Header",
            &[SummaryItem {
                label: "Item A".to_string(),
                value: "Value A".to_string(),
            }],
        );
    }

    #[test]
    fn test_logger_init_quiet_and_no_color() {
        init(true, 0, true);
        assert!(is_quiet());
        assert_eq!(verbosity(), 0);
        // Should not panic or print errors
        info("quiet info message");
        warning("quiet warning message");
        success("quiet success message");
        panel("quiet panel message");
        debug("quiet debug message");
        trace("quiet trace message");

        init(false, 2, false);
        assert!(!is_quiet());
        assert_eq!(verbosity(), 2);
        debug("active debug message");
        trace("active trace message");

        // Color decisions
        assert!(!color_decision(true, true, None, None));
        assert!(color_decision(true, false, None, None));
        assert!(!color_decision(false, false, None, None));
        assert!(!color_decision(true, false, Some("1"), Some("1")));
        assert!(color_decision(false, false, None, Some("1")));
        assert!(!color_decision(false, false, None, Some("0")));
    }

    #[test]
    fn panel_and_summary_sanitize_controls_and_align_borders() {
        let panel_lines = format_panel("ok\x1b[31m!\n\u{202e}");
        for line in &panel_lines {
            assert!(!line.contains('\x1b'));
            assert!(!line.contains('\n'));
            assert!(!line.contains('\u{202e}'));
        }
        let expected_panel_width = panel_lines[0].chars().count();
        assert!(
            panel_lines
                .iter()
                .all(|line| line.chars().count() == expected_panel_width)
        );

        let summary_lines = format_summary(
            "Done\x1b[32m\n",
            &[
                SummaryItem {
                    label: "a".to_string(),
                    value: "v".repeat(30),
                },
                SummaryItem {
                    label: "key\r\n".to_string(),
                    value: "val\x1b[0m\u{2066}".to_string(),
                },
            ],
        );
        for line in &summary_lines {
            assert!(!line.contains('\x1b'));
            assert!(!line.contains('\r'));
            assert!(!line.contains('\n'));
            assert!(!line.contains('\u{2066}'));
        }
        let expected_summary_width = summary_lines[0].chars().count();
        assert!(
            summary_lines
                .iter()
                .all(|line| line.chars().count() == expected_summary_width),
            "misaligned summary lines: {summary_lines:#?}"
        );
    }
}
