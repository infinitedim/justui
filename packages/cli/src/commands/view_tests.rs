use super::*;

fn sha256_prefixed(content: &str) -> String {
    format!("sha256:{}", Sha256Hex::from_bytes(content.as_bytes()))
}

fn write_config(registry_dir: &std::path::Path) {
    std::fs::write("pubspec.yaml", "name: test_app").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();
}

fn button_registry_index(description: &str, code1: &str, code2: &str) -> serde_json::Value {
    serde_json::json!({
        "version": "0.1.0",
        "presets": ["default"],
        "components": [
            {
                "name": "button",
                "version": "0.1.0",
                "description": description,
                "category": "primitives",
                "supportedPresets": ["default"],
                "registryDependencies": ["pressable"],
                "pubDependencies": {"flutter_svg": "^2.0.0"},
                "files": {
                    "default": [
                        {"name": "just_button.dart", "path": "components/button/just_button.dart", "checksum": sha256_prefixed(code1)},
                        {"name": "just_button_theme.dart", "path": "components/button/just_button_theme.dart", "checksum": sha256_prefixed(code2)}
                    ]
                }
            },
            {
                "name": "pressable", "version": "0.1.0", "description": "Pressable component",
                "category": "primitives", "supportedPresets": ["default"],
                "registryDependencies": [], "pubDependencies": {}, "files": {}
            },
            {
                "name": "empty_dep_comp", "version": "1.0.0", "description": "Empty deps",
                "category": "primitives", "supportedPresets": ["default"],
                "registryDependencies": [], "pubDependencies": {},
                "files": {"default": [{"name": "missing_file.dart", "path": "components/button/missing_file.dart", "checksum": sha256_prefixed("")}]}
            }
        ]
    })
}

fn setup_button_registry(
    root: &std::path::Path,
    description: &str,
    code1: &str,
    code2: &str,
) -> std::path::PathBuf {
    let registry_dir = root.join("registry");
    std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
    let index = button_registry_index(description, code1, code2);
    std::fs::write(
        registry_dir.join("index.json"),
        serde_json::to_string(&index).unwrap(),
    )
    .unwrap();
    std::fs::write(
        registry_dir.join("components/button/just_button.dart"),
        code1,
    )
    .unwrap();
    std::fs::write(
        registry_dir.join("components/button/just_button_theme.dart"),
        code2,
    )
    .unwrap();
    write_config(&registry_dir);
    registry_dir
}

#[test]
fn test_view_run_uninitialized_and_lookup_paths() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    assert!(run("button", None, false, true).is_err());

    let multiline_code = (0..105)
        .map(|i| format!("// line {i}"))
        .collect::<Vec<_>>()
        .join("\n");
    setup_button_registry(temp_dir.path(), "Button", &multiline_code, "class Theme {}");

    assert!(run("button", None, false, true).is_ok());
    assert!(run("button", Some("just_button.dart"), false, true).is_ok());
    assert!(run("button", Some("nonexistent.dart"), false, true).is_err());
    let missing_err = run("btn", None, false, true).unwrap_err();
    assert!(missing_err.downcast_ref::<RegistryError>().is_some());
    assert!(run("xyz_123_456", None, false, true).is_err());
    assert!(run("empty_dep_comp", None, false, true).is_err());
}

#[test]
fn test_view_raw_outputs_exact_content_without_chrome() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code1 = "class JustButton {\n  final int count = 1;\n}\n";
    let code2 = "class JustButtonTheme {}";
    setup_button_registry(temp_dir.path(), "Button", code1, code2);

    let mut single_out = Vec::new();
    run_with_options(
        "button",
        Some("just_button.dart"),
        true,
        false,
        false,
        |_| panic!("raw mode must not emit formatted lines"),
        |bytes| {
            single_out.push(String::from_utf8(bytes.to_vec()).unwrap());
            Ok(())
        },
    )
    .unwrap();
    assert_eq!(single_out, vec![code1]);

    let mut multi_out = Vec::new();
    run_with_options(
        "button",
        None,
        true,
        false,
        false,
        |_| panic!("raw mode must not emit formatted lines"),
        |bytes| {
            multi_out.push(String::from_utf8(bytes.to_vec()).unwrap());
            Ok(())
        },
    )
    .unwrap();
    let joined = multi_out.concat();
    assert_eq!(multi_out, vec![code1, code2]);
    for chrome in ["╔", "║", "│", "─", "Category", "Show next file?"] {
        assert!(!joined.contains(chrome));
    }
}

#[test]
fn test_view_enforces_trust_and_checksum() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());
    trust_store::set_test_config_dir(Some(temp_dir.path().join("config")));

    let registry_dir = setup_button_registry(
        temp_dir.path(),
        "Button",
        "class JustButton {}\n",
        "class Theme {}\n",
    );

    let untrusted_err = run_with_options("button", None, true, true, false, |_| {}, |_| Ok(()))
        .expect_err("view must require trust for custom registries");
    assert_eq!(crate::errors::exit_code_for_error(&untrusted_err), 2);

    let _trust = trust_store::TestTrustGuard::new();
    std::fs::write(
        registry_dir.join("components/button/just_button.dart"),
        "tampered content",
    )
    .unwrap();
    let mut emitted_lines = Vec::new();
    let mut emitted_raw = Vec::new();
    let integrity_err = run_with_options(
        "button",
        None,
        true,
        true,
        false,
        |line| emitted_lines.push(line.to_string()),
        |bytes| {
            emitted_raw.push(String::from_utf8(bytes.to_vec()).unwrap());
            Ok(())
        },
    )
    .expect_err("view must reject checksum mismatches");
    assert_eq!(crate::errors::exit_code_for_error(&integrity_err), 4);
    assert!(emitted_lines.is_empty());
    assert!(emitted_raw.is_empty());

    trust_store::set_test_config_dir(None);
}

#[test]
fn test_view_sanitizes_control_and_bidi_chars() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let bad_code = "class JustButton {}\n// \x1b[31mred\x1b[0m \u{202e}bidi\n";
    setup_button_registry(temp_dir.path(), "Button \x1b[32m", bad_code, "class T {}\n");

    let mut formatted = Vec::new();
    run_with_options(
        "button",
        None,
        false,
        true,
        true,
        |line| formatted.push(line.to_string()),
        |_| Ok(()),
    )
    .unwrap();
    let formatted_joined = formatted.join("\n");
    assert!(!formatted_joined.contains('\x1b'));
    assert!(!formatted_joined.contains('\u{202e}'));

    let mut raw_tty = Vec::new();
    run_with_options(
        "button",
        Some("just_button.dart"),
        true,
        true,
        true,
        |_| {},
        |bytes| {
            raw_tty.push(String::from_utf8(bytes.to_vec()).unwrap());
            Ok(())
        },
    )
    .unwrap();
    assert!(!raw_tty[0].contains('\x1b'));
    assert!(!raw_tty[0].contains('\u{202e}'));
    assert!(raw_tty[0].ends_with('\n'));

    let mut raw_piped = Vec::new();
    run_with_options(
        "button",
        Some("just_button.dart"),
        true,
        true,
        false,
        |_| {},
        |bytes| {
            raw_piped.push(String::from_utf8(bytes.to_vec()).unwrap());
            Ok(())
        },
    )
    .unwrap();
    assert_eq!(raw_piped, vec![bad_code]);
}

#[test]
fn test_view_validates_file_before_header_and_rejects_bad_config() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    setup_button_registry(
        temp_dir.path(),
        "Button",
        "class JustButton {}",
        "class T {}",
    );
    let mut emitted = Vec::new();
    let err = run_with_options(
        "button",
        Some("missing.dart"),
        false,
        true,
        false,
        |line| emitted.push(line.to_string()),
        |_| Ok(()),
    )
    .expect_err("missing --file must fail");
    assert!(err.to_string().contains("missing.dart"));
    assert!(
        emitted.is_empty(),
        "header must not print before --file is validated"
    );

    std::fs::write(JustUIConfig::CONFIG_FILE_NAME, "[invalid yaml").unwrap();
    let cfg_err =
        run("button", None, false, true).expect_err("invalid justui.config.yaml must fail");
    assert_eq!(crate::errors::exit_code_for_error(&cfg_err), 1);
}
