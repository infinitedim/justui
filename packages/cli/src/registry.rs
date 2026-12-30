//! Registry index validation and remote/local registry client.
//!
//! # Invariants
//! - Registry paths stay strictly relative using an explicit ASCII allowlist and reject
//!   traversal, special URL characters, whitespace, control characters, and Windows device names.
//! - `RegistryIndex::validate` rejects duplicate names, invalid checksums, unknown dependencies,
//!   and dependency cycles (including self-edges).
//! - Missing `index.json.sig` is skipped only on explicit 404/`NotFound` for non-official or local
//!   registries; all other fetch errors propagate, and official registries require signatures.

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::io::Read as _;
use std::path::Path;
use std::sync::{Arc, LazyLock};
use tokio::sync::OnceCell;

use crate::errors::RegistryError;
use crate::utils::http_client::HttpClientError;
use crate::utils::path_guard::{ProjectRelPath, Sha256Hex, is_windows_reserved_name, safe_join};

/// Maximum allowable download or read size for a single registry response (10MB).
pub const MAX_RESPONSE_BYTES: usize = 10 * 1024 * 1024;

static COMPONENT_NAME_REGEX: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"^_?[a-z][a-z0-9_-]*$").expect("invariant: component name regex is valid")
});

static FILE_NAME_REGEX: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"^[a-z0-9_]+\.dart$").expect("invariant: file name regex is valid")
});

static PRESET_NAME_REGEX: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"^[a-z][a-z0-9_]*$").expect("invariant: preset name regex is valid")
});

/// Validates preset identifier format (`^[a-z][a-z0-9_]*$`).
///
/// # Errors
/// Returns error if format does not match a safe Dart identifier.
pub fn validate_preset_name(name: &str) -> Result<()> {
    if !PRESET_NAME_REGEX.is_match(name) {
        anyhow::bail!("invalid preset name '{name}': must match ^[a-z][a-z0-9_]*$");
    }
    Ok(())
}

/// Validates component name format (`^_?[a-z][a-z0-9_-]*$`).
///
/// # Errors
/// Returns error if format does not match.
pub fn validate_component_name(name: &str) -> Result<()> {
    if !COMPONENT_NAME_REGEX.is_match(name) {
        anyhow::bail!("invalid component name '{name}': must match ^_?[a-z][a-z0-9_-]*$");
    }
    Ok(())
}

/// Validates file name format (`^[a-z0-9_]+\.dart$`).
///
/// # Errors
/// Returns error if format does not match.
pub fn validate_file_name(name: &str) -> Result<()> {
    if !FILE_NAME_REGEX.is_match(name) {
        anyhow::bail!("invalid file name '{name}': must match ^[a-z0-9_]+\\.dart$");
    }
    Ok(())
}

/// Validates relative registry paths against an explicit ASCII allowlist.
///
/// Rejects empty paths, leading/trailing `/`, empty segments (`//`), `.` and `..` segments,
/// trailing `.` on segments, `?`, `#`, `%`, `\`, `:`, whitespace, control characters, and
/// Windows reserved device names.
///
/// # Errors
/// Returns error if path escapes relative boundaries or contains invalid characters.
pub fn validate_registry_path(path: &str) -> Result<()> {
    if path.is_empty() {
        anyhow::bail!("registry path cannot be empty");
    }
    if path.starts_with('/') || path.ends_with('/') {
        anyhow::bail!("registry path '{path}' cannot start or end with '/'");
    }
    if path.contains(['\\', ':', '?', '#', '%'])
        || path.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        anyhow::bail!("registry path '{path}' contains forbidden characters");
    }
    for segment in path.split('/') {
        if segment.is_empty() {
            anyhow::bail!("registry path '{path}' cannot contain empty segments");
        }
        if segment == "." || segment == ".." {
            anyhow::bail!("registry path '{path}' cannot contain '.' or '..' segments");
        }
        if segment.ends_with('.') {
            anyhow::bail!("registry path '{path}' segment '{segment}' cannot end with '.'");
        }
        if !segment
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        {
            anyhow::bail!("registry path '{path}' segment '{segment}' contains disallowed chars");
        }
        if is_windows_reserved_name(segment) {
            anyhow::bail!("registry path '{path}' uses reserved device name '{segment}'");
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistryFile {
    pub name: String,
    pub path: String,
    pub checksum: String,
}

fn default_category() -> String {
    "general".to_string()
}

fn default_version() -> String {
    "1".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistryComponent {
    pub name: String,
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_category")]
    pub category: String,
    #[serde(default)]
    pub internal: bool,
    #[serde(rename = "supportedPresets", default)]
    pub supported_presets: Vec<String>,
    #[serde(rename = "registryDependencies", default)]
    pub registry_dependencies: Vec<String>,
    #[serde(rename = "pubDependencies", default)]
    pub pub_dependencies: HashMap<String, String>,
    #[serde(default)]
    pub files: HashMap<String, Vec<RegistryFile>>,
}

impl RegistryComponent {
    pub fn files_for_preset(&self, preset: &str) -> Vec<RegistryFile> {
        let mut result = Vec::new();
        if let Some(common_files) = self.files.get("common") {
            result.extend(common_files.clone());
        }
        if let Some(preset_files) = self.files.get(preset).or_else(|| self.files.get("default")) {
            result.extend(preset_files.clone());
        }
        result
    }

    /// Directory (relative to the project root) where this component's files are installed.
    ///
    /// Token/core kernel components go to `tokens_dir`, internal shared components are
    /// placed flat inside `shared_dir`, and every other component gets its own folder
    /// under `components_dir`.
    pub fn install_dir(&self, components_dir: &str, tokens_dir: &str, shared_dir: &str) -> String {
        if self.category == "tokens" || self.category == "core" {
            tokens_dir.to_string()
        } else if self.internal {
            shared_dir.to_string()
        } else {
            format!("{components_dir}/{}", self.name)
        }
    }

    /// Local file name for one of this component's registry files. Internal shared files
    /// have their `_shared_` prefix rewritten to `just_`.
    pub fn local_file_name(&self, file_name: &str) -> String {
        if self.internal {
            crate::utils::import_rewriter::normalize_shared_file_name(file_name)
        } else {
            file_name.to_string()
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct RegistryIndex {
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(default)]
    pub presets: Vec<String>,
    #[serde(default)]
    pub components: Vec<RegistryComponent>,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum VisitState {
    Visiting,
    Visited,
}

fn validate_file_checksum(comp_name: &str, file: &RegistryFile) -> Result<()> {
    let raw_hash = file
        .checksum
        .strip_prefix("sha256:")
        .unwrap_or(&file.checksum);
    if raw_hash.trim() != raw_hash {
        return Err(RegistryError::IntegrityFailure {
            file: format!("{comp_name}/{}", file.name),
            expected: "64-character sha256 hex digest without surrounding whitespace".to_string(),
            actual: file.checksum.clone(),
        }
        .into());
    }
    Sha256Hex::new(raw_hash).map_err(|_| RegistryError::IntegrityFailure {
        file: format!("{comp_name}/{}", file.name),
        expected: "64-character sha256 hex digest".to_string(),
        actual: file.checksum.clone(),
    })?;
    Ok(())
}

fn validate_component_files(comp: &RegistryComponent) -> Result<()> {
    let common_names: HashSet<&str> = comp
        .files
        .get("common")
        .into_iter()
        .flatten()
        .map(|f| f.name.as_str())
        .collect();

    for (section, file_list) in &comp.files {
        if section != "common" {
            validate_preset_name(section)?;
        }
        let mut seen_in_section = HashSet::new();
        for file in file_list {
            validate_file_name(&file.name)?;
            validate_registry_path(&file.path)?;
            validate_file_checksum(&comp.name, file)?;
            if !seen_in_section.insert(file.name.as_str()) {
                anyhow::bail!(
                    "component '{}' has duplicate file '{}' in section '{}'",
                    comp.name,
                    file.name,
                    section
                );
            }
            if section != "common" && common_names.contains(file.name.as_str()) {
                anyhow::bail!(
                    "component '{}' duplicates common file '{}' in section '{}'",
                    comp.name,
                    file.name,
                    section
                );
            }
        }
    }
    Ok(())
}

fn detect_dep_cycle<'a>(
    node: &'a str,
    deps_map: &HashMap<&'a str, Vec<&'a str>>,
    state: &mut HashMap<&'a str, VisitState>,
) -> Result<()> {
    state.insert(node, VisitState::Visiting);
    if let Some(deps) = deps_map.get(node) {
        for dep in deps {
            match state.get(dep).copied() {
                Some(VisitState::Visiting) => {
                    anyhow::bail!(
                        "cycle detected in registryDependencies involving '{node}' -> '{dep}'"
                    );
                }
                Some(VisitState::Visited) => {}
                None => detect_dep_cycle(dep, deps_map, state)?,
            }
        }
    }
    state.insert(node, VisitState::Visited);
    Ok(())
}

impl RegistryIndex {
    /// Validates the entire index structure against security rules.
    ///
    /// # Errors
    /// Returns error if any preset name, component name, file name, path, checksum,
    /// duplicate entry, or dependency graph (including cycles) is invalid.
    pub fn validate(&self) -> Result<()> {
        for preset in &self.presets {
            validate_preset_name(preset)?;
        }

        let mut component_names = HashSet::new();
        let mut deps_map: HashMap<&str, Vec<&str>> = HashMap::new();
        for comp in &self.components {
            validate_component_name(&comp.name)?;
            if !component_names.insert(comp.name.as_str()) {
                anyhow::bail!("duplicate component name '{}' in registry index", comp.name);
            }
            deps_map.insert(
                comp.name.as_str(),
                comp.registry_dependencies
                    .iter()
                    .map(String::as_str)
                    .collect(),
            );
        }

        for comp in &self.components {
            for preset in &comp.supported_presets {
                validate_preset_name(preset)?;
            }
            validate_component_files(comp)?;

            for dep in &comp.registry_dependencies {
                validate_component_name(dep)?;
                if !component_names.contains(dep.as_str()) {
                    anyhow::bail!(
                        "component '{}' references unknown registryDependency '{}'",
                        comp.name,
                        dep
                    );
                }
            }

            for (pub_dep, constraint) in &comp.pub_dependencies {
                crate::utils::pubspec_editor::validate_pub_dependency(pub_dep, constraint)?;
            }
        }

        let mut state = HashMap::new();
        for comp in &self.components {
            if !state.contains_key(comp.name.as_str()) {
                detect_dep_cycle(comp.name.as_str(), &deps_map, &mut state)?;
            }
        }
        Ok(())
    }
}

/// Environment variable that overrides the registry request timeout, in whole seconds.
pub const REGISTRY_TIMEOUT_ENV: &str = "JUSTUI_HTTP_TIMEOUT";

const DEFAULT_REGISTRY_TIMEOUT_SECS: u64 = 15;

/// Resolves the total request timeout for registry fetches.
///
/// A positive integer in `JUSTUI_HTTP_TIMEOUT` wins; anything else (unset, empty,
/// zero or not a number) falls back to the default, which is generous enough for
/// slow or high-latency connections.
pub fn registry_timeout(env_value: Option<&str>) -> std::time::Duration {
    let secs = env_value
        .and_then(|raw| raw.trim().parse::<u64>().ok())
        .filter(|secs| *secs > 0)
        .unwrap_or(DEFAULT_REGISTRY_TIMEOUT_SECS);
    std::time::Duration::from_secs(secs)
}

/// Returns `true` when a `JUSTUI_OFFLINE` value disables network access.
///
/// Unset, empty, whitespace-only, `"0"`, and ASCII case-insensitive `"false"`
/// keep network access enabled; any other non-empty value enables offline mode.
#[must_use]
pub(crate) fn is_offline_value(val: Option<&str>) -> bool {
    val.is_some_and(|raw| {
        let trimmed = raw.trim();
        !trimmed.is_empty() && trimmed != "0" && !trimmed.eq_ignore_ascii_case("false")
    })
}

/// Checks whether `JUSTUI_OFFLINE` disables network access in the current process.
#[must_use]
pub(crate) fn is_offline() -> bool {
    is_offline_value(std::env::var("JUSTUI_OFFLINE").ok().as_deref())
}

fn check_not_offline(val: Option<&str>) -> Result<()> {
    if is_offline_value(val) {
        return Err(RegistryError::Unreachable(
            "network requests disabled (JUSTUI_OFFLINE is set)".to_string(),
        )
        .into());
    }
    Ok(())
}

fn is_missing_sig_error(err: &anyhow::Error) -> bool {
    for cause in err.chain() {
        if let Some(HttpClientError::StatusError { status, .. }) =
            cause.downcast_ref::<HttpClientError>()
        {
            return *status == reqwest::StatusCode::NOT_FOUND;
        }
        if let Some(RegistryError::HttpStatus { status, .. }) =
            cause.downcast_ref::<RegistryError>()
        {
            return *status == 404;
        }
        if let Some(reg_err) = cause.downcast_ref::<RegistryError>() {
            return match reg_err {
                RegistryError::FileNotFound(_) => true,
                RegistryError::Io(io_err) => io_err.kind() == std::io::ErrorKind::NotFound,
                _ => false,
            };
        }
        if let Some(io_err) = cause.downcast_ref::<std::io::Error>() {
            return io_err.kind() == std::io::ErrorKind::NotFound;
        }
    }
    false
}

fn read_local_file_capped(base_url: &str, relative_path: &str) -> Result<String> {
    let rel = ProjectRelPath::new(relative_path)?;
    let path = safe_join(Path::new(base_url), &rel)?;
    let file = std::fs::File::open(&path).map_err(|source| {
        let ctx = if source.kind() == std::io::ErrorKind::NotFound {
            format!("Registry file not found at: {}", path.display())
        } else {
            format!("opening registry file {}", path.display())
        };
        anyhow::Error::new(RegistryError::Io(source)).context(ctx)
    })?;
    let mut bytes = Vec::new();
    file.take(MAX_RESPONSE_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(RegistryError::Io)
        .with_context(|| format!("reading registry file {}", path.display()))?;
    if bytes.len() > MAX_RESPONSE_BYTES {
        anyhow::bail!(
            "registry file size exceeded 10MB limit: {} bytes",
            bytes.len()
        );
    }
    String::from_utf8(bytes)
        .with_context(|| format!("registry file {} is not valid UTF-8", path.display()))
}

#[cfg(test)]
fn is_loopback_http_url(raw: &str) -> bool {
    reqwest::Url::parse(raw.trim()).is_ok_and(|parsed| {
        matches!(parsed.scheme(), "http" | "https")
            && matches!(
                parsed.host_str(),
                Some("localhost" | "127.0.0.1" | "::1" | "[::1]")
            )
    })
}

fn run_async<T, F>(future: F) -> Result<T>
where
    F: std::future::Future<Output = Result<T>> + Send,
    T: Send,
{
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread {
            tokio::task::block_in_place(|| handle.block_on(future))
        } else {
            std::thread::scope(|s| {
                s.spawn(|| {
                    tokio::runtime::Builder::new_current_thread()
                        .enable_all()
                        .build()
                        .map_err(|e| anyhow::anyhow!("{e}"))?
                        .block_on(future)
                })
                .join()
                .unwrap_or_else(|_| Err(anyhow::anyhow!("worker thread panicked")))
            })
        }
    } else {
        tokio::runtime::Runtime::new()?.block_on(future)
    }
}

#[derive(Debug, Clone)]
pub struct RegistryClient {
    pub base_url: String,
    http_client: Arc<OnceCell<reqwest::Client>>,
}

impl RegistryClient {
    pub fn new(base_url: String) -> Self {
        Self {
            base_url,
            http_client: Arc::new(OnceCell::new()),
        }
    }

    #[cfg(test)]
    fn with_http_client(mut self, client: reqwest::Client) -> Self {
        self.http_client = Arc::new(OnceCell::new_with(Some(client)));
        self
    }

    fn is_remote(&self) -> bool {
        let bytes = self.base_url.trim().as_bytes();
        bytes
            .get(..7)
            .is_some_and(|p| p.eq_ignore_ascii_case(b"http://"))
            || bytes
                .get(..8)
                .is_some_and(|p| p.eq_ignore_ascii_case(b"https://"))
    }

    async fn http_client(&self) -> Result<&reqwest::Client> {
        self.http_client
            .get_or_try_init(|| async {
                crate::utils::http_client::make_client().map_err(anyhow::Error::from)
            })
            .await
    }

    /// Fetches, verifies, parses, and validates the registry `index.json`.
    ///
    /// # Errors
    /// Returns an error if the base URL is invalid, fetching `index.json` fails, signature
    /// verification fails (or `index.json.sig` cannot be fetched for non-404 reasons or on an
    /// official registry), JSON parsing fails, or index validation fails.
    pub async fn fetch_index_async(&self) -> Result<RegistryIndex> {
        crate::utils::http_client::validate_url(&self.base_url)?;
        if !crate::utils::crypto::is_official_registry(&self.base_url) {
            crate::utils::logger::warning(&format!(
                "Using non-default registry URL: {}. Ensure this source is trusted.",
                self.base_url
            ));
        }

        let content = self.fetch_file_content_async("index.json").await?;

        match self.fetch_file_content_async("index.json.sig").await {
            Ok(sig_str) => {
                crate::utils::crypto::verify_signature(
                    content.as_bytes(),
                    &sig_str,
                    crate::utils::crypto::JUSTUI_REGISTRY_PUBKEY,
                )?;
            }
            Err(err) => {
                if self.is_remote() && crate::utils::crypto::is_official_registry(&self.base_url) {
                    return Err(anyhow::anyhow!(
                        "Official registry is missing cryptographic signature (index.json.sig): {err:#}"
                    ));
                }
                if !is_missing_sig_error(&err) {
                    return Err(err.context("failed to fetch index.json.sig"));
                }
            }
        }

        let index: RegistryIndex =
            serde_json::from_str(&content).context("Failed to parse registry index.json")?;
        index.validate()?;
        Ok(index)
    }

    /// Fetches, verifies, parses, and validates the registry `index.json` synchronously.
    ///
    /// # Errors
    /// Returns an error if the base URL is invalid, fetching or reading fails, signature
    /// verification fails (or `index.json.sig` fails with a non-`NotFound`/non-404 error),
    /// JSON parsing fails, or index validation fails.
    pub fn fetch_index(&self) -> Result<RegistryIndex> {
        crate::utils::http_client::validate_url(&self.base_url)?;
        if !self.is_remote() {
            validate_registry_path("index.json")?;
            let content = read_local_file_capped(&self.base_url, "index.json")?;
            match read_local_file_capped(&self.base_url, "index.json.sig") {
                Ok(sig_str) => {
                    crate::utils::crypto::verify_signature(
                        content.as_bytes(),
                        &sig_str,
                        crate::utils::crypto::JUSTUI_REGISTRY_PUBKEY,
                    )?;
                }
                Err(err) if is_missing_sig_error(&err) => {}
                Err(err) => return Err(err.context("failed to read index.json.sig")),
            }
            let index: RegistryIndex =
                serde_json::from_str(&content).context("Failed to parse registry index.json")?;
            index.validate()?;
            return Ok(index);
        }
        run_async(self.fetch_index_async())
    }

    /// Alias for [`Self::fetch_index`].
    ///
    /// # Errors
    /// Propagates any error returned by [`Self::fetch_index`].
    pub fn fetch_index_blocking(&self) -> Result<RegistryIndex> {
        self.fetch_index()
    }

    /// Fetches a registry file from either a remote HTTPS/localhost registry or a local directory.
    ///
    /// # Errors
    /// Returns an error if `relative_path` or `base_url` is invalid, network access is disabled,
    /// the response exceeds `MAX_RESPONSE_BYTES`, or the HTTP/filesystem read fails.
    pub async fn fetch_file_content_async(&self, relative_path: &str) -> Result<String> {
        validate_registry_path(relative_path)?;
        crate::utils::http_client::validate_url(&self.base_url)?;

        if self.is_remote() {
            #[cfg(test)]
            if std::env::var("JUSTUI_ALLOW_NET_TESTS").is_err()
                && !is_loopback_http_url(&self.base_url)
            {
                return Err(anyhow::anyhow!("Network requests disabled in test mode"));
            }
            check_not_offline(std::env::var("JUSTUI_OFFLINE").ok().as_deref())?;

            let clean_base = self.base_url.trim().trim_end_matches('/');
            let url = format!("{clean_base}/{relative_path}");

            let client = self.http_client().await?;
            self.fetch_http_capped(client, &url)
                .await
                .with_context(|| format!("Failed to fetch from registry ({url})"))
        } else {
            let base = self.base_url.clone();
            let rel = relative_path.to_string();
            tokio::task::spawn_blocking(move || read_local_file_capped(&base, &rel))
                .await
                .map_err(|e| anyhow::anyhow!("local registry read task failed: {e}"))?
        }
    }

    async fn fetch_http_capped(&self, client: &reqwest::Client, url: &str) -> Result<String> {
        let mut resp = crate::utils::http_client::get_with_retry(client, url).await?;
        if let Some(len) = resp.content_length()
            && len > MAX_RESPONSE_BYTES as u64
        {
            anyhow::bail!("response size exceeded 10MB limit: {len} bytes for {url}");
        }

        let mut bytes = Vec::new();
        while let Some(chunk) = resp.chunk().await? {
            if bytes.len() + chunk.len() > MAX_RESPONSE_BYTES {
                anyhow::bail!("response size exceeded 10MB limit during download for {url}");
            }
            bytes.extend_from_slice(&chunk);
        }

        String::from_utf8(bytes).context("registry response is not valid UTF-8")
    }

    /// Fetches a registry file synchronously.
    ///
    /// # Errors
    /// Returns an error if `relative_path` or `base_url` is invalid, network access is disabled,
    /// the file exceeds `MAX_RESPONSE_BYTES`, or the HTTP/filesystem read fails.
    pub fn fetch_file_content(&self, relative_path: &str) -> Result<String> {
        validate_registry_path(relative_path)?;
        crate::utils::http_client::validate_url(&self.base_url)?;
        if !self.is_remote() {
            return read_local_file_capped(&self.base_url, relative_path);
        }
        run_async(self.fetch_file_content_async(relative_path))
    }

    /// Alias for [`Self::fetch_file_content`].
    ///
    /// # Errors
    /// Propagates any error returned by [`Self::fetch_file_content`].
    pub fn fetch_file_content_blocking(&self, relative_path: &str) -> Result<String> {
        self.fetch_file_content(relative_path)
    }
}

#[cfg(test)]
#[path = "registry_tests.rs"]
mod tests;
