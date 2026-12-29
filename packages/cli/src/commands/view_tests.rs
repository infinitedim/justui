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

    assert!(run("button".to_string(), None, false, true).is_err());

    let multiline_code = (0..105)
        .map(|i| format!("// line {i}"))
        .collect::<Vec<_>>()
        .join("\n");
    setup_button_registry(temp_dir.path(), "Button", &multiline_code, "class Theme {}");

    assert!(run("button".to_string(), None, false, true).is_ok());
    assert!(
        run(
            "button".to_string(),
            Some("just_button.dart".to_string()),
            false,
            true
        )
        .is_ok()
    );
    assert!(
        run(
            "button".to_string(),
            Some("nonexistent.dart".to_string()),
            false,
            true
        )
        .is_err()
    );
    assert!(run("btn".to_string(), None, false, true).is_err());
    assert!(run("xyz_123_456".to_string(), None, false, true).is_err());
    assert!(run("empty_dep_comp".to_string(), None, false, true).is_err());
}

#[test]
fn test_view_raw_outputs_exact_content_without_chrome() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = trust_store::TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let code1 = "class JustButton {\n  final int count = 1;\n}\n";
    let code2 = "class JustButtonTheme {}\n";
    setup_button_registry(temp_dir.path(), "Button", code1, code2);

    let mut single_out = Vec::new();
    run_with_options(
        "button".to_string(),
        Some("just_button.dart".to_string()),
        true,
        false,
        false,
        |line| single_out.push(line.to_string()),
    )
    .unwrap();
    assert_eq!(single_out, vec![code1.strip_suffix('\n').unwrap()]);

    let mut multi_out = Vec::new();
    run_with_options("button".to_string(), None, true, false, false, |line| {
        multi_out.push(line.to_string());
    })
    .unwrap();
    let joined = multi_out.join("\n");
    assert_eq!(
        multi_out,
        vec![
            code1.strip_suffix('\n').unwrap(),
            code2.strip_suffix('\n').unwrap()
        ]
    );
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

    let untrusted_err = run_with_options("button".to_string(), None, true, true, false, |_| {})
        .expect_err("view must require trust for custom registries");
    assert_eq!(crate::errors::exit_code_for_error(&untrusted_err), 2);

    let _trust = trust_store::TestTrustGuard::new();
    std::fs::write(
        registry_dir.join("components/button/just_button.dart"),
        "tampered content",
    )
    .unwrap();
    let mut emitted = Vec::new();
    let integrity_err = run_with_options("button".to_string(), None, true, true, false, |line| {
        emitted.push(line.to_string());
    })
    .expect_err("view must reject checksum mismatches");
    assert_eq!(crate::errors::exit_code_for_error(&integrity_err), 4);
    assert!(emitted.is_empty());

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
    run_with_options("button".to_string(), None, false, true, true, |line| {
        formatted.push(line.to_string());
    })
    .unwrap();
    let formatted_joined = formatted.join("\n");
    assert!(!formatted_joined.contains('\x1b'));
    assert!(!formatted_joined.contains('\u{202e}'));

    let mut raw_tty = Vec::new();
    run_with_options(
        "button".to_string(),
        Some("just_button.dart".to_string()),
        true,
        true,
        true,
        |line| raw_tty.push(line.to_string()),
    )
    .unwrap();
    assert!(!raw_tty[0].contains('\x1b'));
    assert!(!raw_tty[0].contains('\u{202e}'));
    assert!(raw_tty[0].contains('\n'));

    let mut raw_piped = Vec::new();
    run_with_options(
        "button".to_string(),
        Some("just_button.dart".to_string()),
        true,
        true,
        false,
        |line| raw_piped.push(line.to_string()),
    )
    .unwrap();
    assert_eq!(raw_piped, vec![bad_code.strip_suffix('\n').unwrap()]);
}
