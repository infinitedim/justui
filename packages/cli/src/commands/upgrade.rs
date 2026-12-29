#![expect(
    clippy::case_sensitive_file_extension_comparisons,
    clippy::missing_errors_doc,
    reason = "legacy: fix when touched"
)]

use anyhow::{Context, Result};
use regex::Regex;
use semver::Version;
use serde::Deserialize;
use std::env;
use std::fs;
use std::sync::LazyLock;

use crate::utils::{http_client, logger};

static REPO_NAME_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
        .expect("invariant: repo name regex literal is valid")
});

const MAX_ARCHIVE_BYTES: usize = 64 * 1024 * 1024;
const MAX_MANIFEST_BYTES: usize = 1024 * 1024;
const MAX_EXTRACTED_BYTES: u64 = 128 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES: usize = 1024;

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

const VERSION_CHECK_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(10);

use crate::registry::is_offline;
#[cfg(test)]
use crate::registry::is_offline_value;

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

pub fn parse_tag_from_location(location: &str) -> Option<String> {
    let after_tag = location
        .rfind("/tag/")
        .map(|idx| &location[idx + 5..])
        .or_else(|| location.rfind("tag/").map(|idx| &location[idx + 4..]))?;
    let clean = after_tag.split('?').next().unwrap_or(after_tag);
    let clean = clean.split('#').next().unwrap_or(clean);
    let clean = clean.trim_matches('/');
    if clean.is_empty() {
        None
    } else {
        Some(clean.to_string())
    }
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

    let tag = parse_tag_from_location(loc_header)?;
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
        return Ok(None);
    };
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        anyhow::bail!("No releases found on GitHub repository yet.");
    }
    if resp.status().is_success() {
        return Ok(resp.json::<GitHubRelease>().await.ok());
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
        .context("Could not connect to GitHub API to check for updates")?;
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        anyhow::bail!("No releases found on GitHub repository yet.");
    }
    if !resp.status().is_success() {
        anyhow::bail!("GitHub API returned HTTP status {}", resp.status());
    }
    resp.json::<GitHubRelease>()
        .await
        .context("Failed to parse GitHub release data")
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

pub fn resolve_latest_version(client: &reqwest::Client) -> Result<GitHubRelease> {
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        tokio::task::block_in_place(|| handle.block_on(resolve_latest_version_async(client)))
    } else {
        tokio::runtime::Runtime::new()?.block_on(resolve_latest_version_async(client))
    }
}

pub fn plan_upgrade(
    current_version_str: &str,
    release: &GitHubRelease,
    check_only: bool,
    force: bool,
) -> Result<UpgradeAction> {
    plan_upgrade_for_target(
        current_version_str,
        release,
        check_only,
        force,
        env::consts::OS,
        env::consts::ARCH,
    )
}

fn find_matching_asset<'a>(
    release: &'a GitHubRelease,
    target_os: &str,
    target_arch: &str,
    target_triple: &str,
) -> Option<&'a GitHubAsset> {
    release.assets.iter().find(|a| {
        let name = a.name.to_lowercase();
        if name.ends_with(".sha256")
            || name.ends_with(".sha512")
            || name.ends_with(".sig")
            || name.ends_with(".asc")
            || name.ends_with(".txt")
            || name.ends_with(".md5")
        {
            return false;
        }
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

fn plan_upgrade_for_target(
    current_version_str: &str,
    release: &GitHubRelease,
    check_only: bool,
    force: bool,
    target_os: &str,
    target_arch: &str,
) -> Result<UpgradeAction> {
    let current_version = Version::parse(current_version_str)
        .with_context(|| format!("Failed to parse local version '{current_version_str}'"))?;
    let clean_tag = release.tag_name.trim_start_matches('v');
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

/// File name of the checksum manifest published next to every release archive
/// (see `.github/workflows/release.yaml` and `install/install.sh`).
const CHECKSUM_MANIFEST: &str = "SHA256SUMS";

/// Derives the `SHA256SUMS` URL and the archive file name from an archive URL.
/// Release assets live in one directory, so the manifest is a sibling of the archive.
fn checksum_manifest_location(download_url: &str) -> Result<(String, String)> {
    let without_query = download_url
        .split(['?', '#'])
        .next()
        .unwrap_or(download_url);
    let (base, asset_name) = without_query
        .rsplit_once('/')
        .filter(|(_, name)| !name.is_empty())
        .with_context(|| format!("Cannot derive archive name from URL {download_url}"))?;
    Ok((
        format!("{base}/{CHECKSUM_MANIFEST}"),
        asset_name.to_string(),
    ))
}

/// Verifies `bytes` against the entry for `asset_name` in a `sha256sum`-style manifest
/// (`<hex>  <name>`, `<hex> *<name>` or `./<name>` per line, matching `install.sh`).
fn verify_sha256(bytes: &[u8], manifest: &str, asset_name: &str) -> Result<()> {
    use sha2::{Digest, Sha256};

    let expected = manifest
        .lines()
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let hash = parts.next()?;
            let name = parts.next()?.trim_start_matches('*');
            let name = name.strip_prefix("./").unwrap_or(name);
            Some((hash, name))
        })
        .find(|(_, name)| *name == asset_name)
        .map(|(hash, _)| hash.to_ascii_lowercase())
        .with_context(|| {
            format!(
                "Archive \"{asset_name}\" is not listed in {CHECKSUM_MANIFEST}. Refusing to install an unverified binary."
            )
        })?;

    let actual = hex::encode(Sha256::digest(bytes));
    if actual != expected {
        anyhow::bail!(
            "Checksum mismatch for \"{asset_name}\": expected {expected}, got {actual}. The download may be corrupted or tampered with."
        );
    }
    Ok(())
}

async fn download_and_unpack_async(
    client: &reqwest::Client,
    download_url: &str,
) -> Result<Vec<u8>> {
    logger::info(&format!("Downloading update from {download_url}..."));
    let response = client
        .get(download_url)
        .send()
        .await
        .with_context(|| format!("Failed to download release archive from {download_url}"))?;

    if !response.status().is_success() {
        anyhow::bail!(
            "Failed to download release archive: HTTP status {}",
            response.status()
        );
    }

    let bytes = read_limited_response(response, MAX_ARCHIVE_BYTES)
        .await
        .context("Failed to read response bytes")?;

    let (manifest_url, asset_name) = checksum_manifest_location(download_url)?;
    let manifest_response = client
        .get(&manifest_url)
        .header(reqwest::header::USER_AGENT, "justui-cli")
        .send()
        .await
        .with_context(|| format!("Failed to download checksum manifest from {manifest_url}"))?;
    if !manifest_response.status().is_success() {
        anyhow::bail!(
            "Failed to download checksum manifest {}: HTTP status {}. Refusing to install an unverified binary.",
            manifest_url,
            manifest_response.status()
        );
    }
    let manifest =
        String::from_utf8(read_limited_response(manifest_response, MAX_MANIFEST_BYTES).await?)
            .context("Failed to read checksum manifest")?;
    verify_sha256(&bytes, &manifest, &asset_name)?;

    let binary_name = if env::consts::OS == "windows" {
        "justui.exe"
    } else {
        "justui"
    };

    let unpacked_bytes =
        unpack_binary_bytes(&bytes, binary_name).context("Failed to unpack downloaded binary")?;

    validate_binary_executable(&unpacked_bytes)
        .context("Validation of downloaded binary failed")?;

    Ok(unpacked_bytes)
}

fn download_and_unpack(client: &reqwest::Client, download_url: &str) -> Result<Vec<u8>> {
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        tokio::task::block_in_place(|| {
            handle.block_on(download_and_unpack_async(client, download_url))
        })
    } else {
        tokio::runtime::Runtime::new()?.block_on(download_and_unpack_async(client, download_url))
    }
}

pub fn execute_upgrade(
    client: &reqwest::Client,
    download_url: &str,
    clean_tag: &str,
) -> Result<()> {
    let unpacked_bytes = download_and_unpack(client, download_url)?;
    replace_current_executable(&unpacked_bytes)
        .context("Failed to replace current executable with updated binary")?;

    logger::success(&format!(
        "Successfully upgraded JustUI CLI to v{clean_tag}!"
    ));

    Ok(())
}

#[cfg(test)]
pub fn execute_upgrade_to_path(
    client: &reqwest::Client,
    download_url: &str,
    clean_tag: &str,
    target_path: &std::path::Path,
) -> Result<()> {
    let unpacked_bytes = download_and_unpack(client, download_url)?;
    replace_executable_at_path(target_path, &unpacked_bytes)
        .context("Failed to replace current executable with updated binary")?;

    logger::success(&format!(
        "Successfully upgraded JustUI CLI to v{clean_tag}!"
    ));

    Ok(())
}

fn fetch_and_plan_upgrade(
    current_version_str: &str,
    check_only: bool,
    force: bool,
) -> Option<(GitHubRelease, UpgradeAction)> {
    let pb = indicatif::ProgressBar::new_spinner();
    pb.set_message("Checking GitHub for latest release...");
    pb.enable_steady_tick(std::time::Duration::from_millis(100));

    let api_client = match build_api_client() {
        Ok(c) => c,
        Err(e) => {
            pb.finish_and_clear();
            logger::warning(&format!("Failed to initialize HTTP client: {e}"));
            return None;
        }
    };
    let release = match resolve_latest_version(&api_client) {
        Ok(rel) => {
            pb.finish_and_clear();
            rel
        }
        Err(e) => {
            pb.finish_and_clear();
            logger::warning(&format!("Could not check for updates: {e}"));
            return None;
        }
    };
    let plan = match plan_upgrade(current_version_str, &release, check_only, force) {
        Ok(p) => p,
        Err(e) => {
            logger::warning(&format!("Failed to plan upgrade: {e}"));
            return None;
        }
    };
    Some((release, plan))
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
            logger::warning(&format!(
                "GitHub release tag '{raw_tag}' is not a valid semver."
            ));
        }
        UpgradeAction::CheckOnly { target_version } => {
            logger::stdout("");
            logger::info(&format!(
                "New version available: v{current_version_str} -> v{target_version} ({})",
                release.html_url
            ));
            print_release_notes(release);
            logger::stdout("\nRun \"justui upgrade\" to download and install the latest version.");
        }
        UpgradeAction::NoMatchingAsset { target_version } => {
            logger::stdout("");
            logger::info(&format!(
                "New version available: v{current_version_str} -> v{target_version} ({})",
                release.html_url
            ));
            print_release_notes(release);
            logger::warning(&format!(
                "No pre-compiled binary asset matching target ({}-{}) found in release.",
                env::consts::OS,
                env::consts::ARCH
            ));
            print_fallback_instructions();
        }
        UpgradeAction::PerformDownload {
            download_url,
            target_version,
        } => {
            logger::stdout("");
            logger::info(&format!(
                "New version available: v{current_version_str} -> v{target_version} ({})",
                release.html_url
            ));
            print_release_notes(release);
            if cfg!(test) {
                let _ = execute_upgrade;
                logger::info(&format!(
                    "Downloading update from {download_url} (skipped in test mode)..."
                ));
            } else {
                let download_client = http_client::make_client()?;
                if let Err(e) = execute_upgrade(&download_client, &download_url, &target_version) {
                    logger::warning(&format!("Failed to upgrade: {e}"));
                    print_fallback_instructions();
                    return Err(e);
                }
            }
        }
    }
    Ok(())
}

pub fn run(check_only: bool, force: bool) -> Result<()> {
    let current_version_str = env!("CARGO_PKG_VERSION");
    let _current_version = Version::parse(current_version_str)
        .with_context(|| format!("Failed to parse local version '{current_version_str}'"))?;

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

    let Some((release, plan)) = fetch_and_plan_upgrade(current_version_str, check_only, force)
    else {
        return Ok(());
    };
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
    logger::stdout("  curl -fsSL https://justui-dev.vercel.app/install.sh | sh");
    logger::stdout(
        "  or download the release directly from https://github.com/infinitedim/justui/releases/latest",
    );
}

fn integrity_error(expected: &str, actual: impl Into<String>) -> anyhow::Error {
    anyhow::Error::new(crate::errors::CliError::Integrity {
        target: "downloaded binary".to_string(),
        expected: expected.to_string(),
        actual: actual.into(),
    })
}

fn validate_pe_amd64(bytes: &[u8]) -> Result<()> {
    const IMAGE_FILE_MACHINE_AMD64: u16 = 0x8664;
    const DOS_HEADER_MIN_LEN: usize = 0x40;
    const PE_HEADER_MIN_LEN: usize = 24; // 4-byte "PE\0\0" signature + 20-byte COFF header

    if bytes.get(0..2) != Some(b"MZ".as_slice()) {
        return Err(integrity_error(
            "Windows PE executable (MZ)",
            "missing MZ header",
        ));
    }
    let Some(e_lfanew_slice) = bytes.get(0x3c..DOS_HEADER_MIN_LEN) else {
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
    let pe_offset = usize::try_from(e_lfanew_u32)
        .ok()
        .filter(|&offset| offset >= DOS_HEADER_MIN_LEN)
        .ok_or_else(|| integrity_error("PE header offset >= 0x40", format!("{e_lfanew_u32:#x}")))?;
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

fn validate_binary_executable(bytes: &[u8]) -> Result<()> {
    if bytes.is_empty() {
        return Err(integrity_error("non-empty executable", "0 bytes"));
    }

    let target_os = env::consts::OS;
    let target_arch = env::consts::ARCH;

    if target_os == "linux" {
        if bytes.len() < 20 || &bytes[0..4] != b"\x7fELF" {
            return Err(integrity_error(
                "ELF executable",
                "invalid or truncated ELF header",
            ));
        }
        let e_machine = u16::from_le_bytes([bytes[18], bytes[19]]);
        match target_arch {
            "x86_64" if e_machine != 0x3e => {
                return Err(integrity_error(
                    "ELF e_machine 0x3e (x86_64)",
                    format!("e_machine {e_machine:#x}"),
                ));
            }
            "aarch64" if e_machine != 0xb7 => {
                return Err(integrity_error(
                    "ELF e_machine 0xb7 (aarch64)",
                    format!("e_machine {e_machine:#x}"),
                ));
            }
            _ => {}
        }
    } else if target_os == "windows" {
        validate_pe_amd64(bytes)?;
    } else if target_os == "macos" {
        if bytes.len() < 4 {
            return Err(integrity_error(
                "Mach-O executable",
                "truncated Mach-O header",
            ));
        }
        let magic = &bytes[0..4];
        let is_macho = magic == [0xfe, 0xed, 0xfa, 0xce]
            || magic == [0xce, 0xfa, 0xed, 0xfe]
            || magic == [0xfe, 0xed, 0xfa, 0xcf]
            || magic == [0xcf, 0xfa, 0xed, 0xfe]
            || magic == [0xca, 0xfe, 0xba, 0xbe]
            || magic == [0xbe, 0xba, 0xfe, 0xca]
            || magic == [0xca, 0xfe, 0xba, 0xbf];
        if !is_macho {
            return Err(integrity_error("Mach-O executable", "invalid Mach-O magic"));
        }
    }

    Ok(())
}

fn unpack_binary_bytes(bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    // Check for GZIP magic header (0x1f, 0x8b)
    if bytes.len() >= 2 && bytes[0] == 0x1f && bytes[1] == 0x8b {
        return extract_binary_from_tar_gz(bytes, binary_name);
    }

    // Check for ZIP magic header ('P', 'K', 0x03, 0x04)
    if bytes.len() >= 4 && &bytes[0..4] == b"PK\x03\x04" {
        return extract_binary_from_zip(bytes, binary_name);
    }

    // Uncompressed raw binary
    Ok(bytes.to_vec())
}

fn parse_tar_header(header: &[u8]) -> (&str, usize) {
    let name = std::str::from_utf8(&header[0..100])
        .unwrap_or("")
        .trim_matches('\0')
        .trim();
    let size_str = std::str::from_utf8(&header[124..136])
        .unwrap_or("")
        .trim_matches('\0')
        .trim();
    let size = usize::from_str_radix(size_str, 8).unwrap_or(0);
    (name, size)
}

fn extract_binary_from_tar_gz(gz_bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    use flate2::read::GzDecoder;
    use std::io::Read;

    let gz = GzDecoder::new(gz_bytes);
    let mut decompressed = Vec::new();
    gz.take(MAX_EXTRACTED_BYTES + 1)
        .read_to_end(&mut decompressed)
        .context("Failed to decompress gzip archive")?;
    if decompressed.len() as u64 > MAX_EXTRACTED_BYTES {
        anyhow::bail!("archive extraction size limit exceeded");
    }

    let clean_binary_name = std::path::Path::new(binary_name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(binary_name);
    let mut cursor = 0;
    let mut entries = 0;
    let mut binary = None;
    while cursor + 512 <= decompressed.len() {
        let header = &decompressed[cursor..cursor + 512];
        if header.iter().all(|&b| b == 0) {
            break;
        }
        entries += 1;
        if entries > MAX_ARCHIVE_ENTRIES {
            anyhow::bail!("archive entry limit exceeded");
        }
        let (name, size) = parse_tar_header(header);
        cursor += 512;
        let filename = std::path::Path::new(name)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("");
        if filename == clean_binary_name || filename == binary_name {
            let Some(end) = cursor
                .checked_add(size)
                .filter(|end| *end <= decompressed.len())
            else {
                anyhow::bail!("Corrupted tar archive entry size");
            };
            if binary.is_some() {
                anyhow::bail!("duplicate binary in archive");
            }
            binary = Some(decompressed[cursor..end].to_vec());
        }
        cursor = size
            .div_ceil(512)
            .checked_mul(512)
            .and_then(|len| cursor.checked_add(len))
            .filter(|&next| next <= decompressed.len())
            .context("Corrupted tar archive entry size")?;
    }

    binary.with_context(|| format!("Binary '{binary_name}' not found inside tar archive"))
}

fn extract_binary_from_zip(zip_bytes: &[u8], binary_name: &str) -> Result<Vec<u8>> {
    use std::io::Read;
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
        if entry.name()? == binary_name && entry.is_file() {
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
    binary.with_context(|| format!("Binary '{binary_name}' not found inside zip archive"))
}

fn replace_current_executable(new_bytes: &[u8]) -> Result<()> {
    let current_exe = env::current_exe().context("Failed to get current executable path")?;
    replace_executable_at_path(&current_exe, new_bytes)
}

fn replace_executable_at_path(current_exe: &std::path::Path, new_bytes: &[u8]) -> Result<()> {
    replace_executable_at(current_exe, new_bytes)
}

fn replace_executable_at(current_exe: &std::path::Path, new_bytes: &[u8]) -> Result<()> {
    use std::io::Write;

    let parent = current_exe
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| std::path::Path::new("."));
    let mut temp_exe =
        tempfile::NamedTempFile::new_in(parent).context("Failed to create temporary binary")?;
    temp_exe
        .write_all(new_bytes)
        .context("Failed to write temporary binary")?;
    temp_exe
        .flush()
        .context("Failed to flush temporary binary")?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let perms = fs::Permissions::from_mode(0o755);
        temp_exe
            .as_file()
            .set_permissions(perms)
            .context("Failed to set temporary binary permissions")?;
    }

    #[cfg(windows)]
    {
        let old_exe = current_exe.with_extension("old");
        if old_exe.exists() {
            let _ = fs::remove_file(&old_exe);
        }
        fs::rename(current_exe, &old_exe).context("Failed to rename running executable to .old")?;

        if let Err(e) = temp_exe.persist(current_exe) {
            let _ = fs::rename(&old_exe, current_exe);
            return Err(e).context("Failed to place new binary into executable path");
        }

        let _ = fs::remove_file(&old_exe);
    }

    #[cfg(not(windows))]
    {
        let old_exe = current_exe.with_extension("old");
        let _ = fs::remove_file(&old_exe);
        if current_exe.exists() {
            let _ = fs::rename(current_exe, &old_exe);
        }
        if let Err(e) = temp_exe.persist(current_exe) {
            if old_exe.exists() {
                let _ = fs::rename(&old_exe, current_exe);
            }
            return Err(e).context("Failed to replace binary");
        }
        let _ = fs::remove_file(&old_exe);
    }

    Ok(())
}

#[cfg(test)]
#[path = "upgrade_tests.rs"]
mod tests;
