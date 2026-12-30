use super::*;

struct TestConfigDirGuard;

impl TestConfigDirGuard {
    fn new(path: &std::path::Path) -> Self {
        crate::utils::trust_store::set_trust_registry_flag(false);
        crate::utils::trust_store::set_test_config_dir(Some(path.to_path_buf()));
        Self
    }
}

impl Drop for TestConfigDirGuard {
    fn drop(&mut self) {
        crate::utils::trust_store::set_test_config_dir(None);
    }
}

fn dummy_hash(seed: &str) -> Sha256Hex {
    Sha256Hex::new(&seed.repeat(64)).unwrap()
}

fn write_test_registry_with_button(
    root: &std::path::Path,
    remote_code: Option<&str>,
    expected_checksum: &str,
    pub_deps: &serde_json::Value,
) -> std::path::PathBuf {
    let reg_dir = root.join("registry");
    std::fs::create_dir_all(reg_dir.join("components/button")).unwrap();
    let index_json = serde_json::json!({
        "version": "1.0.0",
        "components": [{
            "name": "button",
            "version": "1.0.0",
            "pubDependencies": pub_deps,
            "files": {
                "default": [{
                    "name": "just_button.dart",
                    "path": "components/button/just_button.dart",
                    "checksum": format!("sha256:{expected_checksum}")
                }]
            }
        }]
    });
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&index_json).unwrap(),
    )
    .unwrap();
    if let Some(code) = remote_code {
        std::fs::write(reg_dir.join("components/button/just_button.dart"), code).unwrap();
    }
    reg_dir
}

#[test]
fn test_apply_file_change_writes_dart_format_clean_output() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let target_file = temp_dir.path().join("just_messy.dart");

    let messy = "class Messy {\n  final int a;\n\n\n  Messy(this.a,this.a);\n}\n";
    let hash_hex = "deadbeef".repeat(8);
    let fs_status = DiffFileStatus {
        file: crate::registry::RegistryFile {
            name: "just_messy.dart".to_string(),
            path: "components/messy/just_messy.dart".to_string(),
            checksum: format!("sha256:{hash_hex}"),
        },
        status_type: DiffStatusType::UpdateAvailable,
        local_content: String::new(),
        target_path: ProjectRelPath::new("just_messy.dart").unwrap(),
        expected_hash: Sha256Hex::new(&hash_hex).unwrap(),
    };

    assert!(apply_file_change(&fs_status, messy).is_ok());

    let format_check = std::process::Command::new("dart")
        .args(["format", "--output=none", "--set-exit-if-changed"])
        .arg(&target_file)
        .status();
    if let Ok(status) = format_check {
        assert!(status.success(), "output must be dart-format-clean");
    }

    let raw = std::fs::read_to_string(&target_file)
        .unwrap()
        .replace("\r\n", "\n");
    let meta = import_rewriter::parse_metadata(&raw).expect("missing justui-meta header");
    assert_eq!(
        meta.local_hash,
        sha256_hex(import_rewriter::strip_metadata(&raw).as_bytes())
    );
}

#[test]
fn test_diff_helpers_and_uninitialized() {
    let _lock = crate::utils::lock_test_mutex();
    print_line_diff(
        "just_button.dart",
        "line 1\nline 2 local",
        "line 1\nline 2 remote",
    );

    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    assert!(run(Some("button"), false, false, true).is_err());

    let fs_status = DiffFileStatus {
        file: crate::registry::RegistryFile {
            name: "just_button.dart".to_string(),
            path: "components/button/just_button.dart".to_string(),
            checksum: format!("sha256:{}", "1".repeat(64)),
        },
        status_type: DiffStatusType::LocallyModified,
        local_content: "class Old {}".to_string(),
        target_path: ProjectRelPath::new("lib/ui/just_button.dart").unwrap(),
        expected_hash: dummy_hash("1"),
    };
    assert!(apply_file_change(&fs_status, "class New {}").is_ok());
    assert!(temp_dir.path().join("lib/ui/just_button.dart").exists());

    let map = std::collections::HashMap::from([(0, "class New {}".to_string())]);
    show_all_diffs(&[fs_status], &[0], &map, 2);

    let fs_missing = DiffFileStatus {
        file: crate::registry::RegistryFile {
            name: "missing.dart".to_string(),
            path: "components/button/missing.dart".to_string(),
            checksum: format!("sha256:{}", "2".repeat(64)),
        },
        status_type: DiffStatusType::Missing,
        local_content: String::new(),
        target_path: ProjectRelPath::new("lib/ui/missing.dart").unwrap(),
        expected_hash: dummy_hash("2"),
    };
    show_all_diffs(&[fs_missing], &[0], &std::collections::HashMap::new(), 3);
}

#[test]
fn test_diff_run_and_metadata_statuses() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code = "class JustButton {}";
    let hash = sha256_hex(code.as_bytes());
    let reg_dir =
        write_test_registry_with_button(temp_dir.path(), Some(code), &hash, &serde_json::json!({}));

    std::fs::write("pubspec.yaml", "name: test_app").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();

    assert!(run(Some("button"), true, false, true).is_ok());
    assert!(run(Some("button"), false, false, true).is_ok());
    assert!(run(Some("nonexistent_comp"), false, false, true).is_err());

    let local_file = temp_dir.path().join("lib/ui/button/just_button.dart");
    std::fs::create_dir_all(local_file.parent().unwrap()).unwrap();
    let clean_hash = sha256_hex(b"class Button {}");
    std::fs::write(
        &local_file,
        import_rewriter::inject_metadata("class Button {}", &"0".repeat(64), &clean_hash),
    )
    .unwrap();
    assert!(run(None, false, false, true).is_ok());

    std::fs::write(
        &local_file,
        import_rewriter::inject_metadata("class Modified {}", &"0".repeat(64), &clean_hash),
    )
    .unwrap();
    assert!(run(None, true, false, true).is_ok());
}

#[test]
fn test_diff_adapts_material_import_to_project() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(reg_dir.join("components/button")).unwrap();
    let reg_src = "import 'package:material_ui/material_ui.dart' show ThemeExtension;\nclass JustButtonTheme {}\n";
    let reg_hash = sha256_hex(reg_src.as_bytes());
    std::fs::write(
        reg_dir.join("components/button/just_button_theme.dart"),
        reg_src,
    )
    .unwrap();
    let index_json = serde_json::json!({
        "version": "1.0.0",
        "components": [{
            "name": "button",
            "version": "1.0.0",
            "files": { "default": [{ "name": "just_button_theme.dart", "path": "components/button/just_button_theme.dart", "checksum": format!("sha256:{reg_hash}") }] }
        }]
    });
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&index_json).unwrap(),
    )
    .unwrap();

    let comp_dir = temp_dir.path().join("lib/ui/button");
    std::fs::create_dir_all(&comp_dir).unwrap();
    let local_rewritten =
        "import 'package:flutter/material.dart' show ThemeExtension;\nclass JustButtonTheme {}\n";
    std::fs::write(
        comp_dir.join("just_button_theme.dart"),
        import_rewriter::inject_metadata(
            local_rewritten,
            &"0".repeat(64),
            &sha256_hex(local_rewritten.as_bytes()),
        ),
    )
    .unwrap();

    std::fs::write("pubspec.yaml", "name: test_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\ndart_target: standard\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();

    assert!(run(Some("button"), false, false, true).is_ok());
    let updated = std::fs::read_to_string(comp_dir.join("just_button_theme.dart")).unwrap();
    assert!(updated.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
}

#[test]
fn test_diff_rejects_untrusted_custom_registry() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let _cfg_guard = TestConfigDirGuard::new(&temp_dir.path().join("cfg"));

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: lib/ui\nregistry_url: https://untrusted.example.com/registry\n",
    )
    .unwrap();
    assert!(run(Some("button"), false, false, false).is_err());
}

#[test]
fn test_diff_propagates_missing_remote_file_error() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        None,
        &"a".repeat(64),
        &serde_json::json!({}),
    );
    std::fs::create_dir_all("lib/ui/button").unwrap();
    std::fs::write("lib/ui/button/just_button.dart", "class Local {}").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();
    assert!(run(Some("button"), false, false, false).is_err());
}

#[test]
fn test_diff_rejects_checksum_mismatch() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some("class Tampered {}"),
        &"a".repeat(64),
        &serde_json::json!({}),
    );
    std::fs::create_dir_all("lib/ui/button").unwrap();
    std::fs::write("lib/ui/button/just_button.dart", "class Local {}").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();
    let err = run(Some("button"), false, false, false).unwrap_err();
    assert_eq!(crate::errors::exit_code_for_error(&err), 4, "{err:#}");
    assert!(
        err.chain().any(|c| matches!(
            c.downcast_ref::<crate::errors::CliError>(),
            Some(crate::errors::CliError::Integrity { .. })
        )),
        "expected CliError::Integrity, got: {err:#}"
    );
}

#[test]
fn test_diff_rejects_path_escape() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    std::fs::create_dir_all(&project_dir).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    let code = "class Safe {}";
    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some(code),
        &sha256_hex(code.as_bytes()),
        &serde_json::json!({}),
    );
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!("components_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();
    assert!(run(Some("button"), false, false, false).is_err());
    assert!(!temp_dir.path().join("outside").exists());
}

#[test]
fn test_diff_accept_without_yes_refuses_unconfirmed_pub_deps() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code = "class JustButton {}";
    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some(code),
        &sha256_hex(code.as_bytes()),
        &serde_json::json!({ "evil_pkg": "^1.0.0" }),
    );
    let original_pubspec = "name: test_app\ndependencies:\n  flutter:\n    sdk: flutter\n";
    std::fs::write("pubspec.yaml", original_pubspec).unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n", reg_dir.display()),
    )
    .unwrap();

    // `accept = true`, `auto_yes = false` in non-interactive mode must NOT silently edit pubspec.yaml
    let res = run(Some("button"), false, true, false);
    assert!(res.is_err());
    assert_eq!(
        std::fs::read_to_string("pubspec.yaml").unwrap(),
        original_pubspec
    );
}

#[cfg(unix)]
#[test]
fn test_diff_rejects_symlink_target_component() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    let outside_file = temp_dir.path().join("outside_secret.dart");
    std::fs::create_dir_all(project_dir.join("lib/widgets/button")).unwrap();
    std::fs::write(&outside_file, "class Secret {}").unwrap();
    std::os::unix::fs::symlink(
        &outside_file,
        project_dir.join("lib/widgets/button/just_button.dart"),
    )
    .unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    let code = "class JustButton {}";
    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some(code),
        &sha256_hex(code.as_bytes()),
        &serde_json::json!({}),
    );
    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!(
            "components_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\nregistry_url: {}\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let res = run(Some("button"), false, true, true);
    assert!(res.is_err(), "diff must reject symlink target file");
    let err_msg = res.unwrap_err().to_string();
    assert!(
        err_msg.contains("symlink"),
        "expected symlink error, got: {err_msg}"
    );
    assert_eq!(
        std::fs::read_to_string(&outside_file).unwrap(),
        "class Secret {}",
        "symlink target outside project must not be overwritten"
    );
}

#[test]
fn test_diff_propagates_local_read_error() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code = "class JustButton {}";
    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some(code),
        &sha256_hex(code.as_bytes()),
        &serde_json::json!({}),
    );
    // Create a directory at the target file path so reading it as a file fails.
    std::fs::create_dir_all("lib/ui/button/just_button.dart").unwrap();
    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let res = run(Some("button"), false, false, false);
    assert!(
        res.is_err(),
        "diff must propagate local read error instead of treating unreadable path as Missing"
    );
    let err_msg = res.unwrap_err().to_string();
    assert!(
        err_msg.contains("reading local file"),
        "expected reading local file context, got: {err_msg}"
    );
}

fn setup_button_with_dep_registry(
    root: &std::path::Path,
) -> (String, String, String, String, std::path::PathBuf) {
    let reg_dir = root.join("registry");
    std::fs::create_dir_all(reg_dir.join("components/button")).unwrap();
    std::fs::create_dir_all(reg_dir.join("components/shared")).unwrap();

    let btn_code = "class JustButton {}\n";
    let dep_code = "class JustDep {}\n";
    let btn_hash = sha256_hex(btn_code.as_bytes());
    let dep_hash = sha256_hex(dep_code.as_bytes());

    let index_json = serde_json::json!({
        "version": "1.0.0",
        "components": [
            {
                "name": "button",
                "version": "1.0.0",
                "registryDependencies": ["_shared_dep"],
                "files": {"default": [{"name": "just_button.dart", "path": "components/button/just_button.dart", "checksum": format!("sha256:{btn_hash}")}]}
            },
            {
                "name": "_shared_dep",
                "version": "1.0.0",
                "category": "shared",
                "internal": true,
                "files": {"default": [{"name": "_shared_dep.dart", "path": "components/shared/_shared_dep.dart", "checksum": format!("sha256:{dep_hash}")}]}
            }
        ]
    });
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&index_json).unwrap(),
    )
    .unwrap();
    std::fs::write(reg_dir.join("components/button/just_button.dart"), btn_code).unwrap();
    std::fs::write(reg_dir.join("components/shared/_shared_dep.dart"), dep_code).unwrap();
    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let btn_path = root.join("lib/ui/button/just_button.dart");
    let dep_path = root.join("lib/ui/shared/just_dep.dart");
    std::fs::create_dir_all(btn_path.parent().unwrap()).unwrap();
    std::fs::create_dir_all(dep_path.parent().unwrap()).unwrap();

    let btn_local =
        import_rewriter::inject_metadata("class LocalButton {}\n", &btn_hash, &"1".repeat(64));
    let dep_local =
        import_rewriter::inject_metadata("class LocalDep {}\n", &dep_hash, &"2".repeat(64));
    std::fs::write(&btn_path, &btn_local).unwrap();
    std::fs::write(&dep_path, &dep_local).unwrap();
    (
        btn_local,
        dep_local,
        btn_code.to_string(),
        dep_code.to_string(),
        btn_path,
    )
}

#[test]
fn test_diff_auto_yes_skips_locally_modified_tracked_file() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let (btn_local, dep_local, _, _, btn_path) = setup_button_with_dep_registry(temp_dir.path());

    // diff button -y (accept=false, auto_yes=true) must NOT overwrite locally modified files.
    assert!(run(Some("button"), false, false, true).is_ok());
    assert_eq!(std::fs::read_to_string(&btn_path).unwrap(), btn_local);
    assert!(
        !temp_dir
            .path()
            .join("lib/ui/button/just_button.dart.bak")
            .exists()
    );
    assert_eq!(
        std::fs::read_to_string(temp_dir.path().join("lib/ui/shared/just_dep.dart")).unwrap(),
        dep_local
    );
}

#[test]
fn test_diff_accept_overwrites_root_only_not_transitive_dependency() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let (btn_local, dep_local, btn_remote, _, btn_path) =
        setup_button_with_dep_registry(temp_dir.path());

    // diff button --accept (accept=true, auto_yes=false) overwrites button with .bak,
    // but skips the locally modified transitive dependency whose diff was never displayed.
    assert!(run(Some("button"), false, true, false).is_ok());

    let bak_path = temp_dir.path().join("lib/ui/button/just_button.dart.bak");
    assert!(
        bak_path.exists(),
        "diff --accept must write .bak before overwriting"
    );
    assert_eq!(std::fs::read_to_string(&bak_path).unwrap(), btn_local);
    assert!(
        std::fs::read_to_string(&btn_path)
            .unwrap()
            .contains(btn_remote.trim())
    );
    assert_eq!(
        std::fs::read_to_string(temp_dir.path().join("lib/ui/shared/just_dep.dart")).unwrap(),
        dep_local,
        "diff --accept must not overwrite transitive dependency"
    );
    assert!(
        !temp_dir
            .path()
            .join("lib/ui/shared/just_dep.dart.bak")
            .exists()
    );
}

#[test]
fn test_diff_no_arg_checks_only_installed_components() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let reg_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(reg_dir.join("components/button")).unwrap();
    let btn_code = "class JustButton {}\n";
    let btn_hash = sha256_hex(btn_code.as_bytes());
    std::fs::write(reg_dir.join("components/button/just_button.dart"), btn_code).unwrap();
    // Uninstalled `card` component intentionally has NO file in the registry.
    let index_json = serde_json::json!({
        "version": "1.0.0",
        "components": [
            {
                "name": "button",
                "version": "1.0.0",
                "files": { "default": [{ "name": "just_button.dart", "path": "components/button/just_button.dart", "checksum": format!("sha256:{btn_hash}") }] }
            },
            {
                "name": "card",
                "version": "1.0.0",
                "files": { "default": [{ "name": "just_card.dart", "path": "components/card/just_card.dart", "checksum": format!("sha256:{}", "b".repeat(64)) }] }
            }
        ]
    });
    std::fs::write(
        reg_dir.join("index.json"),
        serde_json::to_string(&index_json).unwrap(),
    )
    .unwrap();
    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    let btn_path = temp_dir.path().join("lib/ui/button/just_button.dart");
    std::fs::create_dir_all(btn_path.parent().unwrap()).unwrap();
    std::fs::write(&btn_path, btn_code).unwrap();

    assert!(run(None, false, true, true).is_ok());
    assert!(
        !temp_dir.path().join("lib/ui/card/just_card.dart").exists(),
        "no-arg diff must never install uninstalled registry components"
    );
}

#[test]
fn test_diff_auto_yes_does_not_mutate_disk_or_install_missing() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code = "class JustButton {}\n";
    let reg_dir = write_test_registry_with_button(
        temp_dir.path(),
        Some(code),
        &sha256_hex(code.as_bytes()),
        &serde_json::json!({ "extra_pkg": "^1.0.0" }),
    );
    let original_pubspec = "name: test_app\ndependencies:\n  flutter:\n    sdk: flutter\n";
    std::fs::write("pubspec.yaml", original_pubspec).unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
            reg_dir.display()
        ),
    )
    .unwrap();

    // Missing component: `diff button -y` must NOT install it or edit pubspec.yaml.
    assert!(run(Some("button"), false, false, true).is_ok());
    assert!(
        !temp_dir
            .path()
            .join("lib/ui/button/just_button.dart")
            .exists()
    );
    assert_eq!(
        std::fs::read_to_string("pubspec.yaml").unwrap(),
        original_pubspec
    );

    // Outdated tracked component: `diff button -y` must NOT update it or create .bak.
    let old_code = "class OldButton {}\n";
    let old_hash = sha256_hex(old_code.as_bytes());
    let local_path = temp_dir.path().join("lib/ui/button/just_button.dart");
    std::fs::create_dir_all(local_path.parent().unwrap()).unwrap();
    let tracked_old = import_rewriter::inject_metadata(old_code, &old_hash, &old_hash);
    std::fs::write(&local_path, &tracked_old).unwrap();

    assert!(run(Some("button"), false, false, true).is_ok());
    assert_eq!(std::fs::read_to_string(&local_path).unwrap(), tracked_old);
    assert!(
        !temp_dir
            .path()
            .join("lib/ui/button/just_button.dart.bak")
            .exists()
    );
    assert_eq!(
        std::fs::read_to_string("pubspec.yaml").unwrap(),
        original_pubspec
    );
}

#[test]
fn test_diff_invalid_yaml_and_unsupported_version() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write(JustUIConfig::CONFIG_FILE_NAME, "bad: [yaml:").unwrap();
    let err = run(Some("button"), false, false, false).unwrap_err();
    assert!(err.chain().any(|c| matches!(
        c.downcast_ref::<crate::errors::ConfigError>(),
        Some(crate::errors::ConfigError::Yaml { .. })
    )));

    std::fs::write(JustUIConfig::CONFIG_FILE_NAME, "version: 2\n").unwrap();
    let err = run(Some("button"), false, false, false).unwrap_err();
    assert!(err.chain().any(|c| matches!(
        c.downcast_ref::<crate::errors::ConfigError>(),
        Some(crate::errors::ConfigError::UnsupportedVersion {
            found: 2,
            max_supported: 1
        })
    )));
}

#[test]
fn test_diff_verbose_still_applies_accept() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = crate::utils::trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let (btn_local, _, btn_remote, _, btn_path) = setup_button_with_dep_registry(temp_dir.path());
    assert!(run(Some("button"), true, true, false).is_ok());
    let bak_path = temp_dir.path().join("lib/ui/button/just_button.dart.bak");
    assert_eq!(std::fs::read_to_string(&bak_path).unwrap(), btn_local);
    assert!(
        std::fs::read_to_string(&btn_path)
            .unwrap()
            .contains(btn_remote.trim())
    );
}

fn make_interactive_theme_fixture(
    theme_code: &str,
) -> (
    crate::registry::RegistryComponent,
    RegistryIndex,
    JustUIConfig,
    Sha256Hex,
) {
    let theme_hash = Sha256Hex::from_bytes(theme_code.as_bytes());
    let component = crate::registry::RegistryComponent {
        name: "btn".to_string(),
        version: "1.0.0".to_string(),
        description: "Button".to_string(),
        category: "primitive".to_string(),
        internal: false,
        supported_presets: vec!["default".to_string()],
        registry_dependencies: vec![],
        pub_dependencies: std::collections::HashMap::from([(
            "needed_pkg".to_string(),
            "^1.0.0".to_string(),
        )]),
        files: std::collections::HashMap::from([(
            "default".to_string(),
            vec![crate::registry::RegistryFile {
                name: "just_btn_theme.dart".to_string(),
                path: "components/btn/just_btn_theme.dart".to_string(),
                checksum: format!("sha256:{theme_hash}"),
            }],
        )]),
    };
    let index = RegistryIndex {
        version: "1.0.0".to_string(),
        presets: vec!["default".to_string()],
        components: vec![component.clone()],
    };
    let config = JustUIConfig {
        components_dir: "lib/ui".to_string(),
        tokens_dir: "lib/tokens".to_string(),
        shared_dir: "lib/ui/shared".to_string(),
        ..JustUIConfig::default()
    };
    (component, index, config, theme_hash)
}

fn setup_interactive_theme_workspace(
    root: &std::path::Path,
    theme_code: &str,
    old_local: &str,
) -> (
    crate::registry::RegistryComponent,
    RegistryIndex,
    JustUIConfig,
    Vec<DiffFileStatus>,
    std::collections::HashMap<usize, String>,
) {
    let (component, index, config, theme_hash) = make_interactive_theme_fixture(theme_code);
    std::fs::write(
        "pubspec.yaml",
        "name: test_app\ndependencies:\n  flutter:\n    sdk: flutter\n",
    )
    .unwrap();
    std::fs::create_dir_all("lib/tokens/theme").unwrap();
    std::fs::write(
        "lib/tokens/theme/theme_data_material.dart",
        "// CLI:REGISTER_EXTENSIONS\n",
    )
    .unwrap();
    let local_rel = ProjectRelPath::new("lib/ui/btn/just_btn_theme.dart").unwrap();
    let local_path = root.join(local_rel.as_path());
    std::fs::create_dir_all(local_path.parent().unwrap()).unwrap();
    std::fs::write(&local_path, old_local).unwrap();
    let statuses = vec![DiffFileStatus {
        file: component.files["default"][0].clone(),
        target_path: local_rel,
        status_type: DiffStatusType::LocallyModified,
        local_content: old_local.to_string(),
        expected_hash: theme_hash,
    }];
    let map = std::collections::HashMap::from([(0usize, theme_code.to_string())]);
    (component, index, config, statuses, map)
}

#[test]
fn test_diff_interactive_apply_checks_pub_deps_writes_backup_and_registers_theme() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    let theme_code = "class JustBtnTheme extends ThemeExtension<JustBtnTheme> {}\n";
    let old_local = "class OldBtnTheme {}\n";
    let (component, index, config, statuses, map) =
        setup_interactive_theme_workspace(temp_dir.path(), theme_code, old_local);
    let local_path = temp_dir.path().join("lib/ui/btn/just_btn_theme.dart");
    let original_pubspec = std::fs::read_to_string("pubspec.yaml").unwrap();

    let err = apply_interactive_changes(
        &component,
        &index,
        &config,
        "lib/ui/btn",
        &statuses,
        &[0],
        &map,
        false,
    )
    .unwrap_err();
    assert_eq!(crate::errors::exit_code_for_error(&err), 2, "{err:#}");
    assert_eq!(std::fs::read_to_string(&local_path).unwrap(), old_local);
    assert_eq!(
        std::fs::read_to_string("pubspec.yaml").unwrap(),
        original_pubspec
    );

    let applied = apply_interactive_changes(
        &component,
        &index,
        &config,
        "lib/ui/btn",
        &statuses,
        &[0],
        &map,
        true,
    )
    .unwrap();
    assert_eq!(applied, 1);
    assert_eq!(
        std::fs::read_to_string(temp_dir.path().join("lib/ui/btn/just_btn_theme.dart.bak"))
            .unwrap(),
        old_local
    );
    assert!(
        std::fs::read_to_string("pubspec.yaml")
            .unwrap()
            .contains("needed_pkg")
    );
    let registered = std::fs::read_to_string("lib/tokens/theme/theme_data_material.dart").unwrap();
    assert!(registered.contains("package:test_app/ui/btn/just_btn_theme.dart"));
    assert!(registered.contains("JustBtnTheme.defaults"));
}

#[test]
fn test_diff_line_diff_uses_similar_snapshot() {
    let _lock = crate::utils::lock_test_mutex();
    logger::init(false, 0, true);
    let local = "class JustButton {\n  final String label;\n  const JustButton({required this.label});\n}\n";
    let remote = "class JustButton {\n  final String label;\n  final bool disabled;\n  const JustButton({required this.label});\n}\n";
    let rendered = format_line_diff_lines("just_button.dart", local, remote).join("\n");
    insta::assert_snapshot!("line_diff_similar_insertion", rendered);
}
