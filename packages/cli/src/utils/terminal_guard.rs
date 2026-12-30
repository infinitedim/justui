use crossterm::{
    execute,
    terminal::{EnterAlternateScreen, LeaveAlternateScreen, disable_raw_mode, enable_raw_mode},
};
use std::io::{self, stdout};
use std::panic;
use std::sync::Once;
use std::sync::atomic::{AtomicUsize, Ordering};

static PANIC_HOOK_ONCE: Once = Once::new();
static ACTIVE_GUARDS: AtomicUsize = AtomicUsize::new(0);

fn install_panic_hook_with(once: &Once, restore: fn()) {
    once.call_once(|| {
        let prev_hook = panic::take_hook();
        panic::set_hook(Box::new(move |info| {
            restore();
            prev_hook(info);
        }));
    });
}

fn restore_if_active(active: &AtomicUsize, restore: fn()) {
    if active.load(Ordering::Acquire) > 0 {
        restore();
    }
}

fn restore_terminal() {
    let _ = disable_raw_mode();
    let _ = execute!(stdout(), LeaveAlternateScreen);
}

fn restore_terminal_if_active() {
    restore_if_active(&ACTIVE_GUARDS, restore_terminal);
}

/// RAII Guard that enables terminal raw mode and alternate screen upon creation,
/// and guarantees clean restoration of normal terminal state upon drop (including panics).
pub struct TerminalGuard {
    active: bool,
    dummy: bool,
}

impl TerminalGuard {
    /// Creates a dummy (inactive) guard that performs no terminal manipulations. Useful for unit tests.
    pub fn dummy() -> Self {
        Self {
            active: false,
            dummy: true,
        }
    }

    /// Enables raw mode, enters alternate screen, and installs a panic hook for cleanup once.
    ///
    /// # Errors
    /// Returns an I/O error if enabling raw mode or entering the alternate screen fails.
    pub fn enter() -> io::Result<Self> {
        install_panic_hook_with(&PANIC_HOOK_ONCE, restore_terminal_if_active);

        enable_raw_mode()?;
        if let Err(err) = execute!(stdout(), EnterAlternateScreen) {
            let _ = disable_raw_mode();
            return Err(err);
        }
        ACTIVE_GUARDS.fetch_add(1, Ordering::AcqRel);

        Ok(Self {
            active: true,
            dummy: false,
        })
    }

    /// Temporarily exit alternate screen & raw mode (e.g. for executing bulk install output).
    ///
    /// # Errors
    /// Returns an I/O error if disabling raw mode or leaving the alternate screen fails.
    pub fn leave_temporarily(&mut self) -> io::Result<()> {
        if self.active {
            disable_raw_mode()?;
            execute!(stdout(), LeaveAlternateScreen)?;
            ACTIVE_GUARDS.fetch_sub(1, Ordering::AcqRel);
            self.active = false;
        }
        Ok(())
    }

    /// Re-enter alternate screen & raw mode.
    ///
    /// # Errors
    /// Returns an I/O error if enabling raw mode or entering the alternate screen fails.
    pub fn re_enter(&mut self) -> io::Result<()> {
        if !self.active && !self.dummy {
            install_panic_hook_with(&PANIC_HOOK_ONCE, restore_terminal_if_active);
            enable_raw_mode()?;
            if let Err(err) = execute!(stdout(), EnterAlternateScreen) {
                let _ = disable_raw_mode();
                return Err(err);
            }
            ACTIVE_GUARDS.fetch_add(1, Ordering::AcqRel);
            self.active = true;
        }
        Ok(())
    }
}

impl Drop for TerminalGuard {
    fn drop(&mut self) {
        if self.active {
            restore_terminal();
            ACTIVE_GUARDS.fetch_sub(1, Ordering::AcqRel);
            self.active = false;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_terminal_guard_struct() {
        let mut guard = TerminalGuard::dummy();
        assert!(!guard.active);
        assert!(guard.dummy);
        guard.re_enter().unwrap();
        assert!(!guard.active);
        guard.leave_temporarily().unwrap();
        assert!(!guard.active);
    }

    #[test]
    fn test_panic_hook_installed_once() {
        use std::cell::Cell;

        thread_local! {
            static RESTORE_CALLS: Cell<usize> = const { Cell::new(0) };
            static PREV_CALLS: Cell<usize> = const { Cell::new(0) };
        }

        fn count_restore() {
            RESTORE_CALLS.with(|c| c.set(c.get() + 1));
        }

        let _lock = crate::utils::lock_test_mutex();
        let original = panic::take_hook();
        RESTORE_CALLS.with(|c| c.set(0));
        PREV_CALLS.with(|c| c.set(0));
        panic::set_hook(Box::new(|_| {
            PREV_CALLS.with(|c| c.set(c.get() + 1));
        }));

        let once = Once::new();
        for _ in 0..5 {
            install_panic_hook_with(&once, count_restore);
        }

        let _ = panic::catch_unwind(|| panic!("verify single hook"));
        panic::set_hook(original);

        assert_eq!(RESTORE_CALLS.with(Cell::get), 1);
        assert_eq!(PREV_CALLS.with(Cell::get), 1);

        RESTORE_CALLS.with(|c| c.set(0));
        let active = AtomicUsize::new(0);
        restore_if_active(&active, count_restore);
        assert_eq!(RESTORE_CALLS.with(Cell::get), 0);
        active.store(1, Ordering::Release);
        restore_if_active(&active, count_restore);
        assert_eq!(RESTORE_CALLS.with(Cell::get), 1);
    }
}
