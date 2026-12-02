use super::*;
use tempfile::tempdir;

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
fn test_update_bootstrap_preset_inserts_into_default_template() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("just_theme.dart");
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
    std::fs::write(&theme_path, default_template).unwrap();

    let outcome = update_bootstrap_preset(&theme_path, "neobrutalism").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert_eq!(
        updated
            .matches("preset: JustThemePreset.neobrutalism,")
            .count(),
        2
    );

    // Idempotent second run
    let second = update_bootstrap_preset(&theme_path, "neobrutalism").unwrap();
    assert_eq!(second, ThemeUpdateOutcome::AlreadySynced);
}

#[test]
fn test_update_bootstrap_preset_switches_back_to_default_and_handles_shorthand() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("just_theme.dart");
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
    std::fs::write(&theme_path, content).unwrap();

    let outcome = update_bootstrap_preset(&theme_path, "default").unwrap();
    assert_eq!(outcome, ThemeUpdateOutcome::Updated);

    let updated = std::fs::read_to_string(&theme_path).unwrap();
    assert!(updated.contains("preset: JustThemePreset.default_,"));
    assert!(!updated.contains("neobrutalism"));
}

#[test]
fn test_update_bootstrap_preset_skips_missing_or_custom_file() {
    let dir = tempdir().unwrap();
    let missing_path = dir.path().join("missing_theme.dart");
    assert_eq!(
        update_bootstrap_preset(&missing_path, "neobrutalism").unwrap(),
        ThemeUpdateOutcome::Skipped
    );
    assert!(!missing_path.exists());

    let custom_path = dir.path().join("custom_theme.dart");
    let custom_body = "final myTheme = buildCustomCompanyTheme();\n";
    std::fs::write(&custom_path, custom_body).unwrap();
    assert_eq!(
        update_bootstrap_preset(&custom_path, "neobrutalism").unwrap(),
        ThemeUpdateOutcome::Skipped
    );
    assert_eq!(std::fs::read_to_string(&custom_path).unwrap(), custom_body);
}

#[test]
fn test_update_bootstrap_preset_rejects_invalid_preset_identifier() {
    let dir = tempdir().unwrap();
    let theme_path = dir.path().join("just_theme.dart");
    std::fs::write(&theme_path, "final x = JustThemeData();\n").unwrap();

    assert!(update_bootstrap_preset(&theme_path, "neobrutalism,\n// evil").is_err());
    assert!(update_bootstrap_preset(&theme_path, "UPPER").is_err());
    assert!(update_bootstrap_preset(&theme_path, "bad-name").is_err());
    assert!(update_bootstrap_preset(&theme_path, "").is_err());
}

#[test]
fn test_preset_regex_statics_initialize() {
    assert!(PRESET_ARG_REGEX.is_match("preset: JustThemePreset.neobrutalism"));
    assert!(PRESET_ARG_REGEX.is_match("preset: .default_"));
    assert!(PRESET_IDENT_REGEX.is_match("default"));
    assert!(PRESET_IDENT_REGEX.is_match("neobrutalism"));
}
