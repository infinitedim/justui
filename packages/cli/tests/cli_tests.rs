#![expect(
    clippy::similar_names,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use std::collections::HashMap;

use justui_cli::config::JustUIConfig;
use justui_cli::registry::{RegistryComponent, RegistryFile, RegistryIndex};
use justui_cli::utils::diff_formatter;
use justui_cli::utils::import_rewriter;

#[test]
fn config_parses_from_yaml_correctly() {
    let yaml = r"
components_dir: custom/ui
tokens_dir: custom/tokens
registry_url: http://example.com/reg
";
    let config = JustUIConfig::from_yaml(yaml);
    assert_eq!(config.components_dir, "custom/ui");
    assert_eq!(config.tokens_dir, "custom/tokens");
    assert_eq!(config.registry_url, "http://example.com/reg");
}

#[test]
fn config_falls_back_to_defaults_on_invalid_yaml() {
    let config = JustUIConfig::from_yaml("invalid yaml map: [[[");
    assert_eq!(config.components_dir, "lib/widgets");
    assert_eq!(config.tokens_dir, "lib/tokens");
    assert_eq!(config.shared_dir, "lib/widgets/shared");
}

#[test]
fn config_parses_shared_dir_from_yaml() {
    let yaml = r"
components_dir: lib/ui
tokens_dir: lib/tokens
shared_dir: lib/ui/common
registry_url: http://example.com/reg
";
    let config = JustUIConfig::from_yaml(yaml);
    assert_eq!(config.shared_dir, "lib/ui/common");
}

#[test]
fn config_falls_back_shared_dir_to_components_plus_shared() {
    let yaml = r"
components_dir: lib/custom
tokens_dir: lib/tokens
registry_url: http://example.com/reg
";
    let config = JustUIConfig::from_yaml(yaml);
    assert_eq!(config.shared_dir, "lib/custom/shared");
}

#[test]
fn config_to_yaml_string_contains_comment_block() {
    let config = JustUIConfig::default();
    let yaml = config.to_yaml_string();
    assert!(yaml.contains("# JustUI Scaffolding Configuration"));
    assert!(yaml.contains("# Version 1"));
    assert!(yaml.contains("components_dir:"));
    assert!(yaml.contains("tokens_dir:"));
    assert!(yaml.contains("shared_dir:"));
    assert!(yaml.contains("registry_url:"));
}

#[test]
fn normalize_shared_file_name_strips_prefix() {
    assert_eq!(
        import_rewriter::normalize_shared_file_name("_shared_pressable.dart"),
        "just_pressable.dart"
    );
    assert_eq!(
        import_rewriter::normalize_shared_file_name("just_button.dart"),
        "just_button.dart"
    );
    assert_eq!(
        import_rewriter::normalize_shared_file_name("_shared_base.dart"),
        "just_base.dart"
    );
}

#[test]
fn parse_metadata_extracts_hashes() {
    let hash_a = "a".repeat(64);
    let hash_b = "b".repeat(64);
    let content = format!("// justui-meta: registry={hash_a} local={hash_b}\nsome dart code\n");
    let meta = import_rewriter::parse_metadata(&content).unwrap();
    assert_eq!(meta.registry_hash, hash_a);
    assert_eq!(meta.local_hash, hash_b);
}

#[test]
fn parse_metadata_returns_none_when_absent() {
    assert!(import_rewriter::parse_metadata("just dart code").is_none());
}

#[test]
fn strip_metadata_removes_header() {
    let hash_a = "a".repeat(64);
    let hash_b = "b".repeat(64);
    let content = format!("// justui-meta: registry={hash_a} local={hash_b}\nsome dart code\n");
    let stripped = import_rewriter::strip_metadata(&content);
    assert_eq!(stripped, "some dart code\n");
}

#[test]
fn inject_metadata_prepends_header() {
    let hash_r = "a".repeat(64);
    let hash_l = "b".repeat(64);
    let result = import_rewriter::inject_metadata("some code\n", &hash_r, &hash_l);
    assert!(result.starts_with("// justui-meta: registry="));
    assert!(result.contains(&format!("registry={hash_r} local={hash_l}")));
    assert!(result.ends_with("some code\n"));
}

#[test]
fn inject_metadata_strips_existing_before_prepend() {
    let hash_r1 = "a".repeat(64);
    let hash_l1 = "b".repeat(64);
    let hash_r2 = "c".repeat(64);
    let hash_l2 = "d".repeat(64);
    let with_meta = import_rewriter::inject_metadata("code\n", &hash_r1, &hash_l1);
    let re_injected = import_rewriter::inject_metadata(&with_meta, &hash_r2, &hash_l2);

    assert_eq!(
        re_injected
            .lines()
            .filter(|l| l.starts_with("// justui-meta:"))
            .count(),
        1
    );
    assert!(re_injected.contains(&hash_r2));
}

#[test]
fn rewrite_skips_package_and_dart_imports() {
    let index = RegistryIndex {
        version: "1".to_string(),
        presets: vec!["default".to_string()],
        components: vec![],
    };
    let content = "import 'package:flutter/widgets.dart';\nimport 'dart:io';\n";
    let result = import_rewriter::rewrite(
        content,
        "components/button/just_button.dart",
        "button",
        &index,
        "lib/widgets",
        "lib/tokens",
        "lib/widgets/shared",
        "default",
        "my_app",
    );
    assert_eq!(result, content);
}

#[test]
fn rewrite_converts_theme_import_to_package() {
    let index = RegistryIndex {
        version: "1".to_string(),
        presets: vec!["default".to_string()],
        components: vec![],
    };
    let content = "import '../theme/theme_provider.dart';\n";
    let result = import_rewriter::rewrite(
        content,
        "components/button/just_button.dart",
        "button",
        &index,
        "lib/widgets",
        "lib/tokens",
        "lib/widgets/shared",
        "default",
        "my_app",
    );
    assert!(result.contains("import 'package:my_app/core/just_ui_core.dart';"));
}

#[test]
fn rewrite_computes_relative_path_for_component_import() {
    let index = RegistryIndex {
        version: "1".to_string(),
        presets: vec!["default".to_string()],
        components: vec![
            RegistryComponent {
                name: "button".to_string(),
                version: "0.1.0".to_string(),
                description: String::new(),
                category: "primitives".to_string(),
                internal: false,
                supported_presets: vec!["default".to_string()],
                registry_dependencies: vec![],
                pub_dependencies: HashMap::new(),
                files: HashMap::from([(
                    "default".to_string(),
                    vec![RegistryFile {
                        name: "just_button.dart".to_string(),
                        path: "components/button/just_button.dart".to_string(),
                        checksum: "sha256:aabbcc".to_string(),
                    }],
                )]),
            },
            RegistryComponent {
                name: "spacing".to_string(),
                version: "0.1.0".to_string(),
                description: String::new(),
                category: "tokens".to_string(),
                internal: false,
                supported_presets: vec!["default".to_string()],
                registry_dependencies: vec![],
                pub_dependencies: HashMap::new(),
                files: HashMap::from([(
                    "default".to_string(),
                    vec![RegistryFile {
                        name: "spacing.dart".to_string(),
                        path: "tokens/spacing.dart".to_string(),
                        checksum: "sha256:ddeeff".to_string(),
                    }],
                )]),
            },
        ],
    };

    let content = "import '../../tokens/spacing.dart';\n";
    let result = import_rewriter::rewrite(
        content,
        "components/button/just_button.dart",
        "button",
        &index,
        "lib/widgets",
        "lib/tokens",
        "lib/widgets/shared",
        "default",
        "my_app",
    );

    assert!(
        result.contains("import '../../tokens/spacing.dart';"),
        "got: {result}"
    );
}

#[test]
fn test_zero_dep_package_import_rewriting() {
    let index = RegistryIndex {
        version: "1".to_string(),
        presets: vec!["default".to_string()],
        components: vec![],
    };
    let content = "import 'package:just_ui_tokens/just_ui_tokens.dart';\nimport 'package:just_ui_core/just_ui_core.dart';\n";
    let result = import_rewriter::rewrite(
        content,
        "components/button/just_button.dart",
        "button",
        &index,
        "lib/widgets",
        "lib/tokens",
        "lib/widgets/shared",
        "default",
        "my_cool_app",
    );
    // When core/just_ui_core.dart is imported, redundant tokens import is pruned
    assert!(!result.contains("import 'package:my_cool_app/tokens/just_ui_tokens.dart';"));
    assert!(result.contains("import 'package:my_cool_app/core/just_ui_core.dart';"));
}

#[test]
fn calculate_diff_detects_unchanged() {
    let diff = diff_formatter::calculate_diff("line1\nline2\n", "line1\nline2\n");
    assert!(
        diff.iter()
            .all(|d| matches!(d.kind, diff_formatter::DiffKind::Unchanged))
    );
}

#[test]
fn calculate_diff_detects_additions() {
    let diff = diff_formatter::calculate_diff("", "added\n");
    assert!(
        diff.iter()
            .any(|d| matches!(d.kind, diff_formatter::DiffKind::Added))
    );
}

#[test]
fn calculate_diff_detects_removals() {
    let diff = diff_formatter::calculate_diff("removed\n", "");
    assert!(
        diff.iter()
            .any(|d| matches!(d.kind, diff_formatter::DiffKind::Removed))
    );
}

#[test]
fn calculate_diff_normalizes_crlf() {
    let diff = diff_formatter::calculate_diff("line1\r\nline2\r\n", "line1\nline2\n");
    assert!(
        diff.iter()
            .all(|d| matches!(d.kind, diff_formatter::DiffKind::Unchanged))
    );
}

#[test]
fn registry_component_deserializes_internal_field() {
    let json = r#"{
        "version": "1",
        "components": [
            {
                "name": "button",
                "version": "0.1.0",
                "category": "primitives"
            },
            {
                "name": "pressable",
                "version": "0.1.0",
                "category": "shared",
                "internal": true
            }
        ]
    }"#;
    let index: RegistryIndex = serde_json::from_str(json).unwrap();
    assert!(!index.components[0].internal);
    assert!(index.components[1].internal);
}

#[cfg(test)]
mod cli_integration {
    use assert_cmd::Command;
    use predicates::prelude::*;
    use tempfile::TempDir;

    fn justui() -> Command {
        static NEXT_CONFIG_DIR: std::sync::atomic::AtomicUsize =
            std::sync::atomic::AtomicUsize::new(0);

        let mut cmd = Command::cargo_bin("justui").unwrap();
        cmd.env("JUSTUI_TRUST_REGISTRY", "1");
        // The trust store writes to the user config dir; keep it inside the
        // target dir so tests never touch (or need write access to) the real one.
        // Each run gets its own dir: parallel runs replacing the same store
        // file fail on Windows, which denies renaming over an open file.
        let id = NEXT_CONFIG_DIR.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        cmd.env(
            "JUSTUI_CONFIG_DIR",
            std::path::Path::new(env!("CARGO_TARGET_TMPDIR"))
                .join(format!("justui-config-{}-{id}", std::process::id())),
        );
        cmd
    }

    #[test]
    fn init_fails_without_pubspec() {
        let dir = TempDir::new().unwrap();
        justui()
            .current_dir(dir.path())
            .args(["init"])
            .assert()
            .failure()
            .code(1)
            .stderr(predicate::str::contains("No pubspec.yaml found"));
    }

    #[test]
    fn commands_fail_without_init_with_exit_code_1() {
        let dir = TempDir::new().unwrap();
        justui()
            .current_dir(dir.path())
            .args(["add", "button", "-y"])
            .assert()
            .failure()
            .code(1);

        justui()
            .current_dir(dir.path())
            .args(["diff"])
            .assert()
            .failure()
            .code(1);

        justui()
            .current_dir(dir.path())
            .args(["preset", "list"])
            .assert()
            .failure()
            .code(1);

        justui()
            .current_dir(dir.path())
            .args(["update", "-y"])
            .assert()
            .failure()
            .code(1);

        justui()
            .current_dir(dir.path())
            .args(["create", "my_widget"])
            .assert()
            .failure()
            .code(1);
    }

    #[test]
    fn global_quiet_flag_suppresses_logs() {
        let dir = TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test").unwrap();

        justui()
            .current_dir(dir.path())
            .args(["--quiet", "init", "-y"])
            .assert()
            .success()
            .stderr(predicate::str::contains("Bootstrap theme created").not());
    }

    #[test]
    fn global_no_color_flag_strips_ansi() {
        let dir = TempDir::new().unwrap();
        let assert = justui()
            .current_dir(dir.path())
            .args(["--no-color", "init"])
            .assert()
            .failure()
            .code(1);

        let output = assert.get_output();
        let stderr_str = String::from_utf8_lossy(&output.stderr);
        assert!(!stderr_str.contains("\x1B["));
    }

    #[test]
    fn init_with_preset_flag_creates_neobrutalism_theme() {
        let dir = TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test").unwrap();

        justui()
            .current_dir(dir.path())
            .args(["init", "--preset", "neo", "-y"])
            .assert()
            .success()
            .stderr(predicate::str::contains("Bootstrap theme created"));

        let theme =
            std::fs::read_to_string(dir.path().join("lib/core/theme/just_theme.dart")).unwrap();
        assert!(
            theme.contains("JustThemePreset.neobrutalism"),
            "theme file should contain neobrutalism preset, got: {theme}"
        );

        assert!(
            dir.path()
                .join("lib/tokens/colors/color_palette.dart")
                .exists(),
            "lib/tokens/colors/color_palette.dart should exist"
        );
        assert!(
            dir.path().join("lib/core/theme/theme_data.dart").exists(),
            "lib/core/theme/theme_data.dart should exist"
        );
        assert!(
            dir.path()
                .join("lib/core/overlay/just_overlay_controller.dart")
                .exists(),
            "lib/core/overlay/just_overlay_controller.dart should exist"
        );
    }

    #[test]
    fn init_already_initialized_warns() {
        let dir = TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test").unwrap();
        std::fs::write(dir.path().join("justui.config.yaml"), "components_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\nregistry_url: https://example.com\n").unwrap();

        justui()
            .current_dir(dir.path())
            .args(["init"])
            .assert()
            .stderr(predicate::str::contains("already exists in this project"));
    }

    #[test]
    fn list_requires_reachable_registry() {
        let dir = TempDir::new().unwrap();
        std::fs::write(dir.path().join("justui.config.yaml"), "components_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\nregistry_url: /nonexistent/registry\n").unwrap();

        justui()
            .current_dir(dir.path())
            .args(["list"])
            .assert()
            .stderr(predicate::str::contains("Failed to list components"));
    }

    #[test]
    fn add_with_local_registry_downloads_files() {
        let dir = TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        let button_content = "button_code";
        let hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(button_content.as_bytes());
            hex::encode(h.finalize())
        };

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "A button",
                    "category": "primitives",
                    "supportedPresets": ["default"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();
        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            button_content,
        )
        .unwrap();

        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: test\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["add", "button"])
            .assert()
            .success()
            .stderr(predicate::str::contains("added successfully"))
            .stderr(predicate::str::contains("button"))
            .stderr(predicate::str::contains("\u{2192}  button"));

        let written = dir.path().join("lib/ui/button/just_button.dart");
        assert!(written.exists(), "button file should have been written");
        let content = std::fs::read_to_string(&written).unwrap();
        let stripped = justui_cli::utils::import_rewriter::strip_metadata(&content);
        assert_eq!(stripped.trim(), button_content);
    }

    #[test]
    fn add_button_dry_run_does_not_show_summary() {
        let dir = TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        let button_content = "button_code";
        let hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(button_content.as_bytes());
            hex::encode(h.finalize())
        };

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "A button",
                    "category": "primitives",
                    "supportedPresets": ["default"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();
        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            button_content,
        )
        .unwrap();

        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: test\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["add", "button", "--dry-run"])
            .assert()
            .success()
            .stdout(predicate::str::contains("1 component(s) added successfully").not());
    }

    #[test]
    fn diff_fails_without_init() {
        let dir = TempDir::new().unwrap();
        justui()
            .current_dir(dir.path())
            .args(["diff", "button"])
            .assert()
            .stderr(predicate::str::contains("Project not initialized"));
    }

    #[test]
    fn create_fails_without_init() {
        let dir = TempDir::new().unwrap();
        justui()
            .current_dir(dir.path())
            .args(["create", "my_widget"])
            .assert()
            .failure()
            .code(1)
            .stderr(predicate::str::contains("Project not initialized"));
    }

    #[test]
    fn create_scaffolds_four_files() {
        let dir = TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            "components_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\nregistry_url: https://example.com\n",
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["create", "my_card"])
            .assert()
            .stderr(predicate::str::contains(
                "Scaffolded custom component \"MyCard\" successfully.",
            ));

        for file in &[
            "my_card_style.dart",
            "my_card_variants.dart",
            "my_card_theme.dart",
            "my_card.dart",
        ] {
            assert!(
                dir.path()
                    .join(format!("lib/widgets/my_card/{file}"))
                    .exists(),
                "{file} not found"
            );
        }
    }

    #[test]
    fn syntax_highlighter_highlights_dart_code() {
        let code = "void main() {\n  print('hello');\n}";
        let highlighted = justui_cli::utils::syntax_highlighter::highlight_code(code, "dart");
        assert_eq!(highlighted.len(), 3);

        assert!(highlighted[0].contains("\x1b["));
        assert!(highlighted[1].contains("\x1b["));
    }

    #[test]
    fn preset_list_and_info_commands_work() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button/default")).unwrap();

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default", "neobrutalism"],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "A button",
                    "category": "primitives",
                    "supportedPresets": ["default", "neobrutalism"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/default/just_button.dart",
                            "checksum": "sha256:aabbcc0000000000000000000000000000000000000000000000000000000000"
                        }],
                        "neobrutalism": [{
                            "name": "just_button.dart",
                            "path": "components/button/neobrutalism/just_button.dart",
                            "checksum": "sha256:ddeeff0000000000000000000000000000000000000000000000000000000000"
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: test\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();

        std::fs::write(
        dir.path().join("justui.config.yaml"),
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\npreset: default\n",
            registry_dir.display()
        ),
    )
    .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["preset", "--list"])
            .assert()
            .success()
            .stdout(predicates::str::contains("default (active)"))
            .stdout(predicates::str::contains("neobrutalism"));

        justui()
            .current_dir(dir.path())
            .args(["preset", "list"])
            .assert()
            .success()
            .stdout(predicates::str::contains("default (active)"))
            .stdout(predicates::str::contains("neobrutalism"));

        justui()
            .current_dir(dir.path())
            .args(["preset", "info", "default"])
            .assert()
            .success()
            .stderr(predicates::str::contains("Preset: default (active)"))
            .stdout(predicates::str::contains("Supported components"))
            .stdout(predicates::str::contains("button"));

        justui()
            .current_dir(dir.path())
            .args(["preset", "default"])
            .assert()
            .success()
            .stderr(predicates::str::contains("Preset: default (active)"))
            .stdout(predicates::str::contains("Supported components"))
            .stdout(predicates::str::contains("button"));
    }

    #[test]
    fn preset_apply_command_works() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button/default")).unwrap();
        std::fs::create_dir_all(registry_dir.join("components/button/neobrutalism")).unwrap();

        let default_content = "default_button_code";
        let neobrutalism_content = "neobrutalism_button_code";

        let default_hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(default_content.as_bytes());
            hex::encode(h.finalize())
        };
        let neobrutalism_hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(neobrutalism_content.as_bytes());
            hex::encode(h.finalize())
        };

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default", "neobrutalism"],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "A button",
                    "category": "primitives",
                    "supportedPresets": ["default", "neobrutalism"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/default/just_button.dart",
                            "checksum": format!("sha256:{}", default_hash)
                        }],
                        "neobrutalism": [{
                            "name": "just_button.dart",
                            "path": "components/button/neobrutalism/just_button.dart",
                            "checksum": format!("sha256:{}", neobrutalism_hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/default/just_button.dart"),
            default_content,
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/neobrutalism/just_button.dart"),
            neobrutalism_content,
        )
        .unwrap();

        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: test\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();

        std::fs::write(
        dir.path().join("justui.config.yaml"),
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\npreset: default\n",
            registry_dir.display()
        ),
    )
    .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["add", "button"])
            .assert()
            .success();

        let installed_file = dir.path().join("lib/ui/button/just_button.dart");
        assert!(installed_file.exists());
        let content = std::fs::read_to_string(&installed_file).unwrap();
        assert!(content.contains(default_content));

        std::fs::create_dir_all(dir.path().join("lib/core/theme")).unwrap();
        std::fs::write(
            dir.path().join("lib/core/theme/just_theme.dart"),
            "final justThemeLight = JustThemeData.fromSeed(\n  const Color(0xFF3B82F6),\n  isDark: false,\n);\n",
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["preset", "apply", "neobrutalism"])
            .assert()
            .code(2)
            .stderr(predicates::str::contains("use -y to run non-interactively"));

        justui()
            .current_dir(dir.path())
            .args(["preset", "apply", "neobrutalism", "--yes"])
            .assert()
            .success()
            .stderr(predicates::str::contains(
                "Preset \"neobrutalism\" applied successfully",
            ))
            .stderr(predicates::str::contains("Succeeded"));

        let config_content =
            std::fs::read_to_string(dir.path().join("justui.config.yaml")).unwrap();
        assert!(config_content.contains("preset: neobrutalism"));

        let content_after = std::fs::read_to_string(&installed_file).unwrap();
        assert!(content_after.contains(neobrutalism_content));

        let theme_after =
            std::fs::read_to_string(dir.path().join("lib/core/theme/just_theme.dart")).unwrap();
        assert!(theme_after.contains("preset: JustThemePreset.neobrutalism,"));
    }

    #[test]
    fn files_for_preset_aggregates_common_and_preset_files() {
        use justui_cli::registry::{RegistryComponent, RegistryFile};
        use std::collections::HashMap;

        let comp = RegistryComponent {
            name: "button".to_string(),
            version: "0.1.0".to_string(),
            description: String::new(),
            category: "primitive".to_string(),
            internal: false,
            supported_presets: vec!["default".to_string(), "neobrutalism".to_string()],
            registry_dependencies: vec![],
            pub_dependencies: HashMap::new(),
            files: HashMap::from([
                (
                    "common".to_string(),
                    vec![RegistryFile {
                        name: "just_button_style.dart".to_string(),
                        path: "components/button/just_button_style.dart".to_string(),
                        checksum: "sha256:111".to_string(),
                    }],
                ),
                (
                    "default".to_string(),
                    vec![RegistryFile {
                        name: "just_button.dart".to_string(),
                        path: "components/button/default/just_button.dart".to_string(),
                        checksum: "sha256:222".to_string(),
                    }],
                ),
            ]),
        };

        let files = comp.files_for_preset("default");
        assert_eq!(files.len(), 2);
        assert_eq!(files[0].name, "just_button_style.dart");
        assert_eq!(files[1].name, "just_button.dart");
    }

    #[test]
    fn info_search_view_and_list_commands_work() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
        std::fs::create_dir_all(registry_dir.join("components/input")).unwrap();

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [
                    {
                        "name": "button",
                        "version": "0.1.0",
                        "description": "Button component",
                        "category": "primitives",
                        "supportedPresets": ["default"],
                        "registryDependencies": [],
                        "pubDependencies": {},
                        "files": {
                            "default": [{
                                "name": "just_button.dart",
                                "path": "components/button/just_button.dart",
                                "checksum": "sha256:ca890f2270338c2d66e19d5267b5a50bbd5d501cbd6babb8f0495702cea5c2a5"
                            }]
                        }
                    },
                    {
                        "name": "input",
                        "version": "0.1.0",
                        "description": "Text input component",
                        "category": "forms",
                        "supportedPresets": ["default"],
                        "registryDependencies": [],
                        "pubDependencies": {},
                        "files": {
                            "default": [{
                                "name": "just_input.dart",
                                "path": "components/input/just_input.dart",
                                "checksum": "sha256:b3828c0a8e29e414ff9d8cb1016a1d2fd7eb48578bc5ca118baeaac7fdcf754f"
                            }]
                        }
                    }
                ]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            "class JustButton {}",
        )
        .unwrap();
        std::fs::write(
            registry_dir.join("components/input/just_input.dart"),
            "class JustInput {}",
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        // 1. Test `info`
        justui()
            .current_dir(dir.path())
            .args(["info", "button"])
            .assert()
            .success()
            .stderr(predicates::str::contains("button"))
            .stdout(predicates::str::contains("Button component"));

        justui()
            .current_dir(dir.path())
            .args(["info", "invalid_comp"])
            .assert()
            .failure()
            .stderr(predicates::str::contains("not found"));

        // 2. Test `search`
        justui()
            .current_dir(dir.path())
            .args(["search", "input"])
            .assert()
            .success()
            .stdout(predicates::str::contains("input"));

        justui()
            .current_dir(dir.path())
            .args(["search", "nonexistent_query_xyz"])
            .assert()
            .success()
            .stdout(predicates::str::contains("No components found"));

        // 3. Test `view`
        justui()
            .current_dir(dir.path())
            .args(["view", "button"])
            .assert()
            .success()
            .stdout(predicates::str::contains("class JustButton"));

        justui()
            .current_dir(dir.path())
            .args(["view", "button", "--raw"])
            .assert()
            .success()
            .stdout(predicates::str::contains("class JustButton"));

        // 4. Test `list`
        justui()
            .current_dir(dir.path())
            .args(["list", "--json"])
            .assert()
            .success()
            .stdout(predicates::str::contains("\"name\": \"button\""));

        justui()
            .current_dir(dir.path())
            .args(["list", "--category", "primitives"])
            .assert()
            .success()
            .stdout(predicates::str::contains("button"));
    }

    #[test]
    fn diff_and_update_commands_work() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        let remote_content = "class JustButton { void render() {} }";
        let hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(remote_content.as_bytes());
            hex::encode(h.finalize())
        };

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
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            remote_content,
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        // Install button first
        justui()
            .current_dir(dir.path())
            .args(["add", "button"])
            .assert()
            .success();

        // 1. Diff on up-to-date component
        justui()
            .current_dir(dir.path())
            .args(["diff", "button"])
            .assert()
            .success();

        // 2. Modify local file
        let installed_file = dir.path().join("lib/ui/button/just_button.dart");
        std::fs::write(&installed_file, "// local change\nclass JustButton {}").unwrap();

        // Diff should show local modifications
        justui()
            .current_dir(dir.path())
            .args(["diff", "button"])
            .assert()
            .success();

        // Accept remote diff
        justui()
            .current_dir(dir.path())
            .args(["diff", "button", "--accept"])
            .assert()
            .success();

        // Update command when up to date
        justui()
            .current_dir(dir.path())
            .args(["update"])
            .assert()
            .success()
            .stderr(predicates::str::contains("All components are up-to-date!"));
    }

    #[test]
    #[ignore = "hits live github.com/releases/latest"]
    fn upgrade_check_live() {
        let dir = tempfile::TempDir::new().unwrap();
        justui()
            .current_dir(dir.path())
            .args(["upgrade", "--check"])
            .assert()
            .success();
    }

    #[test]
    fn add_all_overwrite_dependencies_and_internal_components() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
        std::fs::create_dir_all(registry_dir.join("components/shared")).unwrap();

        let button_content = "import '../shared/just_pressable.dart';\nclass JustButton {}";
        let pressable_content = "class JustPressable {}";

        let button_hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(button_content.as_bytes());
            hex::encode(h.finalize())
        };
        let pressable_hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(pressable_content.as_bytes());
            hex::encode(h.finalize())
        };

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
                        "pubDependencies": { "flutter_svg": "^2.0.0" },
                        "files": {
                            "default": [{
                                "name": "just_button.dart",
                                "path": "components/button/just_button.dart",
                                "checksum": format!("sha256:{}", button_hash)
                            }]
                        }
                    },
                    {
                        "name": "pressable",
                        "version": "0.1.0",
                        "description": "Pressable",
                        "category": "shared",
                        "internal": true,
                        "supportedPresets": ["default"],
                        "registryDependencies": [],
                        "pubDependencies": {},
                        "files": {
                            "default": [{
                                "name": "_shared_pressable.dart",
                                "path": "components/shared/_shared_pressable.dart",
                                "checksum": format!("sha256:{}", pressable_hash)
                            }]
                        }
                    }
                ]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            button_content,
        )
        .unwrap();
        std::fs::write(
            registry_dir.join("components/shared/_shared_pressable.dart"),
            pressable_content,
        )
        .unwrap();

        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: my_app\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        // Add all components with --all and --yes
        justui()
            .current_dir(dir.path())
            .args(["add", "--all", "--yes"])
            .assert()
            .success()
            .stderr(predicates::str::contains("component(s) added successfully"));

        // Verify button and shared pressable were written
        let button_file = dir.path().join("lib/ui/button/just_button.dart");
        let pressable_file = dir.path().join("lib/ui/shared/just_pressable.dart");
        assert!(button_file.exists());
        assert!(pressable_file.exists());

        // Test `add --all --overwrite --yes`
        justui()
            .current_dir(dir.path())
            .args(["add", "--all", "--overwrite", "--yes"])
            .assert()
            .success();

        // Verify pubspec.yaml updated with flutter_svg
        let pubspec = std::fs::read_to_string(dir.path().join("pubspec.yaml")).unwrap();
        assert!(pubspec.contains("flutter_svg"));

        // Test update command when a tracked local component is outdated
        let outdated_body = "// outdated local copy\nclass JustButton {}\n";
        let local_hash =
            justui_cli::utils::path_guard::Sha256Hex::from_bytes(outdated_body.as_bytes());
        let old_registry_hash = "0".repeat(64);
        let tracked_outdated = justui_cli::utils::import_rewriter::inject_metadata(
            outdated_body,
            &old_registry_hash,
            local_hash.as_str(),
        );
        std::fs::write(&button_file, tracked_outdated).unwrap();

        // `justui list` should report button as modified/outdated
        justui()
            .current_dir(dir.path())
            .args(["list"])
            .assert()
            .success();

        // `justui update --yes` should update the outdated component
        justui()
            .current_dir(dir.path())
            .args(["update", "--yes"])
            .assert()
            .success()
            .stderr(predicates::str::contains("Updating component"));
    }

    #[test]
    fn init_command_with_custom_flags() {
        let dir = tempfile::TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: custom_app").unwrap();

        justui()
            .current_dir(dir.path())
            .args([
                "init",
                "--yes",
                "--components-dir",
                "lib/components",
                "--tokens-dir",
                "lib/design_tokens",
            ])
            .assert()
            .success();

        let config = std::fs::read_to_string(dir.path().join("justui.config.yaml")).unwrap();
        assert!(config.contains("components_dir: lib/components"));
        assert!(config.contains("tokens_dir: lib/design_tokens"));
    }

    #[test]
    fn diff_verbose_preset_info_and_create_dry_run() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        let button_content = "class JustButton {}";
        let hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(button_content.as_bytes());
            hex::encode(h.finalize())
        };

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default", "neobrutalism"],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "Button",
                    "category": "primitives",
                    "supportedPresets": ["default", "neobrutalism"],
                    "registryDependencies": [],
                    "pubDependencies": {},
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            button_content,
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: my_app").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\npreset: default\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        // 1. Install button
        justui()
            .current_dir(dir.path())
            .args(["add", "button"])
            .assert()
            .success();

        // 2. Modify local file and run `justui diff --verbose`
        let installed_file = dir.path().join("lib/ui/button/just_button.dart");
        std::fs::write(&installed_file, "// modified\nclass JustButton {}").unwrap();

        justui()
            .current_dir(dir.path())
            .args(["diff", "--verbose"])
            .assert()
            .success();

        // 3. Test `preset info neobrutalism`
        justui()
            .current_dir(dir.path())
            .args(["preset", "info", "neobrutalism"])
            .assert()
            .success();

        // 4. Test `create --dry-run` (without removed --category flag)
        justui()
            .current_dir(dir.path())
            .args(["create", "my_custom_widget", "--dry-run"])
            .assert()
            .success();

        justui()
            .current_dir(dir.path())
            .args([
                "create",
                "my_custom_widget",
                "--category",
                "primitives",
                "--dry-run",
            ])
            .assert()
            .code(2);

        // 5. Verify `search --help` example includes a query argument
        justui()
            .args(["search", "--help"])
            .assert()
            .success()
            .stdout(predicates::str::contains(
                "justui search button --category primitive",
            ));
    }

    #[test]
    fn test_cli_flags_version_help_cwd_and_errors() {
        // Test `justui --help`
        justui()
            .arg("--help")
            .assert()
            .success()
            .stdout(predicates::str::contains("JustUI CLI"));

        // Test `justui --version`
        justui().arg("--version").assert().success();

        // Test `justui version` command
        justui().arg("version").assert().success();

        // Test `justui --cwd invalid_dir_path`
        let temp_dir = tempfile::TempDir::new().unwrap();
        justui()
            .args(["--cwd", "/invalid/nonexistent/directory/path/12345", "list"])
            .assert()
            .failure();

        // Test `justui init --preset invalid_preset`
        justui()
            .current_dir(temp_dir.path())
            .args(["init", "--preset", "invalid_preset_name"])
            .assert()
            .failure();

        // Test `justui add button --diff`
        let registry_dir = temp_dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
        let button_code = "class JustButton {}";
        let button_hash = justui_cli::commands::add::sha256_hex(button_code.as_bytes());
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
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", button_hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();
        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            button_code,
        )
        .unwrap();
        std::fs::write(temp_dir.path().join("pubspec.yaml"), "name: my_app").unwrap();
        std::fs::write(
            temp_dir.path().join("justui.config.yaml"),
            format!("components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n", registry_dir.display()),
        ).unwrap();

        justui()
            .current_dir(temp_dir.path())
            .args(["add", "button", "--diff", "-y"])
            .assert()
            .success();

        // Test `justui diff missing_component` exits with failure (1)
        justui()
            .current_dir(temp_dir.path())
            .args(["diff", "nonexistent_component"])
            .assert()
            .failure()
            .code(1);

        // Test `justui preset info invalid_preset` exits with failure (1)
        justui()
            .current_dir(temp_dir.path())
            .args(["preset", "info", "invalid_preset"])
            .assert()
            .failure()
            .code(1);

        // Test `justui search nonexistent_query` succeeds with 0 matches
        justui()
            .current_dir(temp_dir.path())
            .args(["search", "nonexistent_query_12345"])
            .assert()
            .success();
    }

    #[test]
    fn test_init_scaffolds_clean_theme_and_add_registers_extension_with_custom_components_dir() {
        let temp_dir = tempfile::TempDir::new().unwrap();
        let pubspec_content = "name: test_app\nenvironment:\n  sdk: '>=3.13.0 <4.0.0'\n";
        std::fs::write(temp_dir.path().join("pubspec.yaml"), pubspec_content).unwrap();

        // 1. Run justui init with custom components-dir
        justui()
            .current_dir(temp_dir.path())
            .args(["init", "--components-dir", "lib/atoms", "-y"])
            .assert()
            .success();

        // Verify config has dart_target: primary
        let config_file =
            std::fs::read_to_string(temp_dir.path().join("justui.config.yaml")).unwrap();
        assert!(config_file.contains("dart_target: primary"));
        assert!(config_file.contains("components_dir: lib/atoms"));

        // Verify just_theme.dart does NOT contain justThemeExtensions
        let just_theme =
            std::fs::read_to_string(temp_dir.path().join("lib/core/theme/just_theme.dart"))
                .unwrap();
        assert!(!just_theme.contains("justThemeExtensions"));

        // Verify theme_data_material.dart has NO component imports and NO extensions
        let theme_material = std::fs::read_to_string(
            temp_dir
                .path()
                .join("lib/core/theme/theme_data_material.dart"),
        )
        .unwrap();
        assert!(!theme_material.contains("components/"));
        assert!(!theme_material.contains("Theme.defaults"));
        assert!(theme_material.contains("// CLI:REGISTER_EXTENSIONS"));

        // 2. Set up a mock registry with button theme
        let registry_dir = temp_dir.path().join("mock_registry");
        let btn_dir = registry_dir.join("components/button");
        std::fs::create_dir_all(&btn_dir).unwrap();

        let btn_src = "class JustButton {}\n";
        let theme_src = "import 'package:flutter/material.dart';\nclass const JustButtonTheme() extends ThemeExtension<JustButtonTheme> {\n  static const defaults = JustButtonTheme();\n}\n";
        let btn_hash = justui_cli::commands::add::sha256_hex(btn_src.as_bytes());
        let theme_hash = justui_cli::commands::add::sha256_hex(theme_src.as_bytes());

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
                                "checksum": format!("sha256:{}", btn_hash)
                            },
                            {
                                "name": "just_button_theme.dart",
                                "path": "components/button/just_button_theme.dart",
                                "checksum": format!("sha256:{}", theme_hash)
                            }
                        ]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(btn_dir.join("just_button.dart"), btn_src).unwrap();
        std::fs::write(btn_dir.join("just_button_theme.dart"), theme_src).unwrap();

        // Update registry_url in config
        let updated_config = config_file.replace(
            justui_cli::config::JustUIConfig::DEFAULT_REGISTRY_URL,
            &registry_dir.display().to_string(),
        );
        std::fs::write(temp_dir.path().join("justui.config.yaml"), updated_config).unwrap();

        // 3. Run justui add button
        justui()
            .current_dir(temp_dir.path())
            .args(["add", "button", "-y"])
            .assert()
            .success();

        // Verify theme_data_material.dart was updated with correct import and extension registration
        let updated_theme_material = std::fs::read_to_string(
            temp_dir
                .path()
                .join("lib/core/theme/theme_data_material.dart"),
        )
        .unwrap();
        assert!(
            updated_theme_material
                .contains("import 'package:test_app/atoms/button/just_button_theme.dart';")
        );
        assert!(
            updated_theme_material
                .contains("        JustButtonTheme.defaults,\n        // CLI:REGISTER_EXTENSIONS")
        );
    }

    #[test]
    fn test_init_dart_target_override_flag() {
        let temp_dir = tempfile::TempDir::new().unwrap();
        let pubspec_content = "name: test_app\nenvironment:\n  sdk: '>=3.13.0 <4.0.0'\n";
        std::fs::write(temp_dir.path().join("pubspec.yaml"), pubspec_content).unwrap();

        // SDK supports primary, but user passes --dart-target standard
        justui()
            .current_dir(temp_dir.path())
            .args(["init", "--dart-target", "standard", "-y"])
            .assert()
            .success();

        let config_file =
            std::fs::read_to_string(temp_dir.path().join("justui.config.yaml")).unwrap();
        assert!(config_file.contains("dart_target: standard"));
    }

    #[test]
    fn test_init_seed_and_dark_flags() {
        let temp_dir = tempfile::TempDir::new().unwrap();
        let pubspec_content = "name: test_app\nenvironment:\n  sdk: '>=3.13.0 <4.0.0'\n";
        std::fs::write(temp_dir.path().join("pubspec.yaml"), pubspec_content).unwrap();

        justui()
            .current_dir(temp_dir.path())
            .args(["init", "--seed", "#3b82f6", "--dark", "-y"])
            .assert()
            .success()
            .stderr(predicate::str::contains("--seed is deprecated").count(1))
            .stderr(predicate::str::contains(
                "--seed is deprecated; using tint hue 260.",
            ));

        let theme_file =
            std::fs::read_to_string(temp_dir.path().join("lib/core/theme/just_theme.dart"))
                .unwrap();
        assert!(theme_file.contains("tint: JustTint(hue: 260)"));
        assert!(theme_file.contains("final JustThemeData justTheme = justThemeDark;"));
    }

    #[test]
    fn init_preserves_pre_ink_and_paper_config_bytes() {
        let project = tempfile::tempdir().unwrap();
        let path = project.path();
        std::fs::write(path.join("pubspec.yaml"), "name: test_app\n").unwrap();

        justui()
            .current_dir(path)
            .args([
                "init",
                "-y",
                "--preset",
                "neo",
                "--color-space",
                "oklch",
                "--components-dir",
                "ui",
                "--tokens-dir",
                "design",
                "--dart-target",
                "standard",
                "--tint",
                "graphite",
                "--no-font",
            ])
            .assert()
            .success();

        // The pre-Ink-and-Paper config format pinned the registry to the CLI release.
        let baseline = concat!(
            "# JustUI Scaffolding Configuration\n",
            "# Version 1\n\n",
            "version: 1\n\n",
            "# Target directory where copied components will be placed\n",
            "components_dir: lib/ui\n\n",
            "# Target directory where copied token primitives will be placed\n",
            "tokens_dir: lib/design\n\n",
            "# Target directory for internal shared helpers\n",
            "# All shared files are placed flat inside this directory\n",
            "shared_dir: lib/ui/shared\n\n",
            "# Base registry URL/path to download component sources from\n",
            "registry_url: https://raw.githubusercontent.com/infinitedim/justui/v",
            env!("CARGO_PKG_VERSION"),
            "/registry\n\n",
            "# Active style preset to use (e.g., 'default', 'neobrutalism')\n",
            "preset: neobrutalism\n\n",
            "# Legacy/compatibility color space engine ('hsl', 'oklch', 'hsluv'); Ink and Paper tints always use OKLCH\n",
            "color_space: oklch\n\n",
            "# Target Dart constructor syntax ('primary' or 'standard')\n",
            "dart_target: standard\n",
        );
        assert_eq!(
            std::fs::read_to_string(path.join("justui.config.yaml")).unwrap(),
            baseline,
        );
    }

    #[test]
    fn init_tint_conflicts_and_invalid_hues_are_usage_errors() {
        for (args, expected) in [
            (
                vec!["--tint", "warm", "--tint-hue", "0"],
                vec!["--tint", "--tint-hue"],
            ),
            (
                vec!["--tint", "warm", "--seed", "#fff"],
                vec!["--tint", "--seed"],
            ),
            (
                vec!["--tint-hue", "359", "--seed", "#fff"],
                vec!["--tint-hue", "--seed"],
            ),
            (vec!["--tint-hue", "360"], vec!["--tint-hue"]),
            (vec!["--tint-hue", "-1"], vec!["--tint-hue"]),
            (vec!["--tint-hue", "3.5"], vec!["--tint-hue"]),
        ] {
            let assertion = justui().arg("init").args(args).assert().code(2);
            for diagnostic in expected {
                assert!(
                    String::from_utf8_lossy(&assertion.get_output().stderr).contains(diagnostic),
                    "{diagnostic}: {:?}",
                    assertion.get_output()
                );
            }
        }
        justui()
            .args(["init", "--help"])
            .assert()
            .success()
            .stdout(predicate::str::contains(
                "(deprecated, use --tint or --tint-hue)",
            ));
        justui()
            .args(["init", "-h"])
            .assert()
            .success()
            .stdout(predicate::str::contains("--seed").not());
    }

    #[test]
    fn init_bundles_fonts_and_ink_and_paper_roles() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path();
        let pubspec = path.join("pubspec.yaml");
        let original = "name: test_app\nflutter:\n  uses-material-design: true\n";
        std::fs::write(&pubspec, original).unwrap();

        justui()
            .current_dir(path)
            .args(["init", "-y", "--dart-target", "standard"])
            .assert()
            .success()
            .stdout(predicate::str::contains("[auto] Using tint: warm"));
        let current_pubspec = std::fs::read_to_string(&pubspec).unwrap();
        assert!(current_pubspec.contains("uses-material-design: true"));
        assert!(current_pubspec.contains("family: PlusJakartaSans"));
        assert!(current_pubspec.contains("family: IBMPlexMono"));
        assert_eq!(
            std::fs::read_to_string(path.join("pubspec.yaml.bak")).unwrap(),
            original
        );

        let sources =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../tokens/assets/fonts");
        let fonts = path.join("assets/fonts");
        let files = std::fs::read_dir(&fonts)
            .unwrap()
            .collect::<Result<Vec<_>, _>>()
            .unwrap();
        assert_eq!(files.len(), 8);
        for file in files {
            assert_ne!(file.file_name(), "README.md");
            assert_eq!(
                std::fs::read(file.path()).unwrap(),
                std::fs::read(sources.join(file.file_name())).unwrap()
            );
        }
        let tokens =
            std::fs::read_to_string(path.join("lib/tokens/colors/color_tokens.dart")).unwrap();
        assert!(tokens.contains("part 'color_schemes.dart';"));
        let roles =
            std::fs::read_to_string(path.join("lib/tokens/colors/color_schemes.dart")).unwrap();
        assert!(roles.contains("Color get inverse;"));
        assert!(roles.contains("Color get focusRing;"));
        let tint = std::fs::read_to_string(path.join("lib/core/theme/tint.dart")).unwrap();
        assert!(!tint.contains("this :"));
        assert!(!tint.contains("class const"));

        justui()
            .current_dir(path)
            .args(["init", "-y"])
            .assert()
            .success();
        assert_eq!(std::fs::read_to_string(&pubspec).unwrap(), current_pubspec);
    }

    #[test]
    fn init_no_font_keeps_pubspec_bytes_and_achromatic_seed_uses_warm() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path();
        let pubspec = path.join("pubspec.yaml");
        let original = b"name: test_app\r\n# Keep this formatting.\r\nflutter: {}\r\n";
        std::fs::write(&pubspec, original).unwrap();

        justui()
            .current_dir(path)
            .args(["init", "-y", "--no-font", "--seed", "#808080"])
            .assert()
            .success()
            .stderr(predicate::str::contains("--seed is deprecated").count(1))
            .stderr(predicate::str::contains(
                "--seed is deprecated; using warm tint.",
            ));
        assert_eq!(std::fs::read(&pubspec).unwrap(), original);
        assert!(!path.join("pubspec.yaml.bak").exists());
        assert!(!path.join("assets/fonts").exists());
        let template =
            std::fs::read_to_string(path.join("lib/core/theme/just_theme.dart")).unwrap();
        assert!(template.contains("JustThemeData.inkAndPaper("));
        assert!(!template.contains("tint:"));
    }

    #[test]
    fn list_with_root_json_flag_works() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        std::fs::write(
            registry_dir.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "0.1.0",
                "presets": ["default"],
                "components": [
                    {
                        "name": "button",
                        "version": "0.1.0",
                        "description": "Button component",
                        "category": "primitives",
                        "supportedPresets": ["default"],
                        "registryDependencies": [],
                        "pubDependencies": {},
                        "files": {
                            "default": [{
                                "name": "just_button.dart",
                                "path": "components/button/just_button.dart",
                                "checksum": "sha256:1111111111111111111111111111111111111111111111111111111111111111"
                            }]
                        }
                    }
                ]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["--json", "list"])
            .assert()
            .success()
            .stdout(predicate::str::contains("\"version\": 1"))
            .stdout(predicate::str::contains("\"name\": \"button\""));
    }

    #[test]
    fn dart_format_idempotency_and_diff_stability() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

        let remote_content =
            "class JustButton {\n  final int count;\n  const JustButton(this.count);\n}\n";
        let hash = {
            use sha2::{Digest, Sha256};
            let mut h = Sha256::new();
            h.update(remote_content.as_bytes());
            hex::encode(h.finalize())
        };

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
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": format!("sha256:{}", hash)
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(
            registry_dir.join("components/button/just_button.dart"),
            remote_content,
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["add", "button", "-y"])
            .assert()
            .success();

        let button_path = dir.path().join("lib/ui/button/just_button.dart");
        assert!(button_path.exists());
        let _ = std::process::Command::new("dart")
            .arg("format")
            .arg(&button_path)
            .status();

        justui()
            .current_dir(dir.path())
            .args(["diff", "button"])
            .assert()
            .success()
            .stderr(predicate::str::contains("Up to date"))
            .stderr(predicate::str::contains("Modified locally").not());
    }

    #[test]
    fn non_interactive_without_auto_yes_fails_with_exit_code_2() {
        let dir = tempfile::TempDir::new().unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        justui()
            .current_dir(dir.path())
            .arg("init")
            .assert()
            .failure()
            .code(2)
            .stderr(predicate::str::contains(
                "hint: use -y to run non-interactively",
            ));
    }

    #[test]
    fn cli_aliases_and_json_envelope_work() {
        let dir = tempfile::TempDir::new().unwrap();
        let registry_dir = dir.path().join("mock_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();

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
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/just_button.dart",
                            "checksum": "sha256:1111111111111111111111111111111111111111111111111111111111111111"
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!("version: 1\ncomponents_dir: lib/widgets\ntokens_dir: lib/tokens\nshared_dir: lib/widgets/shared\nregistry_url: {}\n", registry_dir.display()),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["ls", "--json"])
            .assert()
            .success()
            .stdout(predicate::str::contains("\"version\": 1"))
            .stdout(predicate::str::contains("\"name\": \"button\""));
    }

    #[test]
    fn doctor_command_assert_cmd_smoke() {
        let dir = tempfile::TempDir::new().unwrap();
        // Running doctor in uninitialized folder runs diagnostics and warns without panic
        justui()
            .current_dir(dir.path())
            .arg("doctor")
            .assert()
            .success();
    }

    #[tokio::test]
    async fn wiremock_network_fetch_404_and_ok() {
        use justui_cli::utils::http_client::{get_with_retry, make_client};
        use wiremock::matchers::{method, path};
        use wiremock::{Mock, MockServer, ResponseTemplate};

        let client = make_client().expect("client should build");
        let mock_server = MockServer::start().await;

        Mock::given(method("GET"))
            .and(path("/404.json"))
            .respond_with(ResponseTemplate::new(404))
            .mount(&mock_server)
            .await;

        let res = get_with_retry(&client, &format!("{}/404.json", mock_server.uri())).await;
        assert!(res.is_err(), "404 HTTP response should be an Err");

        Mock::given(method("GET"))
            .and(path("/index.json"))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_string(r#"{"version":"1.0.0","components":[],"presets":[]}"#),
            )
            .mount(&mock_server)
            .await;

        let ok_res = get_with_retry(&client, &format!("{}/index.json", mock_server.uri())).await;
        assert!(ok_res.is_ok(), "200 HTTP response should be Ok");
    }

    #[tokio::test]
    async fn wiremock_registry_fetch_does_not_fallback_to_main() {
        use justui_cli::registry::RegistryClient;
        use wiremock::matchers::{method, path};
        use wiremock::{Mock, MockServer, ResponseTemplate};

        let mock_server = MockServer::start().await;
        let version = env!("CARGO_PKG_VERSION");

        Mock::given(method("GET"))
            .and(path(format!("/v{version}/registry/index.json")))
            .respond_with(ResponseTemplate::new(404))
            .expect(1)
            .mount(&mock_server)
            .await;

        Mock::given(method("GET"))
            .and(path("/main/registry/index.json"))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_string(r#"{"version":"1.0.0","components":[],"presets":[]}"#),
            )
            .expect(0)
            .mount(&mock_server)
            .await;

        let client = RegistryClient::new(format!("{}/v{version}/registry", mock_server.uri()));
        let err = client
            .fetch_file_content_async("index.json")
            .await
            .expect_err("404 on versioned tag must error and never fall back to /main/");
        assert_eq!(
            justui_cli::errors::exit_code_for_error(&err),
            3,
            "remote registry HTTP failure must map to exit code 3, got: {err:#}"
        );
    }

    proptest::proptest! {
        #[test]
        fn proptest_safe_join_rejects_parent_dir_escape(sub in "[a-zA-Z0-9_]{1,10}") {
            use justui_cli::utils::path_guard::ProjectRelPath;
            let malicious = format!("../../../{sub}");
            let res = ProjectRelPath::new(&malicious);
            assert!(res.is_err());
        }

        #[test]
        fn proptest_sha256_hex_length_and_chars(payload in ".*") {
            use justui_cli::utils::path_guard::Sha256Hex;
            use sha2::{Digest, Sha256};
            let mut hasher = Sha256::new();
            hasher.update(payload.as_bytes());
            let hash_str = hex::encode(hasher.finalize());
            let verified = Sha256Hex::new(&hash_str);
            assert!(verified.is_ok());
            assert_eq!(verified.unwrap().as_str().len(), 64);
        }
    }

    #[test]
    fn test_hostile_registry_fixture_rejected() {
        let fixture_path = std::path::Path::new("tests/fixtures/hostile_registry/index.json");
        assert!(fixture_path.exists());
        let content = std::fs::read_to_string(fixture_path).unwrap();
        let index: justui_cli::registry::RegistryIndex = serde_json::from_str(&content).unwrap();
        assert!(index.validate().is_err());
    }

    #[test]
    fn test_untrusted_registry_cli_fails_without_trust_flag() {
        let dir = TempDir::new().unwrap();
        let registry_dir = dir.path().join("untrusted_registry");
        std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
        std::fs::write(dir.path().join("pubspec.yaml"), "name: test_app\n").unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\n",
                registry_dir.display()
            ),
        )
        .unwrap();

        // Keep the trust store this test writes out of the real user config dir.
        let config_dir = dir.path().join("config");

        // 1. Without --trust-registry and without env var, non-interactive add fails with code 2
        let mut cmd = Command::cargo_bin("justui").unwrap();
        cmd.current_dir(dir.path())
            .env("JUSTUI_CONFIG_DIR", &config_dir)
            .env_remove("JUSTUI_TRUST_REGISTRY")
            .args(["add", "button"])
            .assert()
            .failure()
            .code(2)
            .stderr(predicate::str::contains(
                "is untrusted and requires confirmation",
            ));

        // 2. With --trust-registry, trust validation passes
        let mut trusted_cmd = Command::cargo_bin("justui").unwrap();
        trusted_cmd
            .current_dir(dir.path())
            .env("JUSTUI_CONFIG_DIR", &config_dir)
            .env_remove("JUSTUI_TRUST_REGISTRY")
            .args(["--trust-registry", "add", "button"])
            .assert()
            .failure() // Fails later because index.json doesn't exist, but NOT with code 2 / untrusted!
            .code(1);
        assert!(
            config_dir.join("trusted_registries.json").exists(),
            "--trust-registry must persist trust in the isolated config dir"
        );
    }

    fn setup_preset_cli_fixture(
        preset_name: &str,
        default_code: &str,
        target_code: &str,
        target_checksum_override: Option<&str>,
        pub_deps: &serde_json::Value,
    ) -> TempDir {
        use sha2::{Digest, Sha256};

        let sha = |body: &str| -> String {
            let mut h = Sha256::new();
            h.update(body.as_bytes());
            format!("sha256:{}", hex::encode(h.finalize()))
        };

        let dir = TempDir::new().unwrap();
        let reg = dir.path().join("registry");
        std::fs::create_dir_all(reg.join("components/button/default")).unwrap();
        std::fs::create_dir_all(reg.join("components/button/target")).unwrap();

        let default_hash = sha(default_code);
        let target_hash = target_checksum_override
            .map_or_else(|| sha(target_code), std::string::ToString::to_string);

        std::fs::write(
            reg.join("index.json"),
            serde_json::to_string(&serde_json::json!({
                "version": "1.0.0",
                "presets": ["default", preset_name],
                "components": [{
                    "name": "button",
                    "version": "0.1.0",
                    "description": "Button",
                    "category": "primitives",
                    "supportedPresets": ["default", preset_name],
                    "registryDependencies": [],
                    "pubDependencies": pub_deps,
                    "files": {
                        "default": [{
                            "name": "just_button.dart",
                            "path": "components/button/default/just_button.dart",
                            "checksum": default_hash
                        }],
                        preset_name: [{
                            "name": "just_button.dart",
                            "path": "components/button/target/just_button.dart",
                            "checksum": target_hash
                        }]
                    }
                }]
            }))
            .unwrap(),
        )
        .unwrap();
        std::fs::write(
            reg.join("components/button/default/just_button.dart"),
            default_code,
        )
        .unwrap();
        std::fs::write(
            reg.join("components/button/target/just_button.dart"),
            target_code,
        )
        .unwrap();
        std::fs::write(
            dir.path().join("pubspec.yaml"),
            "name: test_app\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        std::fs::write(
            dir.path().join("justui.config.yaml"),
            format!(
                "version: 1\ncomponents_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\nregistry_url: {}\npreset: default\n",
                reg.display()
            ),
        )
        .unwrap();
        std::fs::create_dir_all(dir.path().join("lib/ui/button")).unwrap();
        std::fs::write(
            dir.path().join("lib/ui/button/just_button.dart"),
            default_code,
        )
        .unwrap();
        dir
    }

    #[test]
    fn preset_apply_rejects_untrusted_registry_and_invalid_preset_identifier() {
        let dir = setup_preset_cli_fixture(
            "neobrutalism",
            "class DefaultButton {}",
            "class UntrustedButton {}",
            None,
            &serde_json::json!({}),
        );
        let config_dir = dir.path().join("isolated_config");

        let mut untrusted_cmd = Command::cargo_bin("justui").unwrap();
        untrusted_cmd
            .current_dir(dir.path())
            .env("JUSTUI_CONFIG_DIR", &config_dir)
            .env_remove("JUSTUI_TRUST_REGISTRY")
            .args(["preset", "apply", "neobrutalism", "--yes"])
            .assert()
            .code(2)
            .stderr(predicate::str::contains(
                "is untrusted and requires confirmation",
            ));

        let bad_preset = "evil\ninjected_key: true";
        let dir2 = setup_preset_cli_fixture(
            bad_preset,
            "class DefaultButton {}",
            "class OverwrittenButton {}",
            None,
            &serde_json::json!({}),
        );
        justui()
            .current_dir(dir2.path())
            .args(["preset", "apply", bad_preset, "--yes"])
            .assert()
            .failure();

        let cfg = std::fs::read_to_string(dir2.path().join("justui.config.yaml")).unwrap();
        assert!(!cfg.contains("injected_key"));
        assert!(cfg.contains("preset: default"));
        let btn =
            std::fs::read_to_string(dir2.path().join("lib/ui/button/just_button.dart")).unwrap();
        assert!(!btn.contains("OverwrittenButton"));
    }

    #[test]
    fn preset_apply_prompts_before_editing_pubspec_and_preserves_integrity_code() {
        let dir = setup_preset_cli_fixture(
            "neobrutalism",
            "class DefaultButton {}",
            "class NeoButton {}",
            None,
            &serde_json::json!({ "extra_pkg": "^1.0.0" }),
        );
        justui()
            .current_dir(dir.path())
            .env("JUSTUI_FORCE_INTERACTIVE", "1")
            .write_stdin("y\nn\n")
            .args(["preset", "apply", "neobrutalism"])
            .assert()
            .success();

        let pubspec_after = std::fs::read_to_string(dir.path().join("pubspec.yaml")).unwrap();
        assert!(!pubspec_after.contains("extra_pkg"));

        let dir_bad_hash = setup_preset_cli_fixture(
            "neobrutalism",
            "class DefaultButton {}",
            "class NeoButton {}",
            Some("sha256:not-a-valid-hex"),
            &serde_json::json!({}),
        );
        justui()
            .current_dir(dir_bad_hash.path())
            .args(["preset", "apply", "neobrutalism", "--yes"])
            .assert()
            .code(4);
    }

    #[cfg(unix)]
    #[test]
    fn preset_apply_refuses_symlinks_without_mutating_config_or_outside_files() {
        use std::os::unix::fs::symlink;

        let dir = setup_preset_cli_fixture(
            "neobrutalism",
            "class DefaultButton {}",
            "class NeoButton {}",
            None,
            &serde_json::json!({}),
        );
        let outside_dir = TempDir::new().unwrap();
        let outside_theme = outside_dir.path().join("outside_theme.dart");
        let original_outside = "final x = JustThemeData();\n";
        std::fs::write(&outside_theme, original_outside).unwrap();

        std::fs::create_dir_all(dir.path().join("lib/core/theme")).unwrap();
        symlink(
            &outside_theme,
            dir.path().join("lib/core/theme/just_theme.dart"),
        )
        .unwrap();

        justui()
            .current_dir(dir.path())
            .args(["preset", "apply", "neobrutalism", "--yes"])
            .assert()
            .failure()
            .stderr(predicate::str::contains("symlink detected in path"));

        assert_eq!(
            std::fs::read_to_string(&outside_theme).unwrap(),
            original_outside
        );
        let cfg_after = std::fs::read_to_string(dir.path().join("justui.config.yaml")).unwrap();
        assert!(cfg_after.contains("preset: default"));
    }
}
