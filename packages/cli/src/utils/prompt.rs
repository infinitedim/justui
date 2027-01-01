use inquire::{MultiSelect, Select};
use std::io::{self, IsTerminal};

#[cfg(test)]
thread_local! {
    static TEST_FORCE_INTERACTIVE: std::cell::Cell<Option<bool>> = const { std::cell::Cell::new(None) };
    static TEST_ALLOW_NON_INTERACTIVE: std::cell::Cell<bool> = const { std::cell::Cell::new(true) };
}

#[cfg(test)]
pub fn set_force_interactive_for_test(val: Option<bool>) {
    TEST_FORCE_INTERACTIVE.with(|c| c.set(val));
}

#[cfg(test)]
pub fn set_allow_non_interactive_for_test(val: bool) {
    TEST_ALLOW_NON_INTERACTIVE.with(|c| c.set(val));
}

fn require_interactive() -> anyhow::Result<()> {
    #[cfg(test)]
    if TEST_ALLOW_NON_INTERACTIVE.with(std::cell::Cell::get) {
        return Ok(());
    }
    crate::utils::logger::hint("use -y to run non-interactively");
    Err(crate::errors::CliError::Usage(
        "interactive prompt required but stdin is not a terminal".into(),
    )
    .into())
}

fn prompt_error(error: inquire::error::InquireError) -> anyhow::Error {
    match error {
        inquire::error::InquireError::OperationCanceled
        | inquire::error::InquireError::OperationInterrupted => {
            crate::errors::CliError::Cancelled.into()
        }
        other => anyhow::anyhow!(other),
    }
}

fn parse_force_interactive(value: &str) -> bool {
    matches!(
        value.trim().to_ascii_lowercase().as_str(),
        "1" | "true" | "yes" | "on"
    )
}

pub fn is_interactive() -> bool {
    #[cfg(test)]
    if let Some(val) = TEST_FORCE_INTERACTIVE.with(std::cell::Cell::get) {
        return val;
    }
    if std::env::var("JUSTUI_FORCE_INTERACTIVE").is_ok_and(|val| parse_force_interactive(&val)) {
        return true;
    }
    if cfg!(test) {
        return false;
    }
    io::stdin().is_terminal() && io::stderr().is_terminal()
}

/// Reads a confirmation from the provided streams.
///
/// # Errors
/// Returns an error on I/O failure or end of input.
pub fn confirm_with_input<R: io::BufRead, W: io::Write>(
    reader: &mut R,
    writer: &mut W,
    message: &str,
    default: bool,
) -> anyhow::Result<bool> {
    let suffix = if default { "[Y/n]" } else { "[y/N]" };
    write!(writer, "{message} {suffix}: ")?;
    writer.flush()?;
    let mut input = String::new();
    if reader.read_line(&mut input)? == 0 {
        return Err(crate::errors::CliError::Cancelled.into());
    }
    let trimmed = input.trim().to_lowercase();
    if trimmed.is_empty() {
        return Ok(default);
    }
    Ok(trimmed == "y" || trimmed == "yes")
}

/// Prompts for confirmation.
///
/// # Errors
/// Returns an error on cancellation, missing terminal, or I/O failure.
pub fn confirm(message: &str, default: bool) -> anyhow::Result<bool> {
    if !is_interactive() {
        require_interactive()?;
        return Ok(default);
    }
    let mut stdin = io::stdin().lock();
    let mut stderr = io::stderr();
    confirm_with_input(&mut stdin, &mut stderr, message, default)
}

/// Prompts for one option.
///
/// # Errors
/// Returns an error on cancellation, missing terminal, or prompt failure.
pub fn select_one(message: &str, options: &[&str], default_index: usize) -> anyhow::Result<usize> {
    if !is_interactive() {
        require_interactive()?;
        return Ok(default_index);
    }
    let result = Select::new(message, options.to_vec())
        .with_starting_cursor(default_index)
        .prompt();

    let selected = result.map_err(prompt_error)?;
    options
        .iter()
        .position(|&o| o == selected)
        .ok_or_else(|| anyhow::anyhow!("selected option is unavailable"))
}

/// Prompts for multiple options.
///
/// # Errors
/// Returns an error on cancellation, missing terminal, or prompt failure.
pub fn select_multiple(message: &str, options: &[&str]) -> anyhow::Result<Vec<usize>> {
    if !is_interactive() {
        require_interactive()?;
        return Ok((0..options.len()).collect());
    }
    let result = MultiSelect::new(message, options.to_vec()).prompt();

    let selected = result.map_err(prompt_error)?;
    Ok(selected
        .iter()
        .filter_map(|s| options.iter().position(|o| o == s))
        .collect())
}

/// Reads a text response from the provided streams.
///
/// # Errors
/// Returns an error on I/O failure or end of input.
pub fn ask_with_input<R: io::BufRead, W: io::Write>(
    reader: &mut R,
    writer: &mut W,
    message: &str,
    default_value: &str,
) -> anyhow::Result<String> {
    write!(writer, "{message} [{default_value}]: ")?;
    writer.flush()?;
    let mut input = String::new();
    if reader.read_line(&mut input)? == 0 {
        return Err(crate::errors::CliError::Cancelled.into());
    }
    let trimmed = input.trim().to_string();
    if trimmed.is_empty() {
        Ok(default_value.to_string())
    } else {
        Ok(trimmed)
    }
}

/// Prompts for a text response.
///
/// # Errors
/// Returns an error on cancellation, missing terminal, or I/O failure.
pub fn ask(message: &str, default_value: &str) -> anyhow::Result<String> {
    if !is_interactive() {
        require_interactive()?;
        return Ok(default_value.to_string());
    }
    let mut stdin = io::stdin().lock();
    let mut stderr = io::stderr();
    ask_with_input(&mut stdin, &mut stderr, message, default_value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn eof_does_not_accept_confirmation_default() {
        let mut input = std::io::Cursor::new(b"");
        let mut output = Vec::new();
        assert!(confirm_with_input(&mut input, &mut output, "Continue?", true).is_err());
    }

    #[test]
    fn prompt_cancellation_and_io_errors_are_preserved() {
        struct FailingWriter<'a>(&'a mut std::io::Error);
        impl std::io::Write for FailingWriter<'_> {
            fn write(&mut self, _: &[u8]) -> std::io::Result<usize> {
                Err(std::io::Error::new(self.0.kind(), "test failure"))
            }
            fn flush(&mut self) -> std::io::Result<()> {
                Ok(())
            }
        }
        let cancelled = prompt_error(inquire::error::InquireError::OperationCanceled);
        assert_eq!(crate::errors::exit_code_for_error(&cancelled), 130);
        let interrupted = prompt_error(inquire::error::InquireError::OperationInterrupted);
        assert_eq!(crate::errors::exit_code_for_error(&interrupted), 130);
        let mut reader = std::io::Cursor::new(b"yes\n");
        let mut writer = std::io::Error::other("test failure");
        assert!(
            confirm_with_input(
                &mut reader,
                &mut FailingWriter(&mut writer),
                "Confirm?",
                true
            )
            .is_err()
        );
    }

    #[test]
    fn test_non_interactive_prompt_fallbacks() {
        assert!(confirm("Proceed?", true).unwrap());
        assert!(!confirm("Proceed?", false).unwrap());

        let options = ["option_a", "option_b", "option_c"];
        assert_eq!(select_one("Select option:", &options, 1).unwrap(), 1);
        assert_eq!(
            select_multiple("Select options:", &options).unwrap(),
            vec![0, 1, 2]
        );

        assert_eq!(ask("Enter name:", "default_name").unwrap(), "default_name");
    }

    #[test]
    fn test_confirm_and_ask_with_input_streams() {
        let mut out = Vec::new();

        // 1. Confirm 'y' input
        let mut input = std::io::Cursor::new(b"y\n");
        assert!(confirm_with_input(&mut input, &mut out, "Continue?", false).unwrap());

        // 2. Confirm empty input fallback
        let mut input_empty = std::io::Cursor::new(b"\n");
        assert!(confirm_with_input(&mut input_empty, &mut out, "Continue?", true).unwrap());

        // 3. Confirm 'n' input
        let mut input_n = std::io::Cursor::new(b"n\n");
        assert!(!confirm_with_input(&mut input_n, &mut out, "Continue?", true).unwrap());

        // 4. Ask custom input
        let mut input_ask = std::io::Cursor::new(b"my_custom_value\n");
        assert_eq!(
            ask_with_input(&mut input_ask, &mut out, "Enter value:", "default").unwrap(),
            "my_custom_value"
        );

        // 5. Ask empty input fallback
        let mut input_ask_empty = std::io::Cursor::new(b"\n");
        assert_eq!(
            ask_with_input(&mut input_ask_empty, &mut out, "Enter value:", "default").unwrap(),
            "default"
        );
    }

    #[test]
    fn test_force_interactive_branch() {
        let _lock = crate::utils::lock_test_mutex();
        set_force_interactive_for_test(Some(true));
        assert!(is_interactive());
        set_force_interactive_for_test(None);
    }

    #[test]
    fn parse_force_interactive_respects_boolean_values() {
        for truthy in ["1", "true", "TRUE", "True", "yes", "YES", "on", "ON", " 1 "] {
            assert!(
                parse_force_interactive(truthy),
                "expected {truthy:?} to force interactive"
            );
        }
        for falsy in [
            "", "   ", "0", "false", "FALSE", "False", "no", "NO", "off", "OFF", " 0 ", "maybe",
        ] {
            assert!(
                !parse_force_interactive(falsy),
                "expected {falsy:?} not to force interactive"
            );
        }
    }
}
