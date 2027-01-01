use super::*;
use proptest::prelude::*;
use std::time::Duration;
use tempfile::tempdir;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const ZERO_SHA256: &str = "sha256:0000000000000000000000000000000000000000000000000000000000000000";

#[tokio::test]
async fn test_registry_client_local_and_remote() {
    let remote_client = RegistryClient::new("https://example.com/registry".to_string());
    assert!(remote_client.is_remote());

    let remote_client_upper = RegistryClient::new("HTTPS://example.com/registry".to_string());
    assert!(remote_client_upper.is_remote());

    let remote_client_http_upper = RegistryClient::new("HTTP://example.com/registry/".to_string());
    assert!(remote_client_http_upper.is_remote());

    let file_scheme_client = RegistryClient::new("file:///etc/passwd".to_string());
    assert!(!file_scheme_client.is_remote());
    assert!(file_scheme_client.fetch_file_content("index.json").is_err());
    assert!(
        file_scheme_client
            .fetch_file_content_async("index.json")
            .await
            .is_err()
    );
    assert!(file_scheme_client.fetch_index().is_err());

    let ftp_client = RegistryClient::new("ftp://example.com/registry".to_string());
    assert!(ftp_client.fetch_index_async().await.is_err());

    let local_dir = tempdir().unwrap();
    let local_client = RegistryClient::new(local_dir.path().to_string_lossy().to_string());
    assert!(!local_client.is_remote());

    // Local non-existent file wraps IO in RegistryError::Io
    let err = local_client
        .fetch_file_content("nonexistent.json")
        .expect_err("missing local file must error");
    assert!(err.chain().any(|c| matches!(
        c.downcast_ref::<RegistryError>(),
        Some(RegistryError::Io(_))
    )));
    assert!(
        local_client
            .fetch_file_content_async("nonexistent.json")
            .await
            .is_err()
    );
    assert!(local_client.fetch_index_async().await.is_err());
    assert!(local_client.fetch_index().is_err());

    // Local valid file
    let index_path = local_dir.path().join("index.json");
    std::fs::write(
        &index_path,
        r#"{"version": "1.0", "presets": ["default"], "components": []}"#,
    )
    .unwrap();

    let index = local_client.fetch_index_async().await.unwrap();
    assert_eq!(index.version, "1.0");
    assert_eq!(index.presets, vec!["default"]);
    let index_sync = local_client.fetch_index().unwrap();
    assert_eq!(index_sync.version, "1.0");
}

#[cfg(unix)]
#[tokio::test]
async fn test_local_registry_rejects_symlink_and_propagates_non_notfound_sig_err() {
    use std::os::unix::fs::symlink;

    let dir = tempdir().unwrap();
    let outside = tempdir().unwrap();
    let outside_file = outside.path().join("secret.dart");
    std::fs::write(&outside_file, b"secret").unwrap();
    symlink(&outside_file, dir.path().join("linked.dart")).unwrap();

    let client = RegistryClient::new(dir.path().to_string_lossy().to_string());
    assert!(client.fetch_file_content("linked.dart").is_err());
    assert!(
        client
            .fetch_file_content_async("linked.dart")
            .await
            .is_err()
    );

    // Directory named index.json.sig causes a non-NotFound IO error (EISDIR).
    std::fs::write(
        dir.path().join("index.json"),
        r#"{"version": "1.0", "presets": ["default"], "components": []}"#,
    )
    .unwrap();
    std::fs::create_dir(dir.path().join("index.json.sig")).unwrap();
    assert!(client.fetch_index().is_err());
    assert!(client.fetch_index_async().await.is_err());
}

#[test]
fn test_registry_timeout_env_override() {
    assert_eq!(registry_timeout(None), Duration::from_secs(15));
    assert_eq!(registry_timeout(Some("")), Duration::from_secs(15));
    assert_eq!(registry_timeout(Some("abc")), Duration::from_secs(15));
    assert_eq!(registry_timeout(Some("0")), Duration::from_secs(15));
    assert_eq!(registry_timeout(Some("-5")), Duration::from_secs(15));
    assert_eq!(registry_timeout(Some(" 42 ")), Duration::from_secs(42));
}

#[test]
fn test_is_offline_value_and_check_not_offline() {
    for online in [
        None,
        Some(""),
        Some("   "),
        Some("0"),
        Some("false"),
        Some("FALSE"),
    ] {
        assert!(!is_offline_value(online), "expected online for {online:?}");
        assert!(
            check_not_offline(online).is_ok(),
            "expected Ok for {online:?}"
        );
    }
    for offline in [Some("1"), Some("true"), Some("TRUE"), Some(" yes ")] {
        assert!(
            is_offline_value(offline),
            "expected offline for {offline:?}"
        );
        let err = check_not_offline(offline).expect_err("expected offline error");
        assert!(err.to_string().contains("JUSTUI_OFFLINE"));
        assert_eq!(crate::errors::exit_code_for_error(&err), 3);
    }
}

#[test]
fn test_files_for_preset_fallback() {
    let comp = RegistryComponent {
        name: "test".to_string(),
        version: "1.0".to_string(),
        description: String::new(),
        category: "general".to_string(),
        internal: false,
        supported_presets: vec![],
        registry_dependencies: vec![],
        pub_dependencies: HashMap::new(),
        files: HashMap::new(),
    };
    assert!(comp.files_for_preset("unknown_preset").is_empty());
}

#[tokio::test]
async fn test_registry_signature_verification_success_and_tampered() {
    let dir = tempdir().unwrap();
    let client = RegistryClient::new(dir.path().to_string_lossy().to_string());
    let index_path = dir.path().join("index.json");
    let sig_path = dir.path().join("index.json.sig");

    let repo_registry = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../registry");
    std::fs::copy(repo_registry.join("index.json"), &index_path).unwrap();
    std::fs::copy(repo_registry.join("index.json.sig"), &sig_path).unwrap();

    assert!(client.fetch_index_async().await.is_ok());

    let tampered_content =
        r#"{"version": "1.0", "presets": ["default"], "components": [{"name": "evil"}]}"#;
    std::fs::write(&index_path, tampered_content).unwrap();
    let err = client
        .fetch_index_async()
        .await
        .expect_err("tampered index must fail")
        .to_string();
    assert!(err.contains("tampered with"));

    std::fs::write(&sig_path, "not-a-valid-hex-signature").unwrap();
    let bad_hex_err = client
        .fetch_index_async()
        .await
        .expect_err("malformed hex sig must fail")
        .to_string();
    assert!(bad_hex_err.contains("Invalid hex"));
}

#[tokio::test]
async fn test_fetch_index_async_sig_404_skips_but_500_and_timeout_propagate() {
    let server = MockServer::start().await;
    let body = r#"{"version": "1.0", "presets": ["default"], "components": []}"#;

    // 404 on index.json.sig skips verification for non-official registry
    Mock::given(method("GET"))
        .and(path("/ok404/index.json"))
        .respond_with(ResponseTemplate::new(200).set_body_string(body))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/ok404/index.json.sig"))
        .respond_with(ResponseTemplate::new(404))
        .expect(1)
        .mount(&server)
        .await;
    let client_404 = RegistryClient::new(format!("{}/ok404", server.uri()));
    assert_eq!(client_404.fetch_index_async().await.unwrap().version, "1.0");

    // 500 on index.json.sig must NOT be silently skipped
    Mock::given(method("GET"))
        .and(path("/err500/index.json"))
        .respond_with(ResponseTemplate::new(200).set_body_string(body))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/err500/index.json.sig"))
        .respond_with(ResponseTemplate::new(500))
        .mount(&server)
        .await;
    let client_500 = RegistryClient::new(format!("{}/err500", server.uri()));
    let err_500 = client_500
        .fetch_index_async()
        .await
        .expect_err("500 on index.json.sig must propagate");
    assert_eq!(crate::errors::exit_code_for_error(&err_500), 3);

    // Timeout on index.json.sig must NOT be silently skipped
    Mock::given(method("GET"))
        .and(path("/timeout/index.json"))
        .respond_with(ResponseTemplate::new(200).set_body_string(body))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/timeout/index.json.sig"))
        .respond_with(ResponseTemplate::new(200).set_delay(Duration::from_millis(250)))
        .mount(&server)
        .await;
    let short_http = crate::utils::http_client::make_client_with_timeout(
        Duration::from_millis(60),
        reqwest::redirect::Policy::none(),
    )
    .unwrap();
    let client_timeout =
        RegistryClient::new(format!("{}/timeout", server.uri())).with_http_client(short_http);
    let err_timeout = client_timeout
        .fetch_index_async()
        .await
        .expect_err("timeout on index.json.sig must propagate");
    assert_eq!(crate::errors::exit_code_for_error(&err_timeout), 3);
}

#[tokio::test]
async fn test_registry_client_sync_reuses_across_temp_runtimes() {
    let server = MockServer::start().await;
    let body = r#"{"version": "1.0", "presets": ["default"], "components": []}"#;
    Mock::given(method("GET"))
        .and(path("/sync/index.json"))
        .respond_with(ResponseTemplate::new(200).set_body_string(body))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/sync/index.json.sig"))
        .respond_with(ResponseTemplate::new(404))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/sync/components/a.dart"))
        .respond_with(ResponseTemplate::new(200).set_body_string("class A {}"))
        .mount(&server)
        .await;

    let uri = format!("{}/sync", server.uri());
    let (idx_ver, dart) = std::thread::spawn(move || {
        let client = RegistryClient::new(uri);
        let idx = client.fetch_index().unwrap();
        let file = client.fetch_file_content("components/a.dart").unwrap();
        (idx.version, file)
    })
    .join()
    .unwrap();
    assert_eq!(idx_ver, "1.0");
    assert_eq!(dart, "class A {}");
}

#[test]
fn test_input_validation_rules() {
    assert!(validate_component_name("button").is_ok());
    assert!(validate_component_name("_shared_pressable").is_ok());
    assert!(validate_component_name("icon-button").is_ok());
    assert!(validate_component_name("theme_data_material").is_ok());

    for bad in ["", "../evil", "Button", "123bad", "button/nested"] {
        assert!(validate_component_name(bad).is_err(), "expected err: {bad}");
    }

    assert!(validate_file_name("button.dart").is_ok());
    assert!(validate_file_name("just_button.dart").is_ok());
    assert!(validate_file_name("_shared_pressable.dart").is_ok());

    for bad in [
        "button.js",
        "Button.dart",
        "../button.dart",
        "button/sub.dart",
    ] {
        assert!(validate_file_name(bad).is_err(), "expected err: {bad}");
    }

    assert!(validate_registry_path("index.json").is_ok());
    assert!(validate_registry_path("components/button/just_button.dart").is_ok());

    for bad in [
        "",
        "/components/button.dart",
        "components/button.dart/",
        "components//button.dart",
        "components/./button.dart",
        "components/../button.dart",
        "components/dir./button.dart",
        "components\\button.dart",
        "https://evil.com/button.dart",
        "components/button.dart?v=1",
        "components/button.dart#frag",
        "components/%2e%2e/button.dart",
        "components/my button.dart",
        "components/button.dart\n",
        "components/CON/button.dart",
        "components/nul.dart",
        "components/COM1.dart",
    ] {
        assert!(
            validate_registry_path(bad).is_err(),
            "expected err: {bad:?}"
        );
    }
}

#[test]
fn test_registry_index_validate_duplicates_checksums_and_cycles() {
    let valid_json = format!(
        r#"{{
            "version": "1.0",
            "components": [
                {{
                    "name": "_shared_dep",
                    "version": "1.0.0",
                    "files": {{
                        "common": [{{ "name": "dep.dart", "path": "shared/dep.dart", "checksum": "{ZERO_SHA256}" }}]
                    }}
                }},
                {{
                    "name": "comp",
                    "version": "1.0.0",
                    "registryDependencies": ["_shared_dep"],
                    "pubDependencies": {{ "http": "^1.0.0" }},
                    "files": {{
                        "default": [{{ "name": "comp.dart", "path": "comp/default/comp.dart", "checksum": "{ZERO_SHA256}" }}],
                        "neobrutalism": [{{ "name": "comp.dart", "path": "comp/neo/comp.dart", "checksum": "{ZERO_SHA256}" }}]
                    }}
                }}
            ]
        }}"#
    );
    let index: RegistryIndex = serde_json::from_str(&valid_json).unwrap();
    assert!(index.validate().is_ok());

    let cases = [
        // Unknown dependency
        r#"{"version":"1.0","components":[{"name":"comp","registryDependencies":["missing"]}]}"#.to_string(),
        // Hostile name
        r#"{"version":"1.0","components":[{"name":"../hostile"}]}"#.to_string(),
        // Duplicate component name
        r#"{"version":"1.0","components":[{"name":"dup"},{"name":"dup"}]}"#.to_string(),
        // Duplicate file in same section
        format!(r#"{{"version":"1.0","components":[{{"name":"comp","files":{{"default":[{{"name":"a.dart","path":"c/a.dart","checksum":"{ZERO_SHA256}"}},{{"name":"a.dart","path":"c/b.dart","checksum":"{ZERO_SHA256}"}}]}}}}]}}"#),
        // Duplicate file shadowing common
        format!(r#"{{"version":"1.0","components":[{{"name":"comp","files":{{"common":[{{"name":"a.dart","path":"c/a.dart","checksum":"{ZERO_SHA256}"}}],"default":[{{"name":"a.dart","path":"c/b.dart","checksum":"{ZERO_SHA256}"}}]}}}}]}}"#),
        // Bad checksum
        r#"{"version":"1.0","components":[{"name":"comp","files":{"default":[{"name":"a.dart","path":"c/a.dart","checksum":"sha256:111"}]}}]}"#.to_string(),
        // Self-cycle
        r#"{"version":"1.0","components":[{"name":"a","registryDependencies":["a"]}]}"#.to_string(),
        // Multi-node cycle
        r#"{"version":"1.0","components":[{"name":"a","registryDependencies":["b"]},{"name":"b","registryDependencies":["c"]},{"name":"c","registryDependencies":["a"]}]}"#.to_string(),
    ];

    for raw in cases {
        let idx: RegistryIndex = serde_json::from_str(&raw).unwrap();
        let err = idx
            .validate()
            .expect_err(&format!("expected validation failure for: {raw}"));
        if raw.contains("sha256:111") {
            assert_eq!(crate::errors::exit_code_for_error(&err), 4);
        }
    }
}

#[tokio::test]
async fn test_fetch_http_rejects_oversized_content_length() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let server = tokio::spawn(async move {
        if let Ok((mut stream, _)) = listener.accept().await {
            let mut buf = [0u8; 512];
            let _ = stream.read(&mut buf).await;
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                MAX_RESPONSE_BYTES + 1
            );
            let _ = stream.write_all(header.as_bytes()).await;
        }
    });

    let client = RegistryClient::new(format!("http://{addr}"));
    let http = crate::utils::http_client::make_client().unwrap();
    let err = client
        .fetch_http_capped(&http, &format!("http://{addr}/index.json"))
        .await
        .expect_err("oversized Content-Length must fail");
    assert!(
        err.to_string()
            .contains("response size exceeded 10MB limit"),
        "unexpected error: {err:#}"
    );
    server.await.unwrap();
}

#[tokio::test]
async fn test_fetch_http_rejects_oversized_chunked_stream() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let server = tokio::spawn(async move {
        if let Ok((mut stream, _)) = listener.accept().await {
            let mut buf = [0u8; 512];
            let _ = stream.read(&mut buf).await;
            let head =
                b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n";
            if stream.write_all(head).await.is_err() {
                return;
            }
            let chunk_data = vec![b'a'; 1024 * 1024];
            let chunk_hdr = format!("{:x}\r\n", chunk_data.len());
            for _ in 0..11 {
                if stream.write_all(chunk_hdr.as_bytes()).await.is_err()
                    || stream.write_all(&chunk_data).await.is_err()
                    || stream.write_all(b"\r\n").await.is_err()
                {
                    break;
                }
            }
            let _ = stream.write_all(b"0\r\n\r\n").await;
        }
    });

    let client = RegistryClient::new(format!("http://{addr}"));
    let http = crate::utils::http_client::make_client().unwrap();
    let err = client
        .fetch_http_capped(&http, &format!("http://{addr}/index.json"))
        .await
        .expect_err("oversized chunked stream must fail");
    assert!(
        err.to_string()
            .contains("response size exceeded 10MB limit during download"),
        "unexpected error: {err:#}"
    );
    server.await.unwrap();
}

proptest! {
    #[test]
    fn proptest_registry_path_rejects_forbidden_chars(
        prefix in "[a-z0-9_]{1,8}",
        bad in prop_oneof![
            Just("?"), Just("#"), Just("%"), Just("\\"), Just(":"),
            Just(" "), Just("\t"), Just("\n"), Just("/./"), Just("/../"), Just("//"),
        ],
        suffix in "[a-z0-9_]{1,6}",
    ) {
        let candidate = format!("{prefix}{bad}{suffix}");
        prop_assert!(validate_registry_path(&candidate).is_err());
    }

    #[test]
    fn proptest_registry_path_accepts_safe_relative_paths(
        segs in proptest::collection::vec("[a-z][a-z0-9_-]{0,10}", 1..5),
    ) {
        prop_assume!(!segs.iter().any(|s| is_windows_reserved_name(s)));
        let candidate = format!("{}.dart", segs.join("/"));
        prop_assert!(validate_registry_path(&candidate).is_ok());
    }

    #[test]
    fn proptest_index_validate_rejects_invalid_checksums(
        bad in "[a-z0-9]{1,20}",
    ) {
        let raw = format!(
            r#"{{"version":"1.0","components":[{{"name":"comp","files":{{"default":[{{"name":"a.dart","path":"c/a.dart","checksum":"sha256:{bad}"}}]}}}}]}}"#
        );
        let idx: RegistryIndex = serde_json::from_str(&raw).unwrap();
        prop_assert!(idx.validate().is_err());
    }
}
