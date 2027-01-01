//! Per-user trusted registry storage and verification.
//!
//! # Invariants
//! - Official registries (matching `is_official_registry`) are inherently trusted.
//! - Non-default registries require explicit user trust. Previews do not persist it.
//! - Non-TTY runs require `--trust-registry` to authorize untrusted custom registries.

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};

const TRUST_STORE_FILE_NAME: &str = "trusted_registries.json";

static TRUST_REGISTRY_FLAG: AtomicBool = AtomicBool::new(false);

#[cfg(test)]
static TEST_CONFIG_DIR: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);

#[cfg(test)]
pub fn set_test_config_dir(dir: Option<PathBuf>) {
    let mut lock = TEST_CONFIG_DIR
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    *lock = dir;
}

#[cfg(test)]
pub struct TestTrustGuard {
    prev: bool,
}

#[cfg(test)]
impl TestTrustGuard {
    #[must_use]
    pub fn new() -> Self {
        let prev = TRUST_REGISTRY_FLAG.swap(true, Ordering::SeqCst);
        Self { prev }
    }
}

#[cfg(test)]
impl Default for TestTrustGuard {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
impl Drop for TestTrustGuard {
    fn drop(&mut self) {
        TRUST_REGISTRY_FLAG.store(self.prev, Ordering::SeqCst);
    }
}

/// Sets the global `--trust-registry` CLI flag state.
pub fn set_trust_registry_flag(val: bool) {
    TRUST_REGISTRY_FLAG.store(val, Ordering::Relaxed);
}

/// Retrieves the current `--trust-registry` flag state or env override.
#[must_use]
pub fn get_trust_registry_flag() -> bool {
    TRUST_REGISTRY_FLAG.load(Ordering::Relaxed)
        || std::env::var("JUSTUI_TRUST_REGISTRY").is_ok_and(|v| v == "1" || v == "true")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrustStore {
    #[serde(default = "default_version")]
    pub version: u32,
    #[serde(default)]
    pub trusted_registries: Vec<String>,
    #[serde(skip)]
    load_error: Option<String>,
}

fn default_version() -> u32 {
    1
}

impl Default for TrustStore {
    fn default() -> Self {
        Self {
            version: 1,
            trusted_registries: Vec::new(),
            load_error: None,
        }
    }
}

fn normalize_registry_url(url: &str) -> String {
    let trimmed = url.trim();
    if let Ok(mut parsed) = reqwest::Url::parse(trimmed)
        && matches!(parsed.scheme(), "http" | "https")
    {
        // reqwest::Url lowercases scheme/host and strips default ports (80/443).
        let trimmed_path = parsed.path().trim_end_matches('/').to_string();
        parsed.set_path(&trimmed_path);
        return parsed.to_string().trim_end_matches('/').to_string();
    }
    trimmed.trim_end_matches('/').to_string()
}

fn resolve_config_dir(
    test_dir: Option<PathBuf>,
    env_get: impl Fn(&str) -> Option<String>,
) -> Result<PathBuf> {
    if let Some(custom) = test_dir {
        return Ok(custom);
    }

    if let Some(custom) = env_get("JUSTUI_CONFIG_DIR")
        && !custom.trim().is_empty()
    {
        return Ok(PathBuf::from(custom.trim()));
    }

    #[cfg(target_os = "windows")]
    {
        if let Some(appdata) = env_get("APPDATA")
            && !appdata.trim().is_empty()
        {
            return Ok(PathBuf::from(appdata.trim()).join("justui"));
        }
        if let Some(userprofile) = env_get("USERPROFILE")
            && !userprofile.trim().is_empty()
        {
            return Ok(PathBuf::from(userprofile.trim()).join(".justui"));
        }
        anyhow::bail!(
            "could not determine user config directory (set JUSTUI_CONFIG_DIR, APPDATA, or USERPROFILE)"
        );
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Some(xdg) = env_get("XDG_CONFIG_HOME")
            && !xdg.trim().is_empty()
        {
            return Ok(PathBuf::from(xdg.trim()).join("justui"));
        }
        if let Some(home) = env_get("HOME")
            && !home.trim().is_empty()
        {
            return Ok(PathBuf::from(home.trim()).join(".config").join("justui"));
        }
        anyhow::bail!(
            "could not determine user config directory (set JUSTUI_CONFIG_DIR, XDG_CONFIG_HOME, or HOME)"
        );
    }
}

fn safe_trust_store_path(dir: &std::path::Path) -> Result<PathBuf> {
    let rel = crate::utils::path_guard::ProjectRelPath::new(TRUST_STORE_FILE_NAME)?;
    let path = crate::utils::path_guard::safe_join(dir, &rel)?;
    Ok(path)
}

impl TrustStore {
    /// Resolves platform-specific user configuration directory.
    ///
    /// # Errors
    /// Returns an error if no user configuration directory environment variable is set.
    pub fn config_dir() -> Result<PathBuf> {
        #[cfg(test)]
        let test_dir = TEST_CONFIG_DIR
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone();
        #[cfg(not(test))]
        let test_dir = None;

        resolve_config_dir(test_dir, |key| std::env::var(key).ok())
    }

    /// Path to `trusted_registries.json`.
    ///
    /// # Errors
    /// Returns an error if the user configuration directory cannot be resolved.
    pub fn trust_store_path() -> Result<PathBuf> {
        Ok(Self::config_dir()?.join(TRUST_STORE_FILE_NAME))
    }

    /// Loads the trust store from disk without silently resetting corrupt files.
    ///
    /// # Errors
    /// Returns an error if the config directory cannot be resolved, the trust store
    /// path is a symlink, reading fails with an error other than `NotFound`, or the JSON is invalid.
    pub fn try_load() -> Result<Self> {
        let dir = Self::config_dir()?;
        let path = safe_trust_store_path(&dir)?;
        let content = match std::fs::read_to_string(&path) {
            Ok(content) => content,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(Self::default()),
            Err(err) => {
                return Err(anyhow::Error::new(err).context(format!("reading {}", path.display())));
            }
        };
        serde_json::from_str(&content)
            .with_context(|| format!("parsing trust store at {}", path.display()))
    }

    /// Loads the trust store from disk.
    ///
    /// Preserves unreadable or corrupt files by recording the load error so subsequent
    /// `save()` calls refuse to overwrite the existing file.
    #[must_use]
    pub fn load() -> Self {
        match Self::try_load() {
            Ok(store) => store,
            Err(err) => {
                let message = format!("{err:#}");
                crate::utils::logger::warning(&format!(
                    "Failed to load trust store; existing file will not be overwritten: {message}"
                ));
                Self {
                    load_error: Some(message),
                    ..Self::default()
                }
            }
        }
    }

    /// Saves the trust store to disk atomically after verifying symlink safety.
    ///
    /// # Errors
    /// Returns an error if the store previously failed to load, the config directory or
    /// store file is a symlink, or atomic persistence fails.
    pub fn save(&self) -> Result<()> {
        if let Some(ref err) = self.load_error {
            anyhow::bail!("refusing to overwrite unreadable trust store: {err}");
        }
        let dir = Self::config_dir()?;
        let _ = safe_trust_store_path(&dir)?;
        std::fs::create_dir_all(&dir)
            .with_context(|| format!("creating config directory {}", dir.display()))?;
        let path = safe_trust_store_path(&dir)?;
        debug_assert_eq!(path.parent(), Some(dir.as_path()));
        let json = serde_json::to_string_pretty(self)?;
        crate::utils::path_guard::atomic_write(&path, json)?;
        Ok(())
    }

    /// Checks if a registry URL is in the trusted registries list.
    #[must_use]
    pub fn is_trusted(&self, url: &str) -> bool {
        let normalized = normalize_registry_url(url);
        self.trusted_registries
            .iter()
            .any(|r| normalize_registry_url(r) == normalized)
    }

    /// Adds a registry URL to the trust store.
    ///
    /// # Errors
    /// Returns error if persistence fails.
    pub fn add_trust(&mut self, url: &str) -> Result<()> {
        let normalized = normalize_registry_url(url);
        if !self.is_trusted(&normalized) {
            self.trusted_registries.push(normalized);
            self.save()?;
        }
        Ok(())
    }
}

/// Checks whether a registry URL is currently trusted.
#[must_use]
pub fn is_registry_trusted(registry_url: &str) -> bool {
    let normalized = normalize_registry_url(registry_url);
    if crate::utils::crypto::is_official_registry(registry_url)
        || normalized == normalize_registry_url(crate::config::JustUIConfig::DEFAULT_REGISTRY_URL)
    {
        return true;
    }
    match TrustStore::try_load() {
        Ok(store) => store.is_trusted(registry_url),
        Err(err) => {
            crate::utils::logger::warning(&format!(
                "Failed to load trust store; treating registry as untrusted: {err:#}"
            ));
            false
        }
    }
}

/// Ensures that a registry URL is trusted before performing operations.
///
/// Prompts in interactive environments, accepts `--trust-registry`,
/// and fails with exit code 2 in non-TTY mode.
///
/// # Errors
/// Returns error if untrusted or user cancels.
pub fn ensure_registry_trusted(registry_url: &str, trust_flag: bool) -> Result<()> {
    ensure_trust(registry_url, trust_flag, TrustDuration::Persistent)
}

pub(crate) fn ensure_registry_trusted_for_preview(registry_url: &str) -> Result<()> {
    ensure_trust(registry_url, false, TrustDuration::Preview)
}

#[derive(Clone, Copy)]
enum TrustDuration {
    Persistent,
    Preview,
}

fn ensure_trust(registry_url: &str, trust_flag: bool, duration: TrustDuration) -> Result<()> {
    if crate::utils::crypto::is_official_registry(registry_url)
        || normalize_registry_url(registry_url)
            == normalize_registry_url(crate::config::JustUIConfig::DEFAULT_REGISTRY_URL)
    {
        return Ok(());
    }

    crate::utils::http_client::validate_url(registry_url)?;

    let mut store = TrustStore::try_load()?;
    if store.is_trusted(registry_url) {
        return Ok(());
    }

    if trust_flag || get_trust_registry_flag() {
        if matches!(duration, TrustDuration::Persistent) {
            store.add_trust(registry_url)?;
            crate::utils::logger::info(&format!(
                "Added \"{registry_url}\" to trusted registries store."
            ));
        }
        return Ok(());
    }

    if !crate::utils::prompt::is_interactive() {
        crate::utils::logger::hint(
            "pass --trust-registry to trust this custom registry non-interactively",
        );
        return Err(anyhow::Error::new(crate::errors::CliError::Usage(format!(
            "custom registry \"{registry_url}\" is untrusted and requires confirmation"
        ))));
    }

    crate::utils::logger::warning(&format!(
        "Custom component registry detected: {registry_url}\n\
         Custom registries can distribute code that runs in your project."
    ));

    let question = match duration {
        TrustDuration::Persistent => format!("Do you trust registry \"{registry_url}\"?"),
        TrustDuration::Preview => {
            format!("Do you trust registry \"{registry_url}\" for this preview?")
        }
    };
    let proceed = crate::utils::prompt::confirm(&question, false)?;

    if proceed {
        if matches!(duration, TrustDuration::Persistent) {
            store.add_trust(registry_url)?;
            crate::utils::logger::success(&format!("Trusted registry \"{registry_url}\"."));
        }
        Ok(())
    } else {
        Err(crate::errors::CliError::Cancelled.into())
    }
}

#[cfg(test)]
#[path = "trust_store_tests.rs"]
mod tests;
