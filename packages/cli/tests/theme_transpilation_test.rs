use std::ffi::OsString;
use std::path::Path;
use std::process::Command;

use justui_cli::utils::constructor_transpiler::transpile_to_standard_constructor;
use justui_cli::utils::embedded_templates::sanitize_theme_data_material;

fn analyze_standard_file(dir: &Path, name: &str, src: &str) -> anyhow::Result<Vec<String>> {
    let (converted, skipped) = transpile_to_standard_constructor(src);
    assert!(
        skipped.is_empty(),
        "{name} skipped classes under DartTarget::Standard: {skipped:?}"
    );
    assert!(
        !converted.contains("class const "),
        "{name} still has `class const`"
    );

    let out_path = dir.join("lib").join(name);
    std::fs::write(&out_path, &converted)?;
    let dart_bin = std::env::var_os("DART_BIN").unwrap_or_else(|| OsString::from("dart"));
    let out = Command::new(dart_bin)
        .args(["analyze"])
        .arg(&out_path)
        .current_dir(dir)
        .output()?;
    let errs = String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(str::trim)
        .filter(|line| {
            line.starts_with("error -")
                && (line.contains("primary_constructor")
                    || line.contains("expected_")
                    || line.contains("experiment_not_enabled"))
        })
        .map(|line| format!("{name}: {line}"))
        .collect();
    Ok(errs)
}

#[test]
fn review_standard_transpiler_produces_valid_dart_for_p3_theme_files() -> anyhow::Result<()> {
    let files: [(&str, &str); 4] = [
        (
            "tint.dart",
            include_str!("../../core/lib/src/theme/tint.dart"),
        ),
        (
            "preset_tokens.dart",
            include_str!("../../core/lib/src/theme/preset_tokens.dart"),
        ),
        (
            "shadow_scheme.dart",
            include_str!("../../core/lib/src/theme/schemes/shadow_scheme.dart"),
        ),
        (
            "theme_data.dart",
            include_str!("../../core/lib/src/theme/theme_data.dart"),
        ),
    ];
    let temp_dir = tempfile::tempdir()?;
    std::fs::write(
        temp_dir.path().join("pubspec.yaml"),
        "name: review_tmp\nenvironment:\n  sdk: '>=3.8.0 <4.0.0'\n",
    )?;
    std::fs::create_dir_all(temp_dir.path().join("lib"))?;
    let mut failures = Vec::new();
    for (name, src) in files {
        failures.extend(analyze_standard_file(temp_dir.path(), name, src)?);
    }
    assert!(
        failures.is_empty(),
        "Syntax/primary-constructor errors under DartTarget::Standard:\n{}",
        failures.join("\n")
    );
    Ok(())
}

#[test]
fn review_sanitize_theme_data_material_preserves_anchor_and_drops_no_extensions() {
    let src = include_str!("../../core/lib/src/theme/theme_data_material.dart");
    let clean = sanitize_theme_data_material(src);
    assert!(clean.contains("        // CLI:REGISTER_EXTENSIONS"));
    assert!(clean.contains("textSelectionTheme"));
}
