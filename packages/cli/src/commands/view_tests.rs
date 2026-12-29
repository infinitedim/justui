use super::*;

#[test]
fn test_view_run_uninitialized() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    assert!(run("button".to_string(), None, false, true).is_err());

    let registry_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

    let multiline_code = (0..105)
        .map(|i| format!("// line {i}"))
        .collect::<Vec<_>>()
        .join("\n");

    std::fs::write(
        registry_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "0.1.0",
            "presets": ["default"],
            "components": [
                {
                    "name": "button",
                    "version": "0.1.0",
                    "description": "Button",
                    "category": "primitives",
                    "supportedPresets": ["default"],
                    "registryDependencies": ["pressable"],
                    "pubDependencies": {"flutter_svg": "^2.0.0"},
                    "files": {
                        "default": [
                            {
                                "name": "just_button.dart",
                                "path": "components/button/just_button.dart",
                                "checksum": "sha256:111"
                            },
                            {
                                "name": "just_button_theme.dart",
                                "path": "components/button/just_button_theme.dart",
                                "checksum": "sha256:222"
                            }
                        ]
                    }
                },
                {
                    "name": "pressable",
                    "version": "0.1.0",
                    "description": "Pressable component",
                    "category": "primitives",
                    "supportedPresets": ["default"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {}
                },
                {
                    "name": "empty_dep_comp",
                    "version": "1.0.0",
                    "description": "Empty deps",
                    "category": "primitives",
                    "supportedPresets": ["default"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [
                            {
                                "name": "missing_file.dart",
                                "path": "components/button/missing_file.dart",
                                "checksum": "sha256:333"
                            }
                        ]
                    }
                }
            ]
        }))
        .unwrap(),
    )
    .unwrap();

    std::fs::write(
        registry_dir.join("components/button/just_button.dart"),
        multiline_code,
    )
    .unwrap();
    std::fs::write(
        registry_dir.join("components/button/just_button_theme.dart"),
        "class Theme {}",
    )
    .unwrap();
    std::fs::write("pubspec.yaml", "name: test_app").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();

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
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
    let code1 = "class JustButton {\n  final int count = 1;\n}\n";
    let code2 = "class JustButtonTheme {}\n";

    std::fs::write(
        registry_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "0.1.0",
            "presets": ["default"],
            "components": [{
                "name": "button",
                "version": "0.1.0",
                "description": "Button",
                "category": "primitives",
                "supportedPresets": ["default"],
                "registryDependencies": [],
                "pubDependencies": {},
                "files": {
                    "default": [
                        {
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": "sha256:111"
                        },
                        {
                            "name": "just_button_theme.dart",
                            "path": "components/button/just_button_theme.dart",
                            "checksum": "sha256:222"
                        }
                    ]
                }
            }]
        }))
        .unwrap(),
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
    std::fs::write("pubspec.yaml", "name: test_app").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();

    // Single file with --raw
    let mut single_out = Vec::new();
    run_with_stdout(
        "button".to_string(),
        Some("just_button.dart".to_string()),
        true,
        false,
        |line| single_out.push(line.to_string()),
    )
    .unwrap();
    assert_eq!(single_out, vec![code1.strip_suffix('\n').unwrap()]);

    // Multiple files with --raw and auto_yes=false
    let mut multi_out = Vec::new();
    run_with_stdout("button".to_string(), None, true, false, |line| {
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
    assert!(!joined.contains('╔'));
    assert!(!joined.contains('║'));
    assert!(!joined.contains('│'));
    assert!(!joined.contains('─'));
    assert!(!joined.contains("Category"));
    assert!(!joined.contains("Show next file?"));
}
