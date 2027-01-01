use super::*;
use proptest::prelude::*;
use tempfile::tempdir;

#[test]
fn bootstrap_fonts_require_overrides_for_static_themes_too() {
    let custom = "
final light = JustThemeData.inkAndPaper(
  brightness: Brightness.light,
  typography: const DefaultTypographyScheme(fontFamily: 'Custom Sans'),
);
";
    for theme in [
        "JustThemeData.light",
        "JustThemeData.dark",
        "JustThemeData.neobrutalismLight",
        "JustThemeData.neobrutalismDark",
        "JustThemeData /* theme */ . /* preset */ dark",
    ] {
        let content = format!("{custom}\nfinal other = {theme};");
        assert!(
            !overrides_bootstrap_font(&content, "fontFamily", "PlusJakartaSans"),
            "{theme}"
        );
    }

    let ignored = "
// JustThemeData.light
/* JustThemeData.dark */
final example = 'JustThemeData.neobrutalismLight';
final unrelated = CustomJustThemeData.dark;
final other = JustThemeData.darkMode;
";
    assert!(overrides_bootstrap_font(
        &format!("{custom}{ignored}"),
        "fontFamily",
        "PlusJakartaSans"
    ));
}

fn theme_rel() -> ProjectRelPath {
    ProjectRelPath::new("lib/core/theme/just_theme.dart").unwrap()
}

fn write_theme_file(root: &Path, body: &str) -> PathBuf {
    let path = root.join("lib/core/theme/just_theme.dart");
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, body).unwrap();
    path
}

#[test]
fn test_register_theme_extension() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("theme_data_material.dart");

    assert!(
        !register_theme_extension(
            &theme_path,
            "my_app",
            "widgets/button/just_button_theme.dart",
            "JustButtonTheme"
        )
        .unwrap()
    );

    let initial_code = r"import 'package:flutter/material.dart';

import 'theme_data.dart';

      extensions: const [
        // CLI:REGISTER_EXTENSIONS
      ],
";
    std::fs::write(&theme_path, initial_code).unwrap();

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );

    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(updated.contains("import 'package:my_app/widgets/button/just_button_theme.dart';"));
    assert!(
        updated.contains("        JustButtonTheme.defaults,\n        // CLI:REGISTER_EXTENSIONS")
    );

    assert!(
        !register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/card/just_card_theme.dart",
            "JustCardTheme",
        )
        .unwrap()
    );

    let second_updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(second_updated.contains("import 'package:my_app/widgets/card/just_card_theme.dart';"));
    assert!(second_updated.contains(
        "        JustButtonTheme.defaults,\n        JustCardTheme.defaults,\n        // CLI:REGISTER_EXTENSIONS"
    ));
}

#[test]
fn test_register_theme_extension_legacy_and_missing_anchor() {
    let dir = tempdir().unwrap();
    let legacy_path = dir.path().join("legacy_theme.dart");
    std::fs::write(
        &legacy_path,
        "const JustButtonTheme()\n// CLI:REGISTER_EXTENSIONS",
    )
    .unwrap();
    assert!(
        !register_theme_extension(&legacy_path, "my_app", "button.dart", "JustButtonTheme")
            .unwrap()
    );

    let no_match_path = dir.path().join("no_match_theme.dart");
    std::fs::write(&no_match_path, "// simple file without theme extensions\n").unwrap();
    assert!(
        !register_theme_extension(&no_match_path, "my_app", "button.dart", "JustButtonTheme")
            .unwrap()
    );
}

#[test]
fn test_update_bootstrap_preset_inserts_into_default_template_snapshot() {
    let dir = tempdir().unwrap();
    let default_template = "\
import 'package:flutter/widgets.dart' show Color;
import '../just_ui_core.dart';

final JustThemeData justThemeLight = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
  isDark: false,
  colorSpace: JustColorSpaceEngine.oklch,
);

final JustThemeData justThemeDark = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
  isDark: true,
  colorSpace: JustColorSpaceEngine.oklch,
);
";
    let theme_path = write_theme_file(dir.path(), default_template);

    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let updated = std::fs::read_to_string(&theme_path).unwrap();
    insta::assert_snapshot!(updated, @r#"
    import 'package:flutter/widgets.dart' show Color;
    import '../just_ui_core.dart';

    final JustThemeData justThemeLight = JustThemeData.fromSeed(
      const Color(0xFF3B82F6),
      isDark: false,
      colorSpace: JustColorSpaceEngine.oklch,
      preset: JustThemePreset.neobrutalism,
    );

    final JustThemeData justThemeDark = JustThemeData.fromSeed(
      const Color(0xFF3B82F6),
      isDark: true,
      colorSpace: JustColorSpaceEngine.oklch,
      preset: JustThemePreset.neobrutalism,
    );
    "#);

    let second = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(second, ThemeUpdateOutcome::AlreadySynced);
}

#[test]
fn test_update_bootstrap_preset_switches_back_to_default_and_handles_shorthand() {
    let dir = tempdir().unwrap();
    let content = "\
final JustThemeData light = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
  // user's comment with (parens)
  isDark: false,
  preset: JustThemePreset.neobrutalism,
);

final JustThemeData dark = JustThemeData(
  preset: .neobrutalism,
);
";
    let theme_path = write_theme_file(dir.path(), content);

    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "default").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert_eq!(
        updated.matches("preset: JustThemePreset.default_,").count(),
        2
    );
    assert!(!updated.contains("neobrutalism"));
}

#[test]
fn test_update_bootstrap_preset_skips_missing_or_custom_file() {
    let dir = tempdir().unwrap();
    assert_eq!(
        update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap(),
        ThemeUpdateOutcome::Skipped
    );
    assert!(!dir.path().join("lib/core/theme/just_theme.dart").exists());

    let custom_body = "// Replaces JustThemeData.fromSeed(seed) with company builder.\nfinal myTheme = buildCustomCompanyTheme();\n";
    let theme_path = write_theme_file(dir.path(), custom_body);
    assert_eq!(
        update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap(),
        ThemeUpdateOutcome::Skipped
    );
    assert_eq!(std::fs::read_to_string(&theme_path).unwrap(), custom_body);
}

#[test]
fn test_update_bootstrap_preset_skips_custom_preset_expression_without_duplicating() {
    let dir = tempdir().unwrap();
    let src = "\
final justThemeLight = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
  isDark: false,
  preset: customPreset,
);
";
    let theme_path = write_theme_file(dir.path(), src);
    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Skipped);
    assert_eq!(std::fs::read_to_string(&theme_path).unwrap(), src);
}

#[test]
fn test_update_bootstrap_preset_handles_comments_and_nested_calls() {
    let dir = tempdir().unwrap();
    let src = "\
// Old template:
// final oldTheme = JustThemeData.fromSeed(
//   const Color(0xFF000000),
// );
final justThemeLight = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
  isDark: false // light mode
);

final justThemeDark = JustThemeData(
  colors: buildColors(preset: .compact),
  // preset: JustThemePreset.neobrutalism,
);
";
    let theme_path = write_theme_file(dir.path(), src);
    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let after = std::fs::read_to_string(&theme_path).unwrap();
    assert!(!after.contains("// light mode,"));
    assert!(
        after.contains("isDark: false, // light mode\n  preset: JustThemePreset.neobrutalism,")
    );
    assert!(after.contains("buildColors(preset: .compact),"));
    assert_eq!(
        after
            .lines()
            .filter(|l| !l.trim().starts_with("//")
                && l.contains("preset: JustThemePreset.neobrutalism"))
            .count(),
        2
    );

    if let Ok(output) = std::process::Command::new("dart")
        .current_dir(dir.path())
        .args(["format", "--output=none"])
        .arg(&theme_path)
        .output()
    {
        assert!(
            output.status.success(),
            "dart format failed:\n{}\n{}",
            String::from_utf8_lossy(&output.stderr),
            after
        );
    }
}

#[test]
fn test_update_bootstrap_preset_ignores_nested_block_comments() {
    let dir = tempdir().unwrap();
    let src = "\
/* /* inner */
final commentedOut = JustThemeData.fromSeed(
  const Color(0xFF000000),
);
*/
final justTheme = JustThemeData.fromSeed(
  const Color(0xFF3B82F6),
);
";
    let theme_path = write_theme_file(dir.path(), src);
    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let after = std::fs::read_to_string(&theme_path).unwrap();
    assert!(
        after.contains(
            "final commentedOut = JustThemeData.fromSeed(\n  const Color(0xFF000000),\n);"
        )
    );
    assert_eq!(
        after
            .matches("preset: JustThemePreset.neobrutalism")
            .count(),
        1
    );
}

#[test]
fn test_update_bootstrap_preset_rejects_invalid_preset_identifier() {
    let dir = tempdir().unwrap();
    write_theme_file(dir.path(), "final x = JustThemeData();\n");

    assert!(update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism,\n// evil").is_err());
    assert!(update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism\n").is_err());
    assert!(update_bootstrap_preset(dir.path(), &theme_rel(), "UPPER").is_err());
    assert!(update_bootstrap_preset(dir.path(), &theme_rel(), "bad-name").is_err());
    assert!(update_bootstrap_preset(dir.path(), &theme_rel(), "").is_err());
}

#[test]
fn test_preset_regex_statics_initialize() {
    assert!(PRESET_VALUE_REGEX.is_match("JustThemePreset.neobrutalism"));
    assert!(PRESET_VALUE_REGEX.is_match(".default_"));
    assert!(!PRESET_VALUE_REGEX.is_match("customPreset"));
    assert!(PRESET_IDENT_REGEX.is_match("default"));
    assert!(PRESET_IDENT_REGEX.is_match("neobrutalism"));
}

proptest! {
    #[test]
    fn proptest_unknown_input_preserved_unchanged(
        body in "[a-zA-Z0-9_ \n(){};:=.,'\"/]{0,120}"
    ) {
        prop_assume!(!body.contains("JustThemeData"));
        let dir = tempdir().unwrap();
        let path = write_theme_file(dir.path(), &body);
        let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
        prop_assert_eq!(outcome, ThemeUpdateOutcome::Skipped);
        prop_assert_eq!(std::fs::read_to_string(path).unwrap(), body);
    }
}

#[test]
fn preset_updates_ink_and_paper_bootstrap_and_preserves_tint() {
    let dir = tempdir().unwrap();
    let path = write_theme_file(
        dir.path(),
        "// JustThemeData.inkAndPaper();\n\
         final light = JustThemeData.inkAndPaper(\n  brightness: Brightness.light,\n  tint: JustTint.graphite,\n);\n\
         final dark = JustThemeData.inkAndPaper(\n  brightness: Brightness.dark,\n  tint: JustTint(hue: 20),\n  preset: JustThemePreset.default_,\n);\n",
    );
    let outcome = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);
    let updated = std::fs::read_to_string(path).unwrap();
    assert!(updated.starts_with("// JustThemeData.inkAndPaper();"));
    assert_eq!(
        updated
            .matches("preset: JustThemePreset.neobrutalism")
            .count(),
        2
    );
    assert!(updated.contains("tint: JustTint.graphite,"));
    assert!(updated.contains("tint: JustTint(hue: 20),"));
    assert!(!updated.contains("preset: JustThemePreset.default_"));
    let retry = update_bootstrap_preset(dir.path(), &theme_rel(), "neobrutalism").unwrap();
    assert_eq!(retry, ThemeUpdateOutcome::AlreadySynced);
}

#[test]
fn test_register_theme_extension_multiline_import_not_split() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("theme_data_material.dart");
    let src = "import 'package:flutter/material.dart'\n  show ThemeData, ThemeExtension;\n\nclass T {\n  static const list = [\n    // CLI:REGISTER_EXTENSIONS\n  ];\n}\n";
    std::fs::write(&theme_path, src).unwrap();

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );
    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(
        updated.contains(
            "import 'package:flutter/material.dart'\n  show ThemeData, ThemeExtension;\nimport 'package:my_app/widgets/button/just_button_theme.dart';"
        ),
        "multiline import was split:\n{updated}"
    );
}

#[test]
fn test_register_theme_extension_comment_and_string_anchor_traps() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("theme_data_material.dart");
    let src = "const hint = '// CLI:REGISTER_EXTENSIONS';\n/* // CLI:REGISTER_EXTENSIONS */\n// note // CLI:REGISTER_EXTENSIONS\nfinal ext = [\n  // CLI:REGISTER_EXTENSIONS\n];\n// CLI:REGISTER_EXTENSIONS\n";
    std::fs::write(&theme_path, src).unwrap();

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );
    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert_eq!(
        updated.matches("JustButtonTheme.defaults,").count(),
        1,
        "must replace exactly one real anchor:\n{updated}"
    );
    assert!(
        updated.contains("const hint = '// CLI:REGISTER_EXTENSIONS';"),
        "{updated}"
    );
    assert!(
        updated.contains("/* // CLI:REGISTER_EXTENSIONS */"),
        "{updated}"
    );
    assert!(
        updated.contains("  JustButtonTheme.defaults,\n  // CLI:REGISTER_EXTENSIONS"),
        "{updated}"
    );
}

#[test]
fn test_register_theme_extension_substring_and_comment_import_traps() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("theme_data_material.dart");
    let src = concat!(
        "// import 'package:my_app/widgets/button/just_button_theme.dart';\n",
        "// JustButtonTheme.defaults,\n",
        "import 'package:my_app/widgets/button/my_just_button_theme.dart';\n",
        "final list = [\n",
        "  MyJustButtonTheme.defaults,\n",
        "  // CLI:REGISTER_EXTENSIONS\n",
        "];\n",
    );
    std::fs::write(&theme_path, src).unwrap();

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );
    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(
        updated.contains("\nimport 'package:my_app/widgets/button/just_button_theme.dart';\n"),
        "missing real import:\n{updated}"
    );
    assert!(
        updated.contains("  JustButtonTheme.defaults,\n  // CLI:REGISTER_EXTENSIONS"),
        "missing real registration:\n{updated}"
    );
}

#[test]
fn test_register_theme_extension_preserves_crlf_and_trailing_newline() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("theme_data_material.dart");
    let src = "import 'package:flutter/material.dart';\r\n\r\nfinal list = [\r\n  // CLI:REGISTER_EXTENSIONS\r\n];";
    std::fs::write(&theme_path, src).unwrap();

    assert!(
        register_theme_extension(
            &theme_path,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .unwrap()
    );
    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(!updated.ends_with('\n'), "must not add trailing newline");
    let stripped = updated.replace("\r\n", "");
    assert!(
        !stripped.contains('\n'),
        "found bare LF in CRLF file:\n{updated:?}"
    );
}

#[cfg(unix)]
#[test]
fn test_register_theme_extension_rejects_symlink() {
    let dir = tempdir().unwrap();
    let outside = tempdir().unwrap();
    let real_file = outside.path().join("theme_data_material.dart");
    std::fs::write(&real_file, "// CLI:REGISTER_EXTENSIONS\n").unwrap();
    let link = dir.path().join("theme_data_material.dart");
    std::os::unix::fs::symlink(&real_file, &link).unwrap();

    assert!(
        register_theme_extension(
            &link,
            "my_app",
            "package:my_app/widgets/button/just_button_theme.dart",
            "JustButtonTheme",
        )
        .is_err()
    );
}
