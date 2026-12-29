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

/// Executes a GET request with exponential backoff on retryable failures.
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
            tokio::time::sleep(delay).await;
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
mod tests {
    use super::*;

    #[test]
    fn test_validate_url_allows_https_and_localhost() {
        assert!(validate_url("https://example.com/registry/index.json").is_ok());
        assert!(validate_url("http://localhost:8080/index.json").is_ok());
        assert!(validate_url("http://127.0.0.1:8080/index.json").is_ok());
        assert!(validate_url("http://[::1]:8080/index.json").is_ok());
        assert!(validate_url("/local/path/index.json").is_ok());
    }

    #[test]
    fn test_validate_url_rejects_insecure_remote_http() {
        assert!(validate_url("http://insecure.example.com/index.json").is_err());
        assert!(validate_url("http://localhost:@evil.example.com/index.json").is_err());
        assert!(validate_url("http:insecure.example.com/index.json").is_err());
        assert!(validate_url("http:/insecure.example.com/index.json").is_err());
        assert!(validate_url("file:/etc/passwd").is_err());
        assert!(validate_url("ftp://example.com/index.json").is_err());
    }

    #[test]
    fn test_make_client_builds() {
        assert!(make_client().is_ok());
    }

    #[tokio::test]
    async fn test_redirect_rejects_insecure_http_downgrade_and_allows_loopback() {
        use std::error::Error as _;
        use wiremock::matchers::{method, path};
        use wiremock::{Mock, MockServer, ResponseTemplate};

        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/redirect-evil"))
            .respond_with(
                ResponseTemplate::new(302)
                    .insert_header("Location", "http://insecure.example.com/payload.json"),
            )
            .mount(&server)
            .await;

        Mock::given(method("GET"))
            .and(path("/redirect-local"))
            .respond_with(
                ResponseTemplate::new(302)
                    .insert_header("Location", format!("{}/target.json", server.uri())),
            )
            .mount(&server)
            .await;

        Mock::given(method("GET"))
            .and(path("/target.json"))
            .respond_with(ResponseTemplate::new(200).set_body_string("{\"ok\":true}"))
            .mount(&server)
            .await;

        let client = make_client().unwrap();
        let evil_err = get_with_retry(&client, &format!("{}/redirect-evil", server.uri()))
            .await
            .expect_err("redirect to insecure http must be rejected");
        let mut details = evil_err.to_string();
        let mut src = evil_err.source();
        while let Some(s) = src {
            details.push_str(": ");
            details.push_str(&s.to_string());
            src = s.source();
        }
        assert!(
            details.contains("insecure http protocol rejected"),
            "expected InsecureHttp error in chain, got: {details}"
        );

        let ok_body = get_with_retry_text(&client, &format!("{}/redirect-local", server.uri()))
            .await
            .expect("loopback redirect must be allowed");
        assert_eq!(ok_body, "{\"ok\":true}");
    }
}
