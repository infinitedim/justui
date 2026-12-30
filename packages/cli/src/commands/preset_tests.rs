use super::*;
use crate::utils::trust_store::TestTrustGuard;
use sha2::{Digest, Sha256};

fn sha256_prefixed(content: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(content.as_bytes());
    format!("sha256:{}", hex::encode(hasher.finalize()))
}

fn write_local_registry(registry_dir: &std::path::Path, button_code: &str, neo_checksum: &str) {
    std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
    let default_checksum = sha256_prefixed(button_code);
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
                        "checksum": default_checksum
                    }],
                    "neobrutalism": [{
                        "name": "just_button.dart",
                        "path": "components/button/just_button.dart",
                        "checksum": neo_checksum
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
}

fn setup_initialized_project(registry_dir: &std::path::Path, preset: &str) {
    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: {preset}\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();
    std::fs::create_dir_all("lib/ui/button").unwrap();
    std::fs::write("lib/ui/button/just_button.dart", "class JustButton {}").unwrap();
}

#[test]
fn test_preset_subcommands_dispatch() {
    let info_sub = PresetSubcommands::Info {
        name: "default".to_string(),
    };
    if let PresetSubcommands::Info { name } = info_sub {
        assert_eq!(name, "default");
    }
}

#[test]
fn test_preset_run_uninitialized() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    assert!(run_list().is_err());
    assert!(run_info("default").is_err());
    assert!(run_apply("default", true).is_err());
    assert!(run(None, Some("default".to_string()), true, false, None, true).is_err());
    assert!(run(None, None, false, true, None, true).is_err());
    assert!(run(None, None, false, false, Some("default".to_string()), true).is_err());
}

#[test]
fn test_preset_run_initialized_with_local_registry() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);
    setup_initialized_project(&registry_dir, "default");

    assert!(run_list().is_ok());
    assert!(run_info("default").is_ok());
    assert!(run_info("invalid_preset").is_err());
    assert!(run_apply("default", true).is_ok());
    assert!(run_apply("neobrutalism", true).is_ok());
    assert!(run_apply("nonexistent_preset", true).is_err());
}

#[test]
fn test_preset_apply_updates_just_theme_dart() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);
    setup_initialized_project(&registry_dir, "default");

    std::fs::create_dir_all("lib/core/theme").unwrap();
    std::fs::write(
        "lib/core/theme/just_theme.dart",
        "final justThemeLight = JustThemeData.fromSeed(\n  const Color(0xFF3B82F6),\n  isDark: false,\n);\n",
    )
    .unwrap();

    run_apply("neobrutalism", true).unwrap();

    let theme_after = std::fs::read_to_string("lib/core/theme/just_theme.dart").unwrap();
    assert!(
        theme_after.contains("preset: JustThemePreset.neobrutalism,"),
        "expected just_theme.dart to switch to neobrutalism, got:\n{theme_after}"
    );

    run_apply("default", true).unwrap();
    let theme_reverted = std::fs::read_to_string("lib/core/theme/just_theme.dart").unwrap();
    assert!(
        theme_reverted.contains("preset: JustThemePreset.default_,"),
        "expected just_theme.dart to switch back to default_, got:\n{theme_reverted}"
    );
}

#[test]
fn test_preset_apply_skips_custom_just_theme_without_error() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);
    setup_initialized_project(&registry_dir, "default");

    std::fs::create_dir_all("lib/core/theme").unwrap();
    let custom_theme = "final customTheme = myCompanyThemeBuilder();\n";
    std::fs::write("lib/core/theme/just_theme.dart", custom_theme).unwrap();

    run_apply("neobrutalism", true).unwrap();

    assert_eq!(
        std::fs::read_to_string("lib/core/theme/just_theme.dart").unwrap(),
        custom_theme
    );
    let config = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(config.contains("preset: neobrutalism"));
}

#[test]
fn test_preset_apply_aborts_config_update_on_component_failure() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let bogus_checksum = format!("sha256:{}", "0".repeat(64));
    write_local_registry(&registry_dir, code, &bogus_checksum);
    setup_initialized_project(&registry_dir, "default");

    let res = run_apply("neobrutalism", true);
    assert!(
        res.is_err(),
        "run_apply must fail when a component fails checksum verification"
    );

    let config = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(
        config.contains("preset: default"),
        "justui.config.yaml must retain previous preset on component failure"
    );
}

fn write_two_component_registry(
    registry_dir: &std::path::Path,
    alpha_default: &str,
    alpha_neo_path: &str,
    alpha_neo_checksum: &str,
    button_default: &str,
    button_neo: &str,
    button_neo_checksum: &str,
) {
    std::fs::create_dir_all(registry_dir.join("components/alpha")).unwrap();
    std::fs::create_dir_all(registry_dir.join("components/button")).unwrap();
    std::fs::write(
        registry_dir.join("components/alpha/just_alpha.dart"),
        alpha_default,
    )
    .unwrap();
    std::fs::write(
        registry_dir.join("components/button/just_button.dart"),
        button_neo,
    )
    .unwrap();
    let index_json = serde_json::json!({
        "version": "0.1.0",
        "presets": ["default", "neobrutalism"],
        "components": [
            {
                "name": "alpha",
                "version": "0.1.0",
                "supportedPresets": ["default", "neobrutalism"],
                "files": {
                    "default": [{
                        "name": "just_alpha.dart",
                        "path": "components/alpha/just_alpha.dart",
                        "checksum": sha256_prefixed(alpha_default)
                    }],
                    "neobrutalism": [{
                        "name": "just_alpha.dart",
                        "path": alpha_neo_path,
                        "checksum": alpha_neo_checksum
                    }]
                }
            },
            {
                "name": "button",
                "version": "0.1.0",
                "supportedPresets": ["default", "neobrutalism"],
                "files": {
                    "default": [{
                        "name": "just_button.dart",
                        "path": "components/button/just_button.dart",
                        "checksum": sha256_prefixed(button_default)
                    }],
                    "neobrutalism": [{
                        "name": "just_button.dart",
                        "path": "components/button/just_button.dart",
                        "checksum": button_neo_checksum
                    }]
                }
            }
        ]
    });
    std::fs::write(
        registry_dir.join("index.json"),
        serde_json::to_string(&index_json).unwrap(),
    )
    .unwrap();
}

#[test]
fn test_preset_apply_short_circuits_on_integrity_failure() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let alpha_default = "class JustAlphaDefault {}";
    let button_default = "class JustButtonDefault {}";
    let button_neo = "class JustButtonNeo {}";
    let bogus_hash = format!("sha256:{}", "0".repeat(64));
    write_two_component_registry(
        &registry_dir,
        alpha_default,
        "components/alpha/just_alpha.dart",
        &bogus_hash,
        button_default,
        button_neo,
        &sha256_prefixed(button_neo),
    );

    setup_initialized_project(&registry_dir, "default");
    std::fs::create_dir_all("lib/ui/alpha").unwrap();
    std::fs::write("lib/ui/alpha/just_alpha.dart", alpha_default).unwrap();
    std::fs::write("lib/ui/button/just_button.dart", button_default).unwrap();

    let err = run_apply("neobrutalism", true).expect_err("expected integrity error");
    assert_eq!(crate::errors::exit_code_for_error(&err), 4);
    assert_eq!(
        std::fs::read_to_string("lib/ui/button/just_button.dart").unwrap(),
        button_default,
        "subsequent components must not be modified after an integrity failure"
    );
    let config = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(config.contains("preset: default"));
}

#[test]
fn test_preset_apply_preserves_integrity_exit_code_after_prior_error() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let alpha_default = "class JustAlphaDefault {}";
    let button_default = "class JustButtonDefault {}";
    let button_neo = "class JustButtonNeo {}";
    let bogus_hash = format!("sha256:{}", "0".repeat(64));
    write_two_component_registry(
        &registry_dir,
        alpha_default,
        "components/alpha/missing_neo.dart",
        &sha256_prefixed(alpha_default),
        button_default,
        button_neo,
        &bogus_hash,
    );

    setup_initialized_project(&registry_dir, "default");
    std::fs::create_dir_all("lib/ui/alpha").unwrap();
    std::fs::write("lib/ui/alpha/just_alpha.dart", alpha_default).unwrap();
    std::fs::write("lib/ui/button/just_button.dart", button_default).unwrap();

    let err = run_apply("neobrutalism", true).expect_err("expected integrity error");
    assert_eq!(crate::errors::exit_code_for_error(&err), 4);
}

#[test]
fn test_preset_apply_with_no_installed_components_updates_theme_and_config() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();
    std::fs::create_dir_all("lib/core/theme").unwrap();
    std::fs::write(
        "lib/core/theme/just_theme.dart",
        "final justThemeLight = JustThemeData.inkAndPaper(\n  brightness: Brightness.light,\n  preset: JustThemePreset.default_,\n);\n",
    )
    .unwrap();

    run_apply("neobrutalism", true).unwrap();

    let theme_after = std::fs::read_to_string("lib/core/theme/just_theme.dart").unwrap();
    assert!(
        theme_after.contains("preset: JustThemePreset.neobrutalism,"),
        "expected just_theme.dart to switch to neobrutalism even with 0 components, got:\n{theme_after}"
    );
    let config_after = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(
        config_after.contains("preset: neobrutalism"),
        "expected justui.config.yaml to switch to neobrutalism even with 0 components, got:\n{config_after}"
    );
}

#[test]
fn test_preset_apply_with_no_installed_components_requires_confirmation() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();

    crate::utils::prompt::set_allow_non_interactive_for_test(false);
    let res = run_apply("neobrutalism", false);
    crate::utils::prompt::set_allow_non_interactive_for_test(true);

    let err = res.expect_err("non-interactive preset apply without -y must require confirmation");
    assert_eq!(crate::errors::exit_code_for_error(&err), 2);
    let config_after = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(config_after.contains("preset: default"));
}

#[test]
fn test_preset_apply_with_no_installed_components_and_missing_theme_updates_config() {
    let _lock = crate::utils::lock_test_mutex();
    let _trust = TestTrustGuard::new();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let registry_dir = temp_dir.path().join("registry");
    let code = "class JustButton {}";
    let valid_hash = sha256_prefixed(code);
    write_local_registry(&registry_dir, code, &valid_hash);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        "justui.config.yaml",
        format!(
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: {}\n",
            registry_dir.display()
        ),
    )
    .unwrap();

    run_apply("neobrutalism", true).unwrap();

    let config_after = std::fs::read_to_string("justui.config.yaml").unwrap();
    assert!(config_after.contains("preset: neobrutalism"));
}

#[test]
fn test_preset_fails_closed_on_invalid_or_unsupported_config() {
    for bad_cfg in [
        "components_dir: [broken\n",
        "version: 2\ncomponents_dir: lib/ui\n",
    ] {
        let _lock = crate::utils::lock_test_mutex();
        let _trust = TestTrustGuard::new();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());
        std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
        std::fs::write(JustUIConfig::CONFIG_FILE_NAME, bad_cfg).unwrap();

        let err = run_list().expect_err("preset must fail closed on invalid/unsupported config");
        assert_eq!(crate::errors::exit_code_for_error(&err), 1);
        assert!(
            err.chain()
                .any(|c| c.downcast_ref::<crate::errors::ConfigError>().is_some()),
            "expected ConfigError in chain for {bad_cfg:?}, got: {err:#}"
        );
    }
}

fn simple_component_json(name: &str, file_name: &str, internal: bool) -> serde_json::Value {
    serde_json::json!({
        "name": name,
        "version": "0.1.0",
        "internal": internal,
        "supportedPresets": ["default", "neobrutalism"],
        "files": {
            "default": [{
                "name": file_name,
                "path": format!("components/{name}/{file_name}"),
                "checksum": sha256_prefixed("class X {}")
            }]
        }
    })
}

#[test]
fn test_resolve_components_checks_actual_files_not_directory() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    let index: RegistryIndex = serde_json::from_value(serde_json::json!({
        "version": "0.1.0",
        "presets": ["default", "neobrutalism"],
        "components": [
            simple_component_json("button", "just_button.dart", false),
            simple_component_json("alpha", "_shared_alpha.dart", true),
            simple_component_json("beta", "_shared_beta.dart", true),
        ]
    }))
    .unwrap();

    let config = JustUIConfig {
        components_dir: "lib/ui".to_string(),
        tokens_dir: "lib/tokens".to_string(),
        shared_dir: "lib/ui/shared".to_string(),
        preset: "default".to_string(),
        ..JustUIConfig::default()
    };

    // Empty button directory and shared directory containing only alpha's normalized file.
    std::fs::create_dir_all("lib/ui/button").unwrap();
    std::fs::create_dir_all("lib/ui/shared").unwrap();
    std::fs::write("lib/ui/shared/just_alpha.dart", "class Alpha {}").unwrap();

    let to_apply = resolve_components_to_apply(&config, &index, "neobrutalism").unwrap();
    assert_eq!(to_apply, vec!["alpha".to_string()]);
}

#[cfg(unix)]
#[test]
fn test_resolve_components_rejects_symlink_in_target_dir() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    let outside_dir = temp_dir.path().join("outside");
    std::fs::create_dir_all(project_dir.join("lib/ui")).unwrap();
    std::fs::create_dir_all(&outside_dir).unwrap();
    std::fs::write(outside_dir.join("just_button.dart"), "class JustButton {}").unwrap();
    std::os::unix::fs::symlink(&outside_dir, project_dir.join("lib/ui/button")).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    let code_hash = sha256_prefixed("class JustButton {}");
    let index: RegistryIndex = serde_json::from_value(serde_json::json!({
        "version": "0.1.0",
        "presets": ["default", "neobrutalism"],
        "components": [{
            "name": "button",
            "version": "0.1.0",
            "supportedPresets": ["default", "neobrutalism"],
            "files": {
                "default": [{
                    "name": "just_button.dart",
                    "path": "components/button/just_button.dart",
                    "checksum": code_hash
                }]
            }
        }]
    }))
    .unwrap();
    let config = JustUIConfig {
        components_dir: "lib/ui".to_string(),
        tokens_dir: "lib/tokens".to_string(),
        shared_dir: "lib/ui/shared".to_string(),
        preset: "default".to_string(),
        ..JustUIConfig::default()
    };

    let err = resolve_components_to_apply(&config, &index, "neobrutalism")
        .expect_err("resolve_components_to_apply must reject symlinked target dir");
    assert!(
        err.chain().any(|c| c
            .downcast_ref::<crate::utils::path_guard::PathGuardError>()
            .is_some()),
        "expected PathGuardError, got: {err:#}"
    );
}

#[test]
fn test_preset_confirm_prompt_matches_overwrite_flag() {
    let no_overwrite = preset_confirm_prompt("neobrutalism", 2, false);
    assert!(
        !no_overwrite.contains("will be overwritten"),
        "overwrite=false prompt must not claim files will be overwritten: {no_overwrite}"
    );
    assert!(
        no_overwrite.contains("skipped"),
        "overwrite=false prompt should explain locally modified files are skipped: {no_overwrite}"
    );
    assert!(no_overwrite.contains("neobrutalism"));

    let with_overwrite = preset_confirm_prompt("neobrutalism", 2, true);
    assert!(with_overwrite.contains("will be overwritten"));

    let theme_only = preset_confirm_prompt("neobrutalism", 0, false);
    assert!(theme_only.contains("lib/core/theme/just_theme.dart"));
    assert!(theme_only.contains(JustUIConfig::CONFIG_FILE_NAME));
}
