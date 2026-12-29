use super::*;

#[test]
fn test_create_case_conversion_helpers() {
    assert_eq!(to_snake_case("CustomButton"), "custom_button");
    assert_eq!(to_snake_case("custom-card"), "custom_card");
    assert_eq!(to_snake_case("my_widget"), "my_widget");

    assert_eq!(to_pascal_case("custom_button"), "CustomButton");
    assert_eq!(to_pascal_case("custom-card"), "CustomCard");
    assert_eq!(to_pascal_case("my_widget"), "MyWidget");
}

#[test]
fn test_create_run_execution() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    // 1. Uninitialized -> returns Err
    assert!(run(None, None, false, false).is_err());

    // 2. Initialized -> creates component files
    std::fs::write("pubspec.yaml", "name: test_app").unwrap();
    std::fs::write(
        "justui.config.yaml",
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    assert!(run(Some("my_widget".to_string()), None, false, true).is_ok());
    let theme_src = std::fs::read_to_string("lib/ui/my_widget/my_widget_theme.dart").unwrap();
    assert!(theme_src.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
    assert!(!theme_src.contains("import 'package:flutter/material.dart';"));
    let widget_src = std::fs::read_to_string("lib/ui/my_widget/my_widget.dart").unwrap();
    assert!(!widget_src.contains("final theme = context.justTheme;"));
    assert!(widget_src.contains("context.justThemeExtension<MyWidgetTheme>()"));

    // Non-interactive / empty prompt returns Err (Finding #10)
    assert!(run(None, None, false, false).is_err());
}

#[test]
fn test_create_templates_scope_material_and_omit_unused_locals() {
    let theme_tpl = generate_theme_template(
        "CustomCard",
        "custom_card",
        crate::utils::env_resolver::MaterialTarget::FlutterMaterial,
    );
    assert!(theme_tpl.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
    assert!(!theme_tpl.contains("import 'package:flutter/material.dart';"));

    let theme_mui_tpl = generate_theme_template(
        "CustomCard",
        "custom_card",
        crate::utils::env_resolver::MaterialTarget::MaterialUi,
    );
    assert!(
        theme_mui_tpl
            .contains("import 'package:material_ui/material_ui.dart' show ThemeExtension;")
    );

    let widget_tpl = generate_widget_template(
        "CustomCard",
        "custom_card",
        "package:test_app/core/just_ui_core.dart",
    );
    assert!(!widget_tpl.contains("final theme = context.justTheme;"));
    assert!(widget_tpl.contains("context.justThemeExtension<CustomCardTheme>()"));
    assert!(widget_tpl.contains("import 'package:test_app/core/just_ui_core.dart';"));
    assert!(widget_tpl.contains("colors.canvas"));
    assert!(widget_tpl.contains("colors.borderControl"));
}

#[test]
fn test_create_adapts_material_import_to_project() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write(
        "justui.config.yaml",
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    // 1. Flutter 3.50 + material_ui in dependencies -> uses package:material_ui/material_ui.dart
    std::fs::write(
        "pubspec.yaml",
        "name: test_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n  material_ui: ^1.11.0\n",
    )
    .unwrap();
    assert!(run(Some("modern_widget".to_string()), None, false, true).is_ok());
    let modern_theme =
        std::fs::read_to_string("lib/ui/modern_widget/modern_widget_theme.dart").unwrap();
    assert!(
        modern_theme.contains("import 'package:material_ui/material_ui.dart' show ThemeExtension;")
    );

    // 2. Flutter 3.50 WITHOUT material_ui in dependencies -> uses package:flutter/material.dart
    std::fs::write(
        "pubspec.yaml",
        "name: test_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n",
    )
    .unwrap();
    assert!(run(Some("fallback_widget".to_string()), None, false, true).is_ok());
    let fallback_theme =
        std::fs::read_to_string("lib/ui/fallback_widget/fallback_widget_theme.dart").unwrap();
    assert!(fallback_theme.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
}

#[test]
fn test_create_rejects_path_escape() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    std::fs::create_dir_all(&project_dir).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    let res = run(Some("my_widget".to_string()), None, false, true);
    assert!(
        res.is_err(),
        "create must reject path escape in components_dir"
    );
    assert!(
        !temp_dir.path().join("outside").exists(),
        "escaped directory must not be created"
    );
}

#[test]
fn test_create_dry_run_rejects_path_escape() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    std::fs::create_dir_all(&project_dir).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    let res = run(Some("my_widget".to_string()), None, true, true);
    assert!(
        res.is_err(),
        "create --dry-run must reject path escape in components_dir"
    );
    assert!(
        !temp_dir.path().join("outside").exists(),
        "escaped directory must not be created"
    );
}

#[cfg(unix)]
#[test]
fn test_create_rejects_symlink_in_components_dir() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let project_dir = temp_dir.path().join("project");
    let outside_dir = temp_dir.path().join("outside");
    std::fs::create_dir_all(project_dir.join("lib")).unwrap();
    std::fs::create_dir_all(&outside_dir).unwrap();
    std::os::unix::fs::symlink(&outside_dir, project_dir.join("lib/ui")).unwrap();
    let _guard = crate::utils::set_dir(&project_dir);

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    let dry_res = run(Some("my_widget".to_string()), None, true, true);
    assert!(
        dry_res.is_err(),
        "create --dry-run must reject symlink in components_dir"
    );

    let write_res = run(Some("my_widget".to_string()), None, false, true);
    assert!(
        write_res.is_err(),
        "create must reject symlink in components_dir"
    );
    assert!(
        !outside_dir.join("my_widget").exists(),
        "files must not be written through symlink target"
    );
}

#[test]
fn test_create_dry_run_uses_target_dir_and_does_not_write() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    let mut outputs = Vec::new();
    let res = run_with_stdout(
        Some("just_card".to_string()),
        None,
        true,
        true,
        &mut |msg: &str| outputs.push(msg.to_string()),
    );
    assert!(res.is_ok(), "dry-run should succeed: {res:?}");
    let expected_just_card = std::path::Path::new("lib").join("ui").join("just_card");
    let stripped_card = std::path::Path::new("lib").join("ui").join("card");
    assert_eq!(outputs.len(), 1);
    assert!(
        outputs[0].contains(&expected_just_card.display().to_string()),
        "dry-run must report snake_name target dir ({}), got: {}",
        expected_just_card.display(),
        outputs[0]
    );
    assert!(
        !outputs[0].contains(&stripped_card.display().to_string()),
        "dry-run must not strip just_ prefix, got: {}",
        outputs[0]
    );
    assert!(!expected_just_card.exists());
    assert!(!stripped_card.exists());

    let mut my_widget_outputs = Vec::new();
    assert!(
        run_with_stdout(
            Some("my_widget".to_string()),
            None,
            true,
            true,
            &mut |msg: &str| my_widget_outputs.push(msg.to_string()),
        )
        .is_ok()
    );
    let expected_my_widget = std::path::Path::new("lib").join("ui").join("my_widget");
    assert!(my_widget_outputs[0].contains(&expected_my_widget.display().to_string()));
    assert!(!expected_my_widget.exists());
}

#[test]
fn test_create_widget_uses_app_core_import_and_non_deprecated_colors() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write("pubspec.yaml", "name: sample_app\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    assert!(run(Some("my_widget".to_string()), None, false, true).is_ok());
    let widget_src = std::fs::read_to_string("lib/ui/my_widget/my_widget.dart").unwrap();
    assert!(
        widget_src.contains("import 'package:sample_app/core/just_ui_core.dart';"),
        "expected app-scoped core import, got:\n{widget_src}"
    );
    assert!(!widget_src.contains("package:just_ui_core/just_ui_core.dart"));
    assert!(widget_src.contains("colors.canvas"));
    assert!(widget_src.contains("colors.borderControl"));
    assert!(!widget_src.contains("colors.background"));
    assert!(!widget_src.contains("colors.borderDefault"));
}

#[test]
fn test_create_widget_falls_back_when_pubspec_missing_name() {
    let _lock = crate::utils::lock_test_mutex();
    let temp_dir = tempfile::tempdir().unwrap();
    let _guard = crate::utils::set_dir(temp_dir.path());

    std::fs::write("pubspec.yaml", "description: missing name field\n").unwrap();
    std::fs::write(
        JustUIConfig::CONFIG_FILE_NAME,
        "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
    )
    .unwrap();

    assert!(run(Some("fallback_card".to_string()), None, false, true).is_ok());
    let widget_src = std::fs::read_to_string("lib/ui/fallback_card/fallback_card.dart").unwrap();
    assert!(
        widget_src.contains("import 'package:flutter_app/core/just_ui_core.dart';"),
        "expected safe fallback core import, got:\n{widget_src}"
    );
    assert!(!widget_src.contains("package:just_ui_core/just_ui_core.dart"));

    let (fallback_uri, warning) = resolve_core_import_uri(temp_dir.path());
    assert_eq!(fallback_uri, "package:flutter_app/core/just_ui_core.dart");
    assert!(
        warning.is_some(),
        "missing pubspec name must emit a warning"
    );
}

#[test]
fn test_create_validates_and_trims_pubspec_package_name() {
    let (trimmed_uri, trimmed_warn) = resolve_core_import_from_name("  sample_app  ");
    assert_eq!(trimmed_uri, "package:sample_app/core/just_ui_core.dart");
    assert!(trimmed_warn.is_none());

    for invalid in [
        "",
        "   ",
        "bad name",
        "bad'name",
        "bad\"name",
        "bad\nname",
        "../evil",
        "foo/bar",
        "MyApp",
        "my-app",
    ] {
        let (uri, warning) = resolve_core_import_from_name(invalid);
        assert_eq!(
            uri, "package:flutter_app/core/just_ui_core.dart",
            "expected fallback for invalid package name {invalid:?}"
        );
        assert!(
            warning.is_some(),
            "expected warning for invalid package name {invalid:?}"
        );
    }
}
