use super::*;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, Request, Respond, ResponseTemplate};

struct SequenceResponder {
    counter: Arc<AtomicUsize>,
    statuses: Vec<u16>,
    body: &'static str,
}

impl Respond for SequenceResponder {
    fn respond(&self, _request: &Request) -> ResponseTemplate {
        let idx = self.counter.fetch_add(1, Ordering::SeqCst);
        let status = self.statuses.get(idx).copied().unwrap_or(200);
        if status == 200 {
            ResponseTemplate::new(status).set_body_string(self.body)
        } else {
            ResponseTemplate::new(status)
        }
    }
}

#[test]
fn test_validate_url_allows_https_and_localhost() {
    assert!(validate_url("https://example.com/registry/index.json").is_ok());
    assert!(validate_url("http://localhost:8080/index.json").is_ok());
    assert!(validate_url("http://127.0.0.1:8080/index.json").is_ok());
    assert!(validate_url("http://[::1]:8080/index.json").is_ok());
    assert!(validate_url("/local/path/index.json").is_ok());
}

#[test]
fn test_validate_url_rejects_insecure_remote_http_and_unc() {
    assert!(validate_url("http://insecure.example.com/index.json").is_err());
    assert!(validate_url("http://localhost:@evil.example.com/index.json").is_err());
    assert!(validate_url("http:insecure.example.com/index.json").is_err());
    assert!(validate_url("http:/insecure.example.com/index.json").is_err());
    assert!(validate_url("file:/etc/passwd").is_err());
    assert!(validate_url("file:///etc/passwd").is_err());
    assert!(validate_url("ftp://example.com/index.json").is_err());
    assert!(validate_url("//evil.example.com/index.json").is_err());
    assert!(validate_url("//server/share/registry").is_err());
    assert!(validate_url("\\\\server\\share\\registry").is_err());
}

#[test]
fn test_backoff_with_jitter_is_bounded() {
    let base = Duration::from_millis(150);
    for attempt in 1..4 {
        let d = backoff_with_jitter(base, attempt);
        assert!(d >= base);
        assert!(d <= base + base / 4 + Duration::from_millis(1));
    }
}

#[test]
fn test_make_client_builds() {
    assert!(make_client().is_ok());
}

#[tokio::test]
async fn test_redirect_rejects_insecure_http_downgrade_and_allows_loopback() {
    use std::error::Error as _;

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

#[tokio::test]
async fn test_get_with_retry_recovers_after_two_5xx_responses() {
    let server = MockServer::start().await;
    let counter = Arc::new(AtomicUsize::new(0));
    Mock::given(method("GET"))
        .and(path("/flaky.json"))
        .respond_with(SequenceResponder {
            counter: Arc::clone(&counter),
            statuses: vec![500, 503, 200],
            body: "{\"recovered\":true}",
        })
        .expect(3)
        .mount(&server)
        .await;

    let client = make_client().unwrap();
    let body = get_with_retry_text(&client, &format!("{}/flaky.json", server.uri()))
        .await
        .expect("should recover on 3rd attempt");
    assert_eq!(body, "{\"recovered\":true}");
    assert_eq!(counter.load(Ordering::SeqCst), 3);
}

#[tokio::test]
async fn test_get_with_retry_does_not_retry_4xx() {
    let server = MockServer::start().await;
    let client = make_client().unwrap();

    for status in [400u16, 401, 403, 404] {
        let route = format!("/status-{status}");
        Mock::given(method("GET"))
            .and(path(route.as_str()))
            .respond_with(ResponseTemplate::new(status))
            .expect(1)
            .mount(&server)
            .await;

        let err = get_with_retry(&client, &format!("{}{route}", server.uri()))
            .await
            .expect_err("4xx must fail without retrying");
        assert!(matches!(
            err,
            HttpClientError::StatusError { status: s, .. } if s.as_u16() == status
        ));
    }
}

#[tokio::test]
async fn test_get_with_retry_exhausts_on_timeout() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/slow.json"))
        .respond_with(ResponseTemplate::new(200).set_delay(Duration::from_millis(300)))
        .expect(u64::try_from(MAX_RETRIES).unwrap())
        .mount(&server)
        .await;

    let client =
        make_client_with_timeout(Duration::from_millis(80), default_redirect_policy()).unwrap();
    let err = get_with_retry(&client, &format!("{}/slow.json", server.uri()))
        .await
        .expect_err("repeated timeouts must fail");
    assert!(matches!(err, HttpClientError::RequestFailed(ref e) if e.is_timeout()));
}
