//! Centralized HTTP client and network communication helpers.
//!
//! # Invariants
//! - Connect timeout is fixed to 5s.
//! - Total timeout is 15s default, overridable by `JUSTUI_HTTP_TIMEOUT`.
//! - `User-Agent: justui/<version>` is strictly enforced.
//! - Non-localhost plain HTTP URLs are rejected.
//! - GET retries with exponential backoff on connect errors, timeouts, and 5xx only.

use std::time::Duration;
use thiserror::Error;

/// Environment variable for HTTP timeout override.
pub const JUSTUI_HTTP_TIMEOUT_ENV: &str = "JUSTUI_HTTP_TIMEOUT";

const DEFAULT_HTTP_TIMEOUT_SECS: u64 = 15;
const CONNECT_TIMEOUT_SECS: u64 = 5;
const MAX_RETRIES: usize = 3;
const MAX_REDIRECTS: usize = 10;

/// Errors arising from HTTP operations.
#[derive(Debug, Error)]
pub enum HttpClientError {
    /// Insecure plain HTTP protocol rejected.
    #[error("insecure http protocol rejected for remote url: {0}")]
    InsecureHttp(String),

    /// HTTP request failed.
    #[error("http request failed: {0}")]
    RequestFailed(#[from] reqwest::Error),

    /// Server returned an error status code.
    #[error("http server returned status {status} for {url}")]
    StatusError {
        url: String,
        status: reqwest::StatusCode,
    },
}

fn is_loopback_host(host: Option<&str>) -> bool {
    matches!(host, Some("localhost" | "127.0.0.1" | "::1" | "[::1]"))
}

fn validate_parsed_url(parsed: &reqwest::Url, raw: &str) -> Result<(), HttpClientError> {
    match parsed.scheme() {
        "https" => Ok(()),
        "http" if is_loopback_host(parsed.host_str()) => Ok(()),
        _ => Err(HttpClientError::InsecureHttp(raw.to_string())),
    }
}

fn is_windows_drive_path(raw: &str) -> bool {
    let bytes = raw.as_bytes();
    bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && matches!(bytes[2], b'\\' | b'/')
}

fn is_local_filesystem_path(trimmed: &str) -> bool {
    is_windows_drive_path(trimmed)
        || trimmed.starts_with('/')
        || trimmed.starts_with("./")
        || trimmed.starts_with("../")
}

/// Validates that a URL is secure HTTPS, localhost, or a local path.
///
/// # Errors
/// Returns `HttpClientError::InsecureHttp` if plain HTTP is used on non-localhost hosts
/// or if a URL uses a non-HTTP(S) scheme.
pub fn validate_url(url: &str) -> Result<(), HttpClientError> {
    let trimmed = url.trim();
    if trimmed.starts_with("//") || trimmed.starts_with("\\\\") {
        return Err(HttpClientError::InsecureHttp(url.to_string()));
    }
    if is_local_filesystem_path(trimmed) {
        return Ok(());
    }
    match reqwest::Url::parse(trimmed) {
        Ok(parsed) => validate_parsed_url(&parsed, url),
        Err(_) if !trimmed.contains(':') => Ok(()),
        Err(_) => Err(HttpClientError::InsecureHttp(url.to_string())),
    }
}

/// Resolves total HTTP timeout from `JUSTUI_HTTP_TIMEOUT` or defaults to 15s.
#[must_use]
pub fn resolve_timeout() -> Duration {
    let secs = std::env::var(JUSTUI_HTTP_TIMEOUT_ENV)
        .ok()
        .and_then(|raw| raw.trim().parse::<u64>().ok())
        .filter(|&s| s > 0)
        .unwrap_or(DEFAULT_HTTP_TIMEOUT_SECS);
    Duration::from_secs(secs)
}

fn default_redirect_policy() -> reqwest::redirect::Policy {
    reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= MAX_REDIRECTS {
            return attempt.stop();
        }
        let started_https = attempt
            .previous()
            .first()
            .is_some_and(|u| u.scheme() == "https");
        if started_https && attempt.url().scheme() != "https" {
            let target = attempt.url().to_string();
            return attempt.error(HttpClientError::InsecureHttp(target));
        }
        if let Err(err) = validate_parsed_url(attempt.url(), attempt.url().as_str()) {
            return attempt.error(err);
        }
        attempt.follow()
    })
}

/// Builds a centralized `reqwest::Client` with an explicit total timeout and redirect policy.
///
/// # Errors
/// Returns `HttpClientError::RequestFailed` if client configuration is invalid.
pub(crate) fn make_client_with_timeout(
    timeout: Duration,
    redirect_policy: reqwest::redirect::Policy,
) -> Result<reqwest::Client, HttpClientError> {
    let user_agent = format!("justui/{}", env!("CARGO_PKG_VERSION"));
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
        .timeout(timeout)
        .user_agent(user_agent)
        .redirect(redirect_policy)
        .build()
        .map_err(HttpClientError::RequestFailed)
}

/// Builds the centralized `reqwest::Client`.
///
/// # Errors
/// Returns `HttpClientError::RequestFailed` if client configuration is invalid.
pub fn make_client() -> Result<reqwest::Client, HttpClientError> {
    make_client_with_timeout(resolve_timeout(), default_redirect_policy())
}

fn backoff_with_jitter(base: Duration, attempt: usize) -> Duration {
    let max_jitter_ms = u64::try_from(base.as_millis() / 4)
        .unwrap_or(u64::MAX)
        .max(1);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .subsec_nanos();
    let mix = u64::from(
        nanos
            ^ u32::try_from(attempt)
                .unwrap_or(0)
                .wrapping_mul(0x9e37_79b9),
    );
    let jitter_ms = mix % (max_jitter_ms + 1);
    base + Duration::from_millis(jitter_ms)
}

/// Executes a GET request with exponential backoff and jitter on retryable failures.
///
/// Retries on connect errors, timeouts, and 5xx status codes.
/// Rejects without retry on 4xx codes or insecure protocols.
///
/// # Errors
/// Returns `HttpClientError` if the request ultimately fails or returns non-success.
pub async fn get_with_retry(
    client: &reqwest::Client,
    url: &str,
) -> Result<reqwest::Response, HttpClientError> {
    validate_url(url)?;

    let mut delay = Duration::from_millis(150);
    let mut last_error: Option<HttpClientError> = None;

    for attempt in 0..MAX_RETRIES {
        if attempt > 0 {
            tokio::time::sleep(backoff_with_jitter(delay, attempt)).await;
            delay *= 2;
        }

        match client.get(url).send().await {
            Ok(resp) => {
                let status = resp.status();
                if status.is_success() {
                    return Ok(resp);
                }
                if status.is_server_error() {
                    last_error = Some(HttpClientError::StatusError {
                        url: url.to_string(),
                        status,
                    });
                    continue;
                }
                return Err(HttpClientError::StatusError {
                    url: url.to_string(),
                    status,
                });
            }
            Err(e) => {
                if e.is_connect() || e.is_timeout() {
                    last_error = Some(HttpClientError::RequestFailed(e));
                    continue;
                }
                return Err(HttpClientError::RequestFailed(e));
            }
        }
    }

    Err(last_error.unwrap_or_else(|| HttpClientError::StatusError {
        url: url.to_string(),
        status: reqwest::StatusCode::INTERNAL_SERVER_ERROR,
    }))
}

/// Convenience helper to fetch response body as string with retry.
///
/// # Errors
/// Returns `HttpClientError` on fetch or text decode failure.
pub async fn get_with_retry_text(
    client: &reqwest::Client,
    url: &str,
) -> Result<String, HttpClientError> {
    let resp = get_with_retry(client, url).await?;
    resp.text().await.map_err(HttpClientError::RequestFailed)
}

#[cfg(test)]
#[path = "http_client_tests.rs"]
mod tests;
