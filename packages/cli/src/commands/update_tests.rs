use super::*;
use crate::commands::add::sha256_hex;
use crate::errors::ConfigError;
use crate::utils::import_rewriter;

fn setup_local_trust(dir: &Path) {
    crate::utils::trust_store::set_test_config_dir(Some(dir.join("trust")));
    let reg_dir = dir.join("registry");
    let _ = crate::utils::trust_store::ensure_registry_trusted(&reg_dir.to_string_lossy(), true);
}

#[test]
fn update_requires_trust_before_fetching_custom_registry() {
    let _lock = crate::utils::lock_test_mutex();
    let dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(dir.path());
    std::fs::write(
        "justui.config.yaml",
        "registry_url: https://untrusted.example.invalid\n",
    )
    .unwrap();
    let error = run(true).unwrap_err().to_string();
    assert!(error.to_lowercase().contains("trust"), "{error}");
}

#[test]
fn test_update_run_uninitialized() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    assert!(run(true).is_err());
}

#[test]
fn test_update_invalid_yaml_config() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write(
        temp_dir.path().join("justui.config.yaml"),
        "invalid: [yaml: :",
    )
    .unwrap();
    let err = run(true).unwrap_err();
    assert!(
        err.chain().any(|cause| matches!(
            cause.downcast_ref::<ConfigError>(),
            Some(ConfigError::Yaml { .. })
        )),
        "expected ConfigError::Yaml, got: {err:#}"
    );
}

#[test]
fn test_update_unsupported_config_version() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write(temp_dir.path().join("justui.config.yaml"), "version: 2\n").unwrap();
    let err = run(true).unwrap_err();
    assert!(
        err.chain().any(|cause| matches!(
            cause.downcast_ref::<ConfigError>(),
            Some(ConfigError::UnsupportedVersion {
                found: 2,
                max_supported: 1
            })
        )),
        "expected ConfigError::UnsupportedVersion, got: {err:#}"
    );
}

#[test]
fn test_update_missing_components_dir_and_empty_components() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    setup_local_trust(temp_dir.path());
    std::fs::write(
        reg_dir.join("index.json"),
        r#"{"version":"1.0.0","presets":["default"],"components":[]}"#,
    )
    .unwrap();

    let comp_dir = temp_dir.path().join("lib/components");
    let config_yaml = format!(
        "registry_url: {}\ncomponents_dir: {}\ntokens_dir: {}\nshared_dir: {}\n",
        reg_dir.to_string_lossy(),
        comp_dir.to_string_lossy(),
        temp_dir.path().join("lib/tokens").to_string_lossy(),
        temp_dir
            .path()
            .join("lib/components/shared")
            .to_string_lossy(),
    );
    std::fs::write(temp_dir.path().join("justui.config.yaml"), config_yaml).unwrap();

    assert!(run(true).is_ok());

    std::fs::create_dir_all(&comp_dir).unwrap();
    assert!(run(true).is_ok());
    crate::utils::trust_store::set_test_config_dir(None);
}

#[test]
fn test_update_outdated_component_auto_yes() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    setup_local_trust(temp_dir.path());

    let file_content = "// new button content\n";
    std::fs::write(reg_dir.join("just_button.dart"), file_content).unwrap();
    let new_hash = sha256_hex(file_content.as_bytes());

    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "1.0.0",
            "presets": ["default"],
            "components": [{
                "name": "button",
                "version": "1.1.0",
                "description": "Button",
                "category": "primitive",
                "internal": false,
                "supportedPresets": ["default"],
                "registryDependencies": [],
                "pubDependencies": {},
                "files": {
                    "default": [{
                        "name": "just_button.dart",
                        "path": "just_button.dart",
                        "checksum": format!("sha256:{new_hash}")
                    }]
                }
            }]
        }))
        .unwrap(),
    )
    .unwrap();

    let comp_dir = temp_dir.path().join("lib/components");
    let installed_button_dir = comp_dir.join("button");
    std::fs::create_dir_all(&installed_button_dir).unwrap();

    let old_content = "// old button content\n";
    let old_hash = sha256_hex(old_content.as_bytes());
    let local_file = installed_button_dir.join("just_button.dart");
    let local_tracked = import_rewriter::inject_metadata(old_content, &old_hash, &old_hash);
    std::fs::write(&local_file, &local_tracked).unwrap();

    let config_yaml = format!(
        "registry_url: {}\ncomponents_dir: {}\ntokens_dir: {}\nshared_dir: {}\n",
        reg_dir.to_string_lossy(),
        comp_dir.to_string_lossy(),
        temp_dir.path().join("lib/tokens").to_string_lossy(),
        temp_dir.path().join("lib/shared").to_string_lossy(),
    );
    std::fs::write(temp_dir.path().join("justui.config.yaml"), config_yaml).unwrap();

    assert!(run(true).is_ok());
    let updated = std::fs::read_to_string(&local_file).unwrap();
    assert!(updated.contains("// new button content"), "{updated}");
    let bak = installed_button_dir.join("just_button.dart.bak");
    assert_eq!(std::fs::read_to_string(&bak).unwrap(), local_tracked);

    // Second run finds it up-to-date.
    assert!(run(true).is_ok());
    crate::utils::trust_store::set_test_config_dir(None);
}

#[test]
fn test_update_requires_pub_deps_confirmation_in_non_tty() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let file_content = "class JustButton {}\n";
    let new_hash = sha256_hex(file_content.as_bytes());
    std::fs::write(reg_dir.join("just_button.dart"), file_content).unwrap();
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "1.0.0",
            "presets": ["default"],
            "components": [{
                "name": "button",
                "version": "1.1.0",
                "files": {
                    "default": [{
                        "name": "just_button.dart",
                        "path": "just_button.dart",
                        "checksum": format!("sha256:{new_hash}")
                    }]
                },
                "pubDependencies": { "extra_pkg": "^1.0.0" }
            }]
        }))
        .unwrap(),
    )
    .unwrap();

    let original_pubspec = "name: test_app\ndependencies:\n  flutter:\n    sdk: flutter\n";
    std::fs::write("pubspec.yaml", original_pubspec).unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let old_content = "class OldButton {}\n";
    let old_hash = sha256_hex(old_content.as_bytes());
    let local_file = Path::new("lib/widgets/button/just_button.dart");
    std::fs::create_dir_all(local_file.parent().unwrap()).unwrap();
    let tracked = import_rewriter::inject_metadata(old_content, &old_hash, &old_hash);
    std::fs::write(local_file, &tracked).unwrap();

    // Non-TTY without -y must fail with exit code 2 without modifying pubspec or files.
    let err = run(false).unwrap_err();
    assert_eq!(exit_code_for_error(&err), 2, "{err:#}");
    assert_eq!(
        std::fs::read_to_string("pubspec.yaml").unwrap(),
        original_pubspec
    );
    assert_eq!(std::fs::read_to_string(local_file).unwrap(), tracked);
}

fn write_component_registry(reg_dir: &Path, components: &serde_json::Value) {
    let index = serde_json::json!({
        "version": "1.0.0",
        "presets": ["default"],
        "components": components,
    });
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&index).unwrap(),
    )
    .unwrap();
}

fn write_tracked_file(path: &Path, content: &str) {
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    let hash = sha256_hex(content.as_bytes());
    std::fs::write(
        path,
        import_rewriter::inject_metadata(content, &hash, &hash),
    )
    .unwrap();
}

#[test]
fn test_update_includes_shared_and_token_components() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let tok_hash = sha256_hex(b"class TokensV2 {}\n");
    let shared_hash = sha256_hex(b"class SharedV2 {}\n");
    std::fs::write(reg_dir.join("colors.dart"), "class TokensV2 {}\n").unwrap();
    std::fs::write(reg_dir.join("_shared_helper.dart"), "class SharedV2 {}\n").unwrap();
    write_component_registry(
        &reg_dir,
        &serde_json::json!([
            {
                "name": "colors",
                "version": "2.0.0",
                "category": "tokens",
                "files": { "default": [{ "name": "colors.dart", "path": "colors.dart", "checksum": format!("sha256:{tok_hash}") }] }
            },
            {
                "name": "_shared_helper",
                "version": "2.0.0",
                "category": "shared",
                "internal": true,
                "files": { "default": [{ "name": "_shared_helper.dart", "path": "_shared_helper.dart", "checksum": format!("sha256:{shared_hash}") }] }
            }
        ]),
    );

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    // components_dir intentionally does not exist yet.
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();
    write_tracked_file(Path::new("lib/tokens/colors.dart"), "class TokensV1 {}\n");
    write_tracked_file(
        Path::new("lib/shared/just_helper.dart"),
        "class SharedV1 {}\n",
    );

    assert!(run(true).is_ok());
    assert!(
        std::fs::read_to_string("lib/tokens/colors.dart")
            .unwrap()
            .contains("TokensV2")
    );
    assert!(
        std::fs::read_to_string("lib/shared/just_helper.dart")
            .unwrap()
            .contains("SharedV2")
    );
}

#[test]
fn test_update_does_not_overwrite_locally_modified_component() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let reg_code = "class JustButton {}\n";
    let reg_hash = sha256_hex(reg_code.as_bytes());
    std::fs::write(reg_dir.join("just_button.dart"), reg_code).unwrap();
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "1.0.0",
            "presets": ["default"],
            "components": [{
                "name": "button",
                "version": "1.0.0",
                "files": {
                    "default": [{
                        "name": "just_button.dart",
                        "path": "just_button.dart",
                        "checksum": format!("sha256:{reg_hash}")
                    }]
                }
            }]
        }))
        .unwrap(),
    )
    .unwrap();

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let local_file = Path::new("lib/widgets/button/just_button.dart");
    std::fs::create_dir_all(local_file.parent().unwrap()).unwrap();
    // Same registry hash, locally modified content.
    let edited =
        import_rewriter::inject_metadata("class MyLocalButton {}\n", &reg_hash, &"1".repeat(64));
    std::fs::write(local_file, &edited).unwrap();
    assert!(run(true).is_ok());
    assert_eq!(std::fs::read_to_string(local_file).unwrap(), edited);
    assert!(!Path::new("lib/widgets/button/just_button.dart.bak").exists());

    // Untracked differing file is also treated as locally modified and preserved.
    let untracked = "// hand-edited button\n";
    std::fs::write(local_file, untracked).unwrap();
    assert!(run(true).is_ok());
    assert_eq!(std::fs::read_to_string(local_file).unwrap(), untracked);
}

#[test]
fn test_update_preserves_integrity_exit_code_and_names_failed_component() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let alpha_hash = sha256_hex(b"class AlphaV2 {}\n");
    std::fs::write(reg_dir.join("alpha.dart"), "class AlphaV2 {}\n").unwrap();
    std::fs::write(reg_dir.join("beta.dart"), "class Tampered {}\n").unwrap();
    write_component_registry(
        &reg_dir,
        &serde_json::json!([
            {
                "name": "alpha",
                "version": "2.0.0",
                "files": { "default": [{ "name": "alpha.dart", "path": "alpha.dart", "checksum": format!("sha256:{alpha_hash}") }] }
            },
            {
                "name": "beta",
                "version": "2.0.0",
                "files": { "default": [{ "name": "beta.dart", "path": "beta.dart", "checksum": format!("sha256:{}", "a".repeat(64)) }] }
            }
        ]),
    );

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();
    write_tracked_file(Path::new("lib/widgets/alpha/alpha.dart"), "class Old {}\n");
    write_tracked_file(Path::new("lib/widgets/beta/beta.dart"), "class Old {}\n");

    let err = run(true).unwrap_err();
    assert_eq!(exit_code_for_error(&err), 4, "{err:#}");
    let msg = format!("{err:#}");
    assert!(msg.contains("beta"), "expected failed name beta: {msg}");
    assert!(
        msg.contains("alpha"),
        "expected succeeded name alpha: {msg}"
    );
}

#[test]
fn test_update_propagates_local_read_error_and_rejects_path_escape() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    std::fs::create_dir_all(&project_dir).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(&reg_dir).unwrap();
    let code = "class Safe {}\n";
    let hash = sha256_hex(code.as_bytes());
    std::fs::write(reg_dir.join("safe.dart"), code).unwrap();
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "1.0.0",
            "presets": ["default"],
            "components": [{
                "name": "safe",
                "version": "1.0.0",
                "files": {
                    "default": [{
                        "name": "safe.dart",
                        "path": "safe.dart",
                        "checksum": format!("sha256:{hash}")
                    }]
                }
            }]
        }))
        .unwrap(),
    )
    .unwrap();

    // 1. Path escape in components_dir fails closed.
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();
    assert!(run(true).is_err());

    // 2. Directory at target file path propagates read error instead of swallowing.
    std::fs::write(
        "justui.config.yaml",
        format!(
            "registry_url: {}\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\n",
            reg_dir.display()
        ),
    )
    .unwrap();
    std::fs::create_dir_all("lib/widgets/safe/safe.dart").unwrap();
    let err = run(true).unwrap_err();
    assert!(
        format!("{err:#}").contains("reading local file"),
        "expected reading local file context, got: {err:#}"
    );
}
