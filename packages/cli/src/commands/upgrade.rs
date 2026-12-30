//! Self-upgrade command for the `JustUI` CLI.
//!
//! # Invariants
//! - Release tags from redirects and the GitHub API are validated as strict semver before URL interpolation.
//! - Archive downloads and `SHA256SUMS` fetches are pinned to `https://github.com/{repo}/releases/download/{tag}/`.
//! - `GITHUB_TOKEN` / `GH_TOKEN` are sent only to `https://api.github.com` with `Policy::none()`.
//! - Archive checksums must match exactly one 64-character hex entry in `SHA256SUMS`.
//! - Extracted binaries must be regular files with valid platform headers, architecture, and minimum size.
//! - Executable replacement is atomic on Unix via `rename(2)` and preserves existing permissions.

use anyhow::{Context, Result};
use regex::Regex;
use semver::Version;
use serde::Deserialize;
use std::env;
use std::fs;
use std::sync::LazyLock;

use crate::errors::CliError;
use crate::registry::is_offline;
#[cfg(test)]
use crate::registry::is_offline_value;
use crate::utils::{http_client, logger};

static REPO_NAME_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
        .expect("invariant: repo name regex literal is valid")
});

const MAX_ARCHIVE_BYTES: usize = 64 * 1024 * 1024;
const MAX_MANIFEST_BYTES: usize = 1024 * 1024;
const MAX_EXTRACTED_BYTES: u64 = 128 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES: usize = 1024;
const MIN_ELF64_BYTES: usize = 64;
const MIN_MACHO64_BYTES: usize = 32;
const MIN_PE_BYTES: usize = 0x80;
const MAX_FAT_ARCHES: u32 = 20;
const VERSION_CHECK_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(10);

/// File name of the checksum manifest published next to every release archive
/// (see `.github/workflows/release.yaml` and `install/install.sh`).
const CHECKSUM_MANIFEST: &str = "SHA256SUMS";

async fn read_limited_response(mut response: reqwest::Response, limit: usize) -> Result<Vec<u8>> {
    if response
        .content_length()
        .is_some_and(|len| len > limit as u64)
    {
        anyhow::bail!("download size limit exceeded");
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if chunk.len() > limit.saturating_sub(bytes.len()) {
            anyhow::bail!("download size limit exceeded");
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

#[derive(Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct GitHubAsset {
    pub name: String,
    pub browser_download_url: String,
}

#[derive(Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct GitHubRelease {
    pub tag_name: String,
    pub html_url: String,
    pub body: Option<String>,
    pub assets: Vec<GitHubAsset>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum UpgradeAction {
    AlreadyUpToDate,
    CheckOnly {
        target_version: String,
    },
    NoMatchingAsset {
        target_version: String,
    },
    InvalidVersion {
        raw_tag: String,
    },
    PerformDownload {
        download_url: String,
        target_version: String,
    },
}

fn is_unsupported_windows_arm64(os: &str, arch: &str) -> bool {
    os == "windows" && arch == "aarch64"
}

fn ensure_upgrade_target_supported(os: &str, arch: &str) -> Result<()> {
    if is_unsupported_windows_arm64(os, arch) {
        anyhow::bail!(
            "native Windows ARM64 (aarch64-pc-windows-msvc) binaries are not published yet; use the x86_64-pc-windows-msvc build under emulation"
        );
    }
    Ok(())
}

fn build_api_client() -> Result<reqwest::Client, http_client::HttpClientError> {
    http_client::make_client_with_timeout(VERSION_CHECK_TIMEOUT, reqwest::redirect::Policy::none())
}

fn build_redirect_client(
    timeout: std::time::Duration,
) -> Result<reqwest::Client, http_client::HttpClientError> {
    http_client::make_client_with_timeout(timeout, reqwest::redirect::Policy::none())
}

fn target_triple_for(os: &str, arch: &str) -> &'static str {
    match (os, arch) {
        ("linux", "x86_64") => "x86_64-unknown-linux-gnu",
        ("linux", "aarch64") => "aarch64-unknown-linux-gnu",
        ("macos", "x86_64") => "x86_64-apple-darwin",
        ("macos", "aarch64") => "aarch64-apple-darwin",
        ("windows", "x86_64") => "x86_64-pc-windows-msvc",
        _ => "",
    }
}

fn get_target_triple() -> &'static str {
    target_triple_for(env::consts::OS, env::consts::ARCH)
}

fn validate_repo_name(repo: &str) -> Result<String> {
    if !REPO_NAME_REGEX.is_match(repo) {
        anyhow::bail!("invalid JUSTUI_REPO value '{repo}': expected owner/repo");
    }
    let is_dot_segment = repo.split('/').any(|seg| seg == "." || seg == "..");
    if is_dot_segment {
        anyhow::bail!("invalid JUSTUI_REPO value '{repo}': expected owner/repo");
    }
    Ok(repo.to_string())
}

fn get_repo_name() -> Result<String> {
    match env::var("JUSTUI_REPO") {
        Ok(raw) => validate_repo_name(&raw),
        Err(_) => Ok("infinitedim/justui".to_string()),
    }
}

fn validate_release_tag(raw: &str) -> Option<String> {
    if raw.is_empty()
        || raw.contains("..")
        || raw.contains(['/', '\\', '?', '#', '%'])
        || raw.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return None;
    }
    let stripped = raw.strip_prefix('v').unwrap_or(raw);
    Version::parse(stripped).ok()?;
    Some(raw.to_string())
}

fn validate_pinned_release_url(
    url: &str,
    repo: &str,
    tag: &str,
    expected_asset: Option<&str>,
) -> Result<reqwest::Url> {
    validate_repo_name(repo)?;
    validate_release_tag(tag)
        .with_context(|| format!("invalid release tag '{tag}' for pinned url validation"))?;
    let parsed = reqwest::Url::parse(url)
        .with_context(|| format!("invalid release download url '{url}'"))?;
    if parsed.scheme() != "https" {
        anyhow::bail!("refusing non-https release download url '{url}'");
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        anyhow::bail!("refusing release download url with userinfo '{url}'");
    }
    if parsed.host_str() != Some("github.com") {
        anyhow::bail!("refusing unpinned release download host in '{url}'");
    }
    if parsed.port().is_some() {
        anyhow::bail!("refusing non-default port in release download url '{url}'");
    }
    if parsed.query().is_some() || parsed.fragment().is_some() {
        anyhow::bail!("refusing query or fragment in release download url '{url}'");
    }
    let expected_prefix = format!("/{repo}/releases/download/{tag}/");
    let asset = parsed
        .path()
        .strip_prefix(&expected_prefix)
        .with_context(|| format!("refusing release download url outside '{expected_prefix}'"))?;
    if asset.is_empty()
        || asset == "."
        || asset == ".."
        || asset.contains(['/', '\\', '%'])
        || asset.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        anyhow::bail!("invalid asset segment in release download url '{url}'");
    }
    if let Some(expected) = expected_asset
        && asset != expected
    {
        anyhow::bail!("release download url asset '{asset}' does not match '{expected}'");
    }
    Ok(parsed)
}

fn pinned_checksum_manifest_url(repo: &str, tag: &str) -> Result<String> {
    let url = format!("https://github.com/{repo}/releases/download/{tag}/{CHECKSUM_MANIFEST}");
    validate_pinned_release_url(&url, repo, tag, Some(CHECKSUM_MANIFEST))?;
    Ok(url)
}

#[must_use]
pub fn parse_tag_from_location(location: &str) -> Option<String> {
    let without_qf = location.split(['?', '#']).next().unwrap_or(location);
    let idx = without_qf.find("/tag/")?;
    let after_tag = &without_qf[idx + 5..];
    let clean = after_tag.strip_suffix('/').unwrap_or(after_tag);
    validate_release_tag(clean)
}

fn extract_repo_tag_from_location(location: &str, web_base: &str, repo: &str) -> Option<String> {
    let trimmed_base = web_base.trim_end_matches('/');
    let expected_full = format!("{trimmed_base}/{repo}/releases/tag/");
    let expected_rel = format!("/{repo}/releases/tag/");
    let after_prefix = location
        .strip_prefix(&expected_full)
        .or_else(|| location.strip_prefix(&expected_rel))?;
    let clean = after_prefix
        .split(['?', '#'])
        .next()
        .unwrap_or(after_prefix);
    let clean = clean.strip_suffix('/').unwrap_or(clean);
    validate_release_tag(clean)
}

struct VersionCheckOptions<'a> {
    web_base: &'a str,
    api_base: &'a str,
    timeout: std::time::Duration,
    token: Option<&'a str>,
    offline: bool,
}

async fn resolve_via_redirect_async(
    redirect_client: &reqwest::Client,
    web_base: &str,
    repo: &str,
) -> Option<GitHubRelease> {
    let url = format!("{web_base}/{repo}/releases/latest");
    let resp = match redirect_client.head(&url).send().await {
        Ok(r) if r.status().is_redirection() => Some(r),
        _ => match redirect_client.get(&url).send().await {
            Ok(r) if r.status().is_redirection() => Some(r),
            _ => None,
        },
    }?;

    let loc_header = resp
        .headers()
        .get(reqwest::header::LOCATION)?
        .to_str()
        .ok()?;

    let tag = extract_repo_tag_from_location(loc_header, web_base, repo)?;
    let target_triple = get_target_triple();
    let assets = if target_triple.is_empty() {
        vec![]
    } else {
        let ext = if env::consts::OS == "windows" {
            "zip"
        } else {
            "tar.gz"
        };
        let asset_name = format!("justui-{target_triple}.{ext}");
        let download_url =
            format!("https://github.com/{repo}/releases/download/{tag}/{asset_name}");
        vec![GitHubAsset {
            name: asset_name,
            browser_download_url: download_url,
        }]
    };

    Some(GitHubRelease {
        tag_name: tag.clone(),
        html_url: format!("https://github.com/{repo}/releases/tag/{tag}"),
        body: None,
        assets,
    })
}

async fn resolve_latest_version_async(client: &reqwest::Client) -> Result<GitHubRelease> {
    let token = env::var("GITHUB_TOKEN")
        .or_else(|_| env::var("GH_TOKEN"))
        .ok();
    let opts = VersionCheckOptions {
        web_base: "https://github.com",
        api_base: "https://api.github.com",
        timeout: VERSION_CHECK_TIMEOUT,
        token: token.as_deref(),
        offline: is_offline(),
    };
    resolve_latest_version_with_options(client, &opts).await
}

async fn try_authenticated_api(
    client: &reqwest::Client,
    api_url: &str,
    token: &str,
    timeout: std::time::Duration,
) -> Result<Option<GitHubRelease>> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    let Ok(resp) = client
        .get(api_url)
        .timeout(timeout)
        .header(reqwest::header::AUTHORIZATION, format!("Bearer {trimmed}"))
        .header(reqwest::header::ACCEPT, "application/vnd.github.v3+json")
        .send()
        .await
    else {
        // Fall back to Strategy 3 (unauthenticated API), which enforces the same tag and URL checks.
        return Ok(None);
    };
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        anyhow::bail!("no releases found on github repository yet");
    }
    if resp.status().is_success() {
        let Ok(rel) = resp.json::<GitHubRelease>().await else {
            // Fall back to Strategy 3 (unauthenticated API) if the authenticated body fails to parse.
            return Ok(None);
        };
        if validate_release_tag(&rel.tag_name).is_none() {
            anyhow::bail!("github release tag '{}' is not valid semver", rel.tag_name);
        }
        return Ok(Some(rel));
    }
    Ok(None)
}

async fn fetch_unauthenticated_api(
    client: &reqwest::Client,
    api_url: &str,
    timeout: std::time::Duration,
) -> Result<GitHubRelease> {
    let resp = client
        .get(api_url)
        .timeout(timeout)
        .header(reqwest::header::ACCEPT, "application/vnd.github.v3+json")
        .send()
        .await
        .context("could not connect to github api to check for updates")?;
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        anyhow::bail!("no releases found on github repository yet");
    }
    if !resp.status().is_success() {
        anyhow::bail!("github api returned http status {}", resp.status());
    }
    let rel = resp
        .json::<GitHubRelease>()
        .await
        .context("failed to parse github release data")?;
    if validate_release_tag(&rel.tag_name).is_none() {
        anyhow::bail!("github release tag '{}' is not valid semver", rel.tag_name);
    }
    Ok(rel)
}

async fn resolve_latest_version_with_options(
    client: &reqwest::Client,
    opts: &VersionCheckOptions<'_>,
) -> Result<GitHubRelease> {
    if opts.offline {
        anyhow::bail!("network requests disabled (JUSTUI_OFFLINE is set)");
    }
    let repo = get_repo_name()?;

    // Strategy 1: GitHub Web 302 redirect (rate-limit free)
    if let Ok(redirect_client) = build_redirect_client(opts.timeout)
        && let Some(rel) = resolve_via_redirect_async(&redirect_client, opts.web_base, &repo).await
    {
        return Ok(rel);
    }

    let api_url = format!("{}/repos/{repo}/releases/latest", opts.api_base);

    // Strategy 2: Authenticated API if GITHUB_TOKEN or GH_TOKEN is set
    if let Some(token) = opts.token
        && let Some(rel) = try_authenticated_api(client, &api_url, token, opts.timeout).await?
    {
        return Ok(rel);
    }

    // Strategy 3: Unauthenticated API last resort
    fetch_unauthenticated_api(client, &api_url, opts.timeout).await
}

fn run_async_blocking<T, F>(fut: F) -> Result<T>
where
    F: std::future::Future<Output = Result<T>> + Send,
    T: Send,
{
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        if handle.runtime_flavor() == tokio::runtime::RuntimeFlavor::MultiThread {
            tokio::task::block_in_place(|| handle.block_on(fut))
        } else {
            // Current-thread runtimes cannot call block_in_place without panicking.
            std::thread::scope(|s| {
                s.spawn(|| {
                    tokio::runtime::Builder::new_current_thread()
                        .enable_all()
                        .build()
                        .context("failed to build tokio runtime")?
                        .block_on(fut)
                })
                .join()
                .unwrap_or_else(|_| Err(anyhow::anyhow!("upgrade worker thread panicked")))
            })
        }
    } else {
        tokio::runtime::Runtime::new()?.block_on(fut)
    }
}

/// Resolves the latest release metadata from GitHub.
///
/// # Errors
/// Returns an error if offline mode is active, `JUSTUI_REPO` is invalid, the network request fails,
/// or the release tag is not valid semver.
pub fn resolve_latest_version(client: &reqwest::Client) -> Result<GitHubRelease> {
    run_async_blocking(resolve_latest_version_async(client))
}

/// Computes the upgrade action for the host target and configured repository.
///
/// # Errors
/// Returns an error if the local version or `JUSTUI_REPO` is invalid, the target is unsupported,
/// or the selected asset URL fails origin pinning.
pub fn plan_upgrade(
    current_version_str: &str,
    release: &GitHubRelease,
    check_only: bool,
    force: bool,
) -> Result<UpgradeAction> {
    let repo = get_repo_name()?;
    plan_upgrade_for_repo(
        current_version_str,
        release,
        check_only,
        force,
        env::consts::OS,
        env::consts::ARCH,
        &repo,
    )
}

fn find_matching_asset<'a>(
    release: &'a GitHubRelease,
    target_os: &str,
    target_arch: &str,
    target_triple: &str,
) -> Option<&'a GitHubAsset> {
    let required_ext = if target_os == "windows" {
        ".zip"
    } else {
        ".tar.gz"
    };
    release.assets.iter().find(|a| {
        let name = a.name.to_ascii_lowercase();
        let Some(_stem) = name.strip_suffix(required_ext) else {
            return false;
        };
        if !target_triple.is_empty() && name.contains(target_triple) {
            return true;
        }
        let os_match =
            name.contains(target_os) || (target_os == "macos" && name.contains("darwin"));
        let arch_match = match target_arch {
            "x86_64" => {
                (name.contains("x86_64") || name.contains("amd64") || name.contains("x64"))
                    && !name.contains("aarch64")
                    && !name.contains("arm64")
            }
            "aarch64" => {
                (name.contains("aarch64") || name.contains("arm64")) && !name.contains("x86_64")
            }
            other => name.contains(other),
        };
        os_match && arch_match
    })
}

fn plan_upgrade_for_repo(
    current_version_str: &str,
    release: &GitHubRelease,
    check_only: bool,
    force: bool,
    target_os: &str,
    target_arch: &str,
    repo: &str,
) -> Result<UpgradeAction> {
    let current_version = Version::parse(current_version_str)
        .with_context(|| format!("failed to parse local version '{current_version_str}'"))?;
    let Some(valid_tag) = validate_release_tag(&release.tag_name) else {
        return Ok(UpgradeAction::InvalidVersion {
            raw_tag: release.tag_name.clone(),
        });
    };
    let clean_tag = valid_tag.strip_prefix('v').unwrap_or(&valid_tag);
    let Ok(latest_version) = Version::parse(clean_tag) else {
        return Ok(UpgradeAction::InvalidVersion {
            raw_tag: release.tag_name.clone(),
        });
    };
    if !force && latest_version <= current_version {
        return Ok(UpgradeAction::AlreadyUpToDate);
    }
    if check_only {
        return Ok(UpgradeAction::CheckOnly {
            target_version: clean_tag.to_string(),
        });
    }
    ensure_upgrade_target_supported(target_os, target_arch)?;
    let target_triple = target_triple_for(target_os, target_arch);
    if let Some(asset) = find_matching_asset(release, target_os, target_arch, target_triple) {
        validate_pinned_release_url(
            &asset.browser_download_url,
            repo,
            &valid_tag,
            Some(&asset.name),
        )?;
        Ok(UpgradeAction::PerformDownload {
            download_url: asset.browser_download_url.clone(),
            target_version: clean_tag.to_string(),
        })
    } else {
        Ok(UpgradeAction::NoMatchingAsset {
            target_version: clean_tag.to_string(),
        })
    }
}

#[cfg(test)]
fn plan_upgrade_for_target(
    current_version_str: &str,
    release: &GitHubRelease,
    check_only: bool,
    force: bool,
    target_os: &str,
    target_arch: &str,
) -> Result<UpgradeAction> {
    plan_upgrade_for_repo(
        current_version_str,
        release,
        check_only,
        force,
        target_os,
        target_arch,
        "infinitedim/justui",
    )
}

/// Derives the `SHA256SUMS` URL and the archive file name from an archive URL.
/// Release assets live in one directory, so the manifest is a sibling of the archive.
#[cfg(test)]
fn checksum_manifest_location(download_url: &str) -> Result<(String, String)> {
    let without_query = download_url
        .split(['?', '#'])
        .next()
        .unwrap_or(download_url);
    let (base, asset_name) = without_query
        .rsplit_once('/')
        .filter(|(_, name)| !name.is_empty())
        .with_context(|| format!("cannot derive archive name from url {download_url}"))?;
    Ok((
        format!("{base}/{CHECKSUM_MANIFEST}"),
        asset_name.to_string(),
    ))
}

fn integrity_error_for(target: &str, expected: &str, actual: impl Into<String>) -> anyhow::Error {
    anyhow::Error::new(CliError::Integrity {
        target: target.to_string(),
        expected: expected.to_string(),
        actual: actual.into(),
    })
}

fn integrity_error(expected: &str, actual: impl Into<String>) -> anyhow::Error {
    integrity_error_for("downloaded binary", expected, actual)
}

/// Verifies `bytes` against the unique entry for `asset_name` in a `sha256sum`-style manifest
/// (`<hex>  <name>`, `<hex> *<name>`, `./<name>`, or `*./<name>` per line, matching `install.sh`).
fn verify_sha256(bytes: &[u8], manifest: &str, asset_name: &str) -> Result<()> {
    use sha2::{Digest, Sha256};

    let mut matched: Option<String> = None;
    for line in manifest.lines() {
        let mut parts = line.split_whitespace();
        let Some(hash) = parts.next() else {
            continue;
        };
        let Some(raw_name) = parts.next() else {
            continue;
        };
        let normalized = raw_name.strip_prefix('*').unwrap_or(raw_name);
        let normalized = normalized.strip_prefix("./").unwrap_or(normalized);
        if normalized != asset_name {
            continue;
        }
        if parts.next().is_some() {
            return Err(integrity_error_for(
                asset_name,
                "two whitespace-separated fields",
                "unexpected trailing field in SHA256SUMS",
            ));
        }
        if matched.is_some() {
            return Err(integrity_error_for(
                asset_name,
                "single SHA256SUMS entry",
                "duplicate entries in SHA256SUMS",
            ));
        }
        if hash.len() != 64 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
            let reason = if hash.len() == 64 {
                "non-hex characters".to_string()
            } else {
                format!("{} chars", hash.len())
            };
            return Err(integrity_error_for(asset_name, "64 hex characters", reason));
        }
        matched = Some(hash.to_ascii_lowercase());
    }

    let expected = matched.ok_or_else(|| {
        integrity_error_for(
            asset_name,
            "SHA256SUMS entry",
            format!("not listed in {CHECKSUM_MANIFEST}"),
        )
        .context(format!(
            "archive \"{asset_name}\" is not listed in {CHECKSUM_MANIFEST}"
        ))
    })?;

    let actual = hex::encode(Sha256::digest(bytes));
    if actual != expected {
        return Err(
            integrity_error_for(asset_name, &expected, actual).context(format!(
                "Checksum mismatch for \"{asset_name}\": download may be corrupted or tampered with"
            )),
        );
    }
    Ok(())
}

async fn download_and_unpack_core_async(
    client: &reqwest::Client,
    download_url: &str,
    manifest_url: &str,
    asset_name: &str,
) -> Result<Vec<u8>> {
    logger::info(&format!("Downloading update from {download_url}..."));
    let response = http_client::get_with_retry(client, download_url)
        .await
        .with_context(|| format!("failed to download release archive from {download_url}"))?;

    let bytes = read_limited_response(response, MAX_ARCHIVE_BYTES)
        .await
        .context("failed to read archive response bytes")?;

    let manifest_response = http_client::get_with_retry(client, manifest_url)
        .await
        .with_context(|| {
            format!(
                "failed to download checksum manifest from {manifest_url}; refusing to install an unverified binary"
            )
        })?;
    let manifest =
        String::from_utf8(read_limited_response(manifest_response, MAX_MANIFEST_BYTES).await?)
            .context("failed to read checksum manifest as utf-8")?;
    verify_sha256(&bytes, &manifest, asset_name)?;

    let binary_name = if env::consts::OS == "windows" {
        "justui.exe"
    } else {
        "justui"
    };

    let unpacked_bytes =
        unpack_binary_bytes(&bytes, binary_name).context("failed to unpack downloaded binary")?;

    validate_binary_executable(&unpacked_bytes)
        .context("validation of downloaded binary failed")?;

    Ok(unpacked_bytes)
}

async fn download_and_unpack_for_release_async(
    client: &reqwest::Client,
    download_url: &str,
    repo: &str,
    tag: &str,
) -> Result<Vec<u8>> {
    let parsed = validate_pinned_release_url(download_url, repo, tag, None)?;
    let asset_name = parsed
        .path()
        .rsplit('/')
        .next()
        .filter(|name| !name.is_empty())
        .with_context(|| format!("cannot derive archive name from url {download_url}"))?;
    let manifest_url = pinned_checksum_manifest_url(repo, tag)?;
    download_and_unpack_core_async(client, parsed.as_str(), &manifest_url, asset_name).await
}

fn execute_upgrade_for_release(
    client: &reqwest::Client,
    download_url: &str,
    repo: &str,
    tag: &str,
    clean_tag: &str,
) -> Result<()> {
    let unpacked_bytes = run_async_blocking(download_and_unpack_for_release_async(
        client,
        download_url,
        repo,
        tag,
    ))?;
    replace_current_executable(&unpacked_bytes)
        .context("failed to replace current executable with updated binary")?;

    logger::success(&format!(
        "Successfully upgraded JustUI CLI to v{clean_tag}!"
    ));
    Ok(())
}

/// Downloads, verifies, validates, and atomically installs an upgrade archive from GitHub Releases.
///
/// # Errors
/// Returns an error if URL pinning, download, checksum verification, unpacking, binary validation,
/// or executable replacement fails.
pub fn execute_upgrade(
    client: &reqwest::Client,
    download_url: &str,
    clean_tag: &str,
) -> Result<()> {
    let repo = get_repo_name()?;
    let tag = if clean_tag.starts_with('v') {
        clean_tag.to_string()
    } else {
        format!("v{clean_tag}")
    };
    execute_upgrade_for_release(client, download_url, &repo, &tag, clean_tag)
}

/// Downloads, verifies, validates, and replaces `target_path` for local loopback tests.
///
/// # Errors
/// Returns an error if downloading, checksum verification, unpacking, binary validation,
/// or executable replacement fails.
#[cfg(test)]
pub fn execute_upgrade_to_path(
    client: &reqwest::Client,
    download_url: &str,
    clean_tag: &str,
    target_path: &std::path::Path,
) -> Result<()> {
    let (manifest_url, asset_name) = checksum_manifest_location(download_url)?;
    let unpacked_bytes = run_async_blocking(download_and_unpack_core_async(
        client,
        download_url,
        &manifest_url,
        &asset_name,
    ))?;
    replace_executable_at_path(target_path, &unpacked_bytes)
        .context("failed to replace current executable with updated binary")?;

    logger::success(&format!(
        "Successfully upgraded JustUI CLI to v{clean_tag}!"
    ));
    Ok(())
}

fn fetch_and_plan_upgrade(
    current_version_str: &str,
    check_only: bool,
    force: bool,
) -> Result<(GitHubRelease, UpgradeAction)> {
    let pb = indicatif::ProgressBar::new_spinner();
    pb.set_message("Checking GitHub for latest release...");
    pb.enable_steady_tick(std::time::Duration::from_millis(100));

    let api_client = match build_api_client() {
        Ok(c) => c,
        Err(e) => {
            pb.finish_and_clear();
            return Err(e).context("failed to initialize http client");
        }
    };
    let release = match resolve_latest_version(&api_client) {
        Ok(rel) => {
            pb.finish_and_clear();
            rel
        }
        Err(e) => {
            pb.finish_and_clear();
            return Err(e).context("could not check for updates");
        }
    };
    let plan = plan_upgrade(current_version_str, &release, check_only, force)
        .context("failed to plan upgrade")?;
    Ok((release, plan))
}

fn log_available_update(current_version_str: &str, target_version: &str, release: &GitHubRelease) {
    logger::stdout("");
    logger::info(&format!(
        "New version available: v{current_version_str} -> v{target_version} ({})",
        release.html_url
    ));
    print_release_notes(release);
}

fn handle_upgrade_action(
    current_version_str: &str,
    release: &GitHubRelease,
    plan: UpgradeAction,
) -> Result<()> {
    match plan {
        UpgradeAction::AlreadyUpToDate => {
            logger::success("JustUI CLI is already up to date!");
        }
        UpgradeAction::InvalidVersion { raw_tag } => {
            anyhow::bail!("github release tag '{raw_tag}' is not valid semver");
        }
        UpgradeAction::CheckOnly { target_version } => {
            log_available_update(current_version_str, &target_version, release);
            logger::stdout("\nRun \"justui upgrade\" to download and install the latest version.");
        }
        UpgradeAction::NoMatchingAsset { target_version } => {
            log_available_update(current_version_str, &target_version, release);
            print_fallback_instructions();
            anyhow::bail!(
                "no pre-compiled binary asset matching target ({}-{}) found in release v{target_version}",
                env::consts::OS,
                env::consts::ARCH
            );
        }
        UpgradeAction::PerformDownload {
            download_url,
            target_version,
        } => {
            log_available_update(current_version_str, &target_version, release);
            if cfg!(test) {
                let _ = execute_upgrade;
                logger::info(&format!(
                    "Downloading update from {download_url} (skipped in test mode)..."
                ));
            } else {
                let repo = get_repo_name()?;
                let download_client = http_client::make_client()?;
                if let Err(e) = execute_upgrade_for_release(
                    &download_client,
                    &download_url,
                    &repo,
                    &release.tag_name,
                    &target_version,
                ) {
                    logger::warning(&format!("Failed to upgrade: {e}"));
                    print_fallback_instructions();
                    return Err(e);
                }
            }
        }
    }
    Ok(())
}

/// Checks for and optionally installs a newer `JustUI` CLI release.
///
/// # Errors
/// Returns an error if the local version is invalid, the target is unsupported, update checking
/// fails, the release metadata is invalid, or downloading/installing the upgrade fails.
pub fn run(check_only: bool, force: bool) -> Result<()> {
    let current_version_str = env!("CARGO_PKG_VERSION");
    let _current_version = Version::parse(current_version_str)
        .with_context(|| format!("failed to parse local version '{current_version_str}'"))?;

    logger::stdout(&format!(
        "Current JustUI CLI version: v{current_version_str}"
    ));

    if !check_only
        && let Err(e) = ensure_upgrade_target_supported(env::consts::OS, env::consts::ARCH)
    {
        logger::hint(
            "download the x86_64-pc-windows-msvc release archive from https://github.com/infinitedim/justui/releases/latest",
        );
        return Err(e);
    }

    if is_offline() {
        logger::info("Skipping update check (JUSTUI_OFFLINE is set).");
        return Ok(());
    }

    let (release, plan) = fetch_and_plan_upgrade(current_version_str, check_only, force)?;
    handle_upgrade_action(current_version_str, &release, plan)
}

fn print_release_notes(release: &GitHubRelease) {
    if let Some(ref body) = release.body
        && !body.is_empty()
    {
        logger::stdout("\nRelease Notes:");
        for line in body.lines().take(10) {
            logger::stdout(&format!("  {line}"));
        }
    }
}

pub fn print_fallback_instructions() {
    logger::stdout("\nYou can update manually using:");
    if cfg!(windows) {
        logger::stdout("  irm https://justui-dev.vercel.app/install.ps1 | iex");
    } else {
        logger::stdout("  curl -fsSL https://justui-dev.vercel.app/install.sh | sh");
    }
    logger::stdout(
        "  or download the release directly from https://github.com/infinitedim/justui/releases/latest",
    );
}

fn read_pe_offset(bytes: &[u8], dos_header_min_len: usize) -> Result<usize> {
    let Some(e_lfanew_slice) = bytes.get(0x3c..dos_header_min_len) else {
        return Err(integrity_error(
            "Windows PE header offset (e_lfanew)",
            "truncated DOS header",
        ));
    };
    let e_lfanew_array: [u8; 4] = e_lfanew_slice.try_into().map_err(|_| {
        integrity_error(
            "Windows PE header offset (e_lfanew)",
            "truncated DOS header",
        )
    })?;
    let e_lfanew_u32 = u32::from_le_bytes(e_lfanew_array);
    usize::try_from(e_lfanew_u32)
        .ok()
        .filter(|&offset| offset >= dos_header_min_len)
        .ok_or_else(|| integrity_error("PE header offset >= 0x40", format!("{e_lfanew_u32:#x}")))
}

fn validate_pe_amd64(bytes: &[u8]) -> Result<()> {
    const IMAGE_FILE_MACHINE_AMD64: u16 = 0x8664;
    const DOS_HEADER_MIN_LEN: usize = 0x40;
    const PE_HEADER_MIN_LEN: usize = 24;

    if bytes.len() < MIN_PE_BYTES {
        return Err(integrity_error(
            "PE executable >= 128 bytes",
            format!("{} bytes", bytes.len()),
        ));
    }
    if bytes.get(0..2) != Some(b"MZ".as_slice()) {
        return Err(integrity_error(
            "Windows PE executable (MZ)",
            "missing MZ header",
        ));
    }
    let pe_offset = read_pe_offset(bytes, DOS_HEADER_MIN_LEN)?;
    let pe_end = pe_offset.checked_add(PE_HEADER_MIN_LEN).ok_or_else(|| {
        integrity_error(
            "in-bounds PE/COFF header",
            format!("overflowing PE header offset {pe_offset:#x}"),
        )
    })?;
    let Some(pe_header) = bytes.get(pe_offset..pe_end) else {
        return Err(integrity_error(
            "24-byte PE/COFF header",
            "truncated PE/COFF header",
        ));
    };
    if pe_header.get(0..4) != Some(b"PE\0\0".as_slice()) {
        return Err(integrity_error(
            "PE\\0\\0 signature",
            "invalid PE signature",
        ));
    }
    let (Some(&m0), Some(&m1)) = (pe_header.get(4), pe_header.get(5)) else {
        return Err(integrity_error(
            "COFF Machine field",
            "truncated COFF Machine field",
        ));
    };
    let machine = u16::from_le_bytes([m0, m1]);
    if machine != IMAGE_FILE_MACHINE_AMD64 {
        return Err(integrity_error(
            "PE Machine 0x8664 (x86_64)",
            format!("PE Machine {machine:#x}"),
        ));
    }
    Ok(())
}

fn validate_elf_for_target(bytes: &[u8], target_arch: &str) -> Result<()> {
    const ELFCLASS64: u8 = 2;
    const ELFDATA2LSB: u8 = 1;
    const ET_EXEC: u16 = 2;
    const ET_DYN: u16 = 3;
    const EM_X86_64: u16 = 0x3e;
    const EM_AARCH64: u16 = 0xb7;

    if bytes.len() < MIN_ELF64_BYTES || bytes.get(0..4) != Some(b"\x7fELF".as_slice()) {
        return Err(integrity_error(
            "64-byte ELF64 executable header",
            "invalid or truncated ELF header",
        ));
    }
    if bytes[4] != ELFCLASS64 {
        return Err(integrity_error(
            "ELF EI_CLASS 2 (64-bit)",
            format!("EI_CLASS {}", bytes[4]),
        ));
    }
    if bytes[5] != ELFDATA2LSB {
        return Err(integrity_error(
            "ELF EI_DATA 1 (little-endian)",
            format!("EI_DATA {}", bytes[5]),
        ));
    }
    let e_type = u16::from_le_bytes([bytes[16], bytes[17]]);
    if e_type != ET_EXEC && e_type != ET_DYN {
        return Err(integrity_error(
            "ELF e_type ET_EXEC (2) or ET_DYN (3)",
            format!("e_type {e_type:#x}"),
        ));
    }
    let e_machine = u16::from_le_bytes([bytes[18], bytes[19]]);
    match target_arch {
        "x86_64" if e_machine != EM_X86_64 => Err(integrity_error(
            "ELF e_machine 0x3e (x86_64)",
            format!("e_machine {e_machine:#x}"),
        )),
        "aarch64" if e_machine != EM_AARCH64 => Err(integrity_error(
            "ELF e_machine 0xb7 (aarch64)",
            format!("e_machine {e_machine:#x}"),
        )),
        "x86_64" | "aarch64" => Ok(()),
        other => Err(integrity_error(
            "supported ELF target architecture",
            format!("unsupported target arch {other}"),
        )),
    }
}

fn expected_macho_cputype(target_arch: &str) -> Result<u32> {
    const CPU_TYPE_X86_64: u32 = 0x0100_0007;
    const CPU_TYPE_ARM64: u32 = 0x0100_000c;

    match target_arch {
        "x86_64" => Ok(CPU_TYPE_X86_64),
        "aarch64" => Ok(CPU_TYPE_ARM64),
        other => Err(integrity_error(
            "supported Mach-O target architecture",
            format!("unsupported target arch {other}"),
        )),
    }
}

fn validate_macho_thin64(bytes: &[u8], target_arch: &str) -> Result<()> {
    const MH_EXECUTE: u32 = 2;

    if bytes.len() < MIN_MACHO64_BYTES {
        return Err(integrity_error(
            "32-byte Mach-O 64-bit header",
            format!("{} bytes", bytes.len()),
        ));
    }
    if bytes.get(0..4) != Some(&[0xcf, 0xfa, 0xed, 0xfe]) {
        return Err(integrity_error(
            "Mach-O 64-bit little-endian magic (0xcffaedfe)",
            "invalid Mach-O magic",
        ));
    }
    let expected_cpu = expected_macho_cputype(target_arch)?;
    let cputype = u32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]);
    if cputype != expected_cpu {
        return Err(integrity_error(
            &format!("Mach-O cputype {expected_cpu:#x} ({target_arch})"),
            format!("cputype {cputype:#x}"),
        ));
    }
    let filetype = u32::from_le_bytes([bytes[12], bytes[13], bytes[14], bytes[15]]);
    if filetype != MH_EXECUTE {
        return Err(integrity_error(
            "Mach-O filetype MH_EXECUTE (2)",
            format!("filetype {filetype:#x}"),
        ));
    }
    Ok(())
}

fn read_be_u32(bytes: &[u8], offset: usize) -> Result<u32> {
    let slice = bytes
        .get(offset..offset + 4)
        .ok_or_else(|| integrity_error("4-byte fat header field", "truncated fat header"))?;
    let arr: [u8; 4] = slice
        .try_into()
        .map_err(|_| integrity_error("4-byte fat header field", "truncated fat header"))?;
    Ok(u32::from_be_bytes(arr))
}

fn read_be_u64(bytes: &[u8], offset: usize) -> Result<u64> {
    let slice = bytes
        .get(offset..offset + 8)
        .ok_or_else(|| integrity_error("8-byte fat64 header field", "truncated fat64 header"))?;
    let arr: [u8; 8] = slice
        .try_into()
        .map_err(|_| integrity_error("8-byte fat64 header field", "truncated fat64 header"))?;
    Ok(u64::from_be_bytes(arr))
}

fn validate_macho_fat(bytes: &[u8], target_arch: &str, is_fat64: bool) -> Result<()> {
    if bytes.len() < 8 {
        return Err(integrity_error("Mach-O fat header", "truncated fat header"));
    }
    let nfat_arch = read_be_u32(bytes, 4)?;
    // Java .class files share 0xcafebabe with major version (52+) in bytes 6..8.
    if nfat_arch == 0 || nfat_arch > MAX_FAT_ARCHES {
        return Err(integrity_error(
            "Mach-O fat header with 1..=20 architectures",
            format!("nfat_arch {nfat_arch}"),
        ));
    }
    let entry_size = if is_fat64 { 32usize } else { 20usize };
    let header_end = usize::try_from(nfat_arch)
        .ok()
        .and_then(|count| count.checked_mul(entry_size))
        .and_then(|len| 8usize.checked_add(len))
        .filter(|&end| end <= bytes.len())
        .ok_or_else(|| integrity_error("in-bounds Mach-O fat arch table", "truncated table"))?;

    let expected_cpu = expected_macho_cputype(target_arch)?;
    let mut matched = false;
    for index in 0..nfat_arch as usize {
        let off = 8 + index * entry_size;
        let cputype = read_be_u32(bytes, off)?;
        let (slice_offset, slice_size) = if is_fat64 {
            (read_be_u64(bytes, off + 8)?, read_be_u64(bytes, off + 16)?)
        } else {
            (
                u64::from(read_be_u32(bytes, off + 8)?),
                u64::from(read_be_u32(bytes, off + 12)?),
            )
        };
        let slice_end = slice_offset
            .checked_add(slice_size)
            .filter(|&end| {
                slice_offset >= header_end as u64
                    && slice_size >= MIN_MACHO64_BYTES as u64
                    && end <= bytes.len() as u64
            })
            .ok_or_else(|| integrity_error("in-bounds Mach-O fat slice", "invalid slice bounds"))?;
        if cputype == expected_cpu {
            let start = usize::try_from(slice_offset)
                .map_err(|_| integrity_error("in-bounds Mach-O fat slice", "offset overflow"))?;
            let end = usize::try_from(slice_end)
                .map_err(|_| integrity_error("in-bounds Mach-O fat slice", "end overflow"))?;
            validate_macho_thin64(&bytes[start..end], target_arch)?;
            matched = true;
        }
    }
    if !matched {
        return Err(integrity_error(
            &format!("Mach-O fat slice for {target_arch} ({expected_cpu:#x})"),
            "no matching architecture slice",
        ));
    }
    Ok(())
}

fn validate_macho_for_target(bytes: &[u8], target_arch: &str) -> Result<()> {
    let Some(magic) = bytes.get(0..4) else {
        return Err(integrity_error(
            "Mach-O executable",
            "truncated Mach-O header",
        ));
    };
    match magic {
        [0xcf, 0xfa, 0xed, 0xfe] => validate_macho_thin64(bytes, target_arch),
        [0xca, 0xfe, 0xba, 0xbe] => validate_macho_fat(bytes, target_arch, false),
        [0xca, 0xfe, 0xba, 0xbf] => validate_macho_fat(bytes, target_arch, true),
        _ => Err(integrity_error(
            "64-bit little-endian Mach-O or fat header",
            "invalid Mach-O magic",
        )),
    }
}

fn validate_binary_executable(bytes: &[u8]) -> Result<()> {
    if bytes.is_empty() {
        return Err(integrity_error("non-empty executable", "0 bytes"));
    }

    match env::consts::OS {
        "linux" => validate_elf_for_target(bytes, env::consts::ARCH),
        "windows" => validate_pe_amd64(bytes),
        "macos" => validate_macho_for_target(bytes, env::consts::ARCH),
        other => Err(integrity_error(
            "supported target operating system",
            format!("unsupported os {other}"),
        )),
    }
}

fn unpack_binary_bytes(bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    if bytes.len() >= 2 && bytes[0] == 0x1f && bytes[1] == 0x8b {
        return extract_binary_from_tar_gz(bytes, binary_name);
    }
    if bytes.len() >= 4 && &bytes[0..4] == b"PK\x03\x04" {
        return extract_binary_from_zip(bytes, binary_name);
    }
    Ok(bytes.to_vec())
}

fn is_matching_archive_binary(entry_name: &str, clean_binary_name: &str) -> bool {
    if entry_name.is_empty()
        || entry_name.contains('\0')
        || entry_name.contains('\\')
        || entry_name.contains(':')
        || entry_name.starts_with('/')
    {
        return false;
    }
    let normalized = entry_name.strip_prefix("./").unwrap_or(entry_name);
    if normalized.is_empty() || normalized.ends_with('/') {
        return false;
    }
    let mut last = "";
    for segment in normalized.split('/') {
        if segment.is_empty() || segment == "." || segment == ".." {
            return false;
        }
        last = segment;
    }
    last == clean_binary_name
}

fn read_nul_terminated_str(slice: &[u8]) -> Result<&str> {
    let end = slice.iter().position(|&b| b == 0).unwrap_or(slice.len());
    std::str::from_utf8(&slice[..end]).context("non-utf8 field in tar header")
}

fn parse_tar_octal_size(slice: &[u8]) -> Result<usize> {
    if slice.first().is_some_and(|b| b & 0x80 != 0) {
        anyhow::bail!("unsupported binary size encoding in tar header");
    }
    let end = slice.iter().position(|&b| b == 0).unwrap_or(slice.len());
    let trimmed = std::str::from_utf8(&slice[..end])
        .context("non-utf8 size field in tar header")?
        .trim();
    if trimmed.is_empty() || !trimmed.bytes().all(|b| (b'0'..=b'7').contains(&b)) {
        anyhow::bail!("invalid octal size in tar header");
    }
    usize::from_str_radix(trimmed, 8).context("tar entry size overflow")
}

fn parse_tar_header(header: &[u8; 512]) -> Result<(String, usize, u8)> {
    let base_name = read_nul_terminated_str(&header[0..100])?;
    let is_ustar = header[257..263] == *b"ustar\0" || header[257..263] == *b"ustar ";
    let full_name = if is_ustar {
        let prefix = read_nul_terminated_str(&header[345..500])?;
        if prefix.is_empty() {
            base_name.to_string()
        } else {
            format!("{prefix}/{base_name}")
        }
    } else {
        base_name.to_string()
    };
    let size = parse_tar_octal_size(&header[124..136])?;
    Ok((full_name, size, header[156]))
}

fn read_tar_header(reader: &mut impl std::io::Read) -> Result<Option<[u8; 512]>> {
    let mut header = [0u8; 512];
    let mut filled = 0;
    while filled < header.len() {
        let n = reader
            .read(&mut header[filled..])
            .context("failed to read tar header")?;
        if n == 0 {
            if filled == 0 {
                return Ok(None);
            }
            anyhow::bail!("truncated tar header");
        }
        filled += n;
    }
    Ok(Some(header))
}

fn skip_exact(reader: &mut impl std::io::Read, mut remaining: u64) -> Result<()> {
    let mut buf = [0u8; 8192];
    while remaining > 0 {
        let to_read = usize::try_from(remaining.min(buf.len() as u64)).unwrap_or(buf.len());
        let n = reader
            .read(&mut buf[..to_read])
            .context("failed to skip tar entry")?;
        if n == 0 {
            anyhow::bail!("corrupted tar archive entry size");
        }
        remaining -= n as u64;
    }
    Ok(())
}

fn extract_binary_from_tar_gz(gz_bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    use flate2::read::GzDecoder;
    use std::io::Read;

    let clean_binary_name = std::path::Path::new(binary_name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(binary_name);
    let mut gz = GzDecoder::new(gz_bytes);
    let mut total_read = 0u64;
    let mut entries = 0usize;
    let mut binary = None;

    while let Some(header) = read_tar_header(&mut gz)? {
        total_read = total_read
            .checked_add(512)
            .filter(|&t| t <= MAX_EXTRACTED_BYTES)
            .context("archive extraction size limit exceeded")?;
        if header.iter().all(|&b| b == 0) {
            break;
        }
        entries += 1;
        if entries > MAX_ARCHIVE_ENTRIES {
            anyhow::bail!("archive entry limit exceeded");
        }
        let (name, size, typeflag) = parse_tar_header(&header)?;
        let padded = size
            .div_ceil(512)
            .checked_mul(512)
            .context("corrupted tar archive entry size")?;
        total_read = total_read
            .checked_add(padded as u64)
            .filter(|&t| t <= MAX_EXTRACTED_BYTES)
            .context("archive extraction size limit exceeded")?;

        if is_matching_archive_binary(&name, clean_binary_name) {
            if typeflag != b'0' && typeflag != b'\0' {
                anyhow::bail!("refusing non-regular tar entry '{name}' (typeflag {typeflag:#x})");
            }
            if binary.is_some() {
                anyhow::bail!("duplicate binary in archive");
            }
            let mut bytes = Vec::with_capacity(size.min(1024 * 1024));
            (&mut gz)
                .take(size as u64)
                .read_to_end(&mut bytes)
                .context("failed to read tar entry payload")?;
            if bytes.len() != size {
                anyhow::bail!("corrupted tar archive entry size");
            }
            skip_exact(&mut gz, (padded - size) as u64)?;
            binary = Some(bytes);
        } else {
            skip_exact(&mut gz, padded as u64)?;
        }
    }

    binary.with_context(|| format!("binary '{binary_name}' not found inside tar archive"))
}

fn is_zip_symlink(entry: &zip::read::ZipFile<'_, std::io::Cursor<&[u8]>>) -> bool {
    entry
        .unix_mode()
        .is_some_and(|mode| (mode & 0o170_000) == 0o120_000)
}

fn extract_binary_from_zip(zip_bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    use std::io::Read;

    let clean_binary_name = std::path::Path::new(binary_name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(binary_name);
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(zip_bytes))?;
    if archive.len() > MAX_ARCHIVE_ENTRIES {
        anyhow::bail!("archive entry limit exceeded");
    }
    let mut total = 0u64;
    let mut binary = None;
    for index in 0..archive.len() {
        let entry = archive.by_index(index)?;
        total = total
            .checked_add(entry.size())
            .context("archive size overflow")?;
        if total > MAX_EXTRACTED_BYTES {
            anyhow::bail!("archive extraction size limit exceeded");
        }
        let name = entry.name()?;
        if is_matching_archive_binary(&name, clean_binary_name) {
            if !entry.is_file() || is_zip_symlink(&entry) {
                anyhow::bail!("refusing non-regular zip entry '{name}'");
            }
            if binary.is_some() {
                anyhow::bail!("duplicate binary in archive");
            }
            let mut bytes = Vec::new();
            entry
                .take(MAX_EXTRACTED_BYTES + 1)
                .read_to_end(&mut bytes)?;
            if bytes.len() as u64 > MAX_EXTRACTED_BYTES {
                anyhow::bail!("archive extraction size limit exceeded");
            }
            binary = Some(bytes);
        }
    }
    binary.with_context(|| format!("binary '{binary_name}' not found inside zip archive"))
}

fn replace_current_executable(new_bytes: &[u8]) -> Result<()> {
    let current_exe = env::current_exe().context("failed to get current executable path")?;
    replace_executable_at_path(&current_exe, new_bytes)
}

fn replace_executable_at_path(current_exe: &std::path::Path, new_bytes: &[u8]) -> Result<()> {
    replace_executable_at(current_exe, new_bytes)
}

#[cfg(any(windows, test))]
fn windows_old_exe_path(
    current_exe: &std::path::Path,
    pid: u32,
    attempt: u32,
) -> std::path::PathBuf {
    let parent = current_exe
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| std::path::Path::new("."));
    let mut name = current_exe.file_name().map_or_else(
        || std::ffi::OsString::from("justui.exe"),
        std::ffi::OsStr::to_os_string,
    );
    if attempt == 0 {
        name.push(format!(".{pid}.old"));
    } else {
        name.push(format!(".{pid}.{attempt}.old"));
    }
    parent.join(name)
}

#[cfg(windows)]
fn is_symlink_or_reparse(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
    meta.file_type().is_symlink() || (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0
}

#[cfg(windows)]
fn pick_safe_old_exe_path(current_exe: &std::path::Path) -> Result<std::path::PathBuf> {
    let pid = std::process::id();
    for attempt in 0..64 {
        let candidate = windows_old_exe_path(current_exe, pid, attempt);
        match fs::symlink_metadata(&candidate) {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(candidate),
            Ok(meta) if is_symlink_or_reparse(&meta) => {
                anyhow::bail!(
                    "refusing to touch symlink or reparse point '{}'",
                    candidate.display()
                );
            }
            Ok(_) => continue,
            Err(e) => {
                return Err(e)
                    .with_context(|| format!("inspecting backup path '{}'", candidate.display()));
            }
        }
    }
    anyhow::bail!("could not allocate unique backup path next to executable")
}

fn replace_executable_at(current_exe: &std::path::Path, new_bytes: &[u8]) -> Result<()> {
    use std::io::Write;

    let parent = current_exe
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| std::path::Path::new("."));
    let mut temp_exe =
        tempfile::NamedTempFile::new_in(parent).context("failed to create temporary binary")?;
    temp_exe
        .write_all(new_bytes)
        .context("failed to write temporary binary")?;
    temp_exe
        .flush()
        .context("failed to flush temporary binary")?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let perms = match fs::symlink_metadata(current_exe) {
            Ok(meta) if !meta.file_type().is_symlink() => meta.permissions(),
            _ => fs::Permissions::from_mode(0o755),
        };
        temp_exe
            .as_file()
            .set_permissions(perms)
            .context("failed to set temporary binary permissions")?;
        temp_exe
            .as_file()
            .sync_all()
            .context("failed to sync temporary binary")?;
        temp_exe
            .persist(current_exe)
            .map_err(|e| e.error)
            .context("failed to atomically replace binary")?;
    }

    #[cfg(windows)]
    {
        temp_exe
            .as_file()
            .sync_all()
            .context("failed to sync temporary binary")?;
        let old_exe = pick_safe_old_exe_path(current_exe)?;
        fs::rename(current_exe, &old_exe).context("failed to rename running executable to .old")?;
        if let Err(e) = temp_exe.persist(current_exe) {
            // Best-effort rollback of the original binary; return the persist error.
            let _ = fs::rename(&old_exe, current_exe);
            return Err(e.error).context("failed to place new binary into executable path");
        }
        // On Windows the running old binary may remain locked until process exit.
        let _ = fs::remove_file(&old_exe);
    }

    Ok(())
}

#[cfg(test)]
#[path = "upgrade_tests.rs"]
mod tests;
