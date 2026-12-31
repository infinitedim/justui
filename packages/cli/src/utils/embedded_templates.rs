use anyhow::Result;
use rust_embed::RustEmbed;
use std::io::Write;
use std::path::Path;

use crate::utils::constructor_transpiler::apply_dart_target;
use crate::utils::env_resolver::{DartTarget, apply_material_target, resolve_material_target};
use crate::utils::logger;

fn validate_destination(path: &Path) -> Result<()> {
    let root = std::env::current_dir()?;
    let relative = crate::utils::path_guard::ProjectRelPath::from_project_root(&root, path)?;
    crate::utils::path_guard::safe_join(&root, &relative)?;
    Ok(())
}

pub(crate) fn write_scaffold(path: &Path, content: &str) -> Result<bool> {
    validate_destination(path)?;
    let mut staging = tempfile::Builder::new().suffix(".dart").tempfile()?;
    staging.as_file_mut().write_all(content.as_bytes())?;
    staging.as_file_mut().flush()?;
    // Windows cannot atomically replace the staging file while its handle is open.
    let staging = staging.into_temp_path();
    crate::utils::dart_formatter::format_and_refresh_metadata(&staging)?;
    let content = std::fs::read_to_string(&staging)?;
    if path.exists() {
        if std::fs::read_to_string(path)? == content {
            return Ok(false);
        }
        anyhow::bail!("existing scaffold file requires review: {}", path.display());
    }
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    std::fs::create_dir_all(parent)?;
    let mut temp = tempfile::NamedTempFile::new_in(parent)?;
    temp.write_all(content.as_bytes())?;
    temp.flush()?;
    temp.persist_noclobber(path)?;
    Ok(true)
}

#[derive(RustEmbed)]
#[folder = "templates/ai/"]
pub(crate) struct AiAssets;

#[derive(RustEmbed)]
#[folder = "../tokens/lib/"]
pub struct TokensAssets;

#[derive(RustEmbed)]
#[folder = "../core/lib/"]
pub struct CoreAssets;

pub(crate) struct FontAsset {
    pub(crate) filename: &'static str,
    pub(crate) weight: u16,
    bytes: &'static [u8],
}

macro_rules! font_asset {
    ($filename:literal, $weight:literal) => {
        FontAsset {
            filename: $filename,
            weight: $weight,
            bytes: include_bytes!(concat!("../../../tokens/assets/fonts/", $filename)),
        }
    };
}

pub(crate) const FONT_FAMILIES: [(&str, &[FontAsset]); 2] = [
    (
        "PlusJakartaSans",
        &[
            font_asset!("PlusJakartaSans-Regular.ttf", 400),
            font_asset!("PlusJakartaSans-Medium.ttf", 500),
            font_asset!("PlusJakartaSans-SemiBold.ttf", 600),
            font_asset!("PlusJakartaSans-Bold.ttf", 700),
        ],
    ),
    (
        "IBMPlexMono",
        &[
            font_asset!("IBMPlexMono-Regular.ttf", 400),
            font_asset!("IBMPlexMono-Medium.ttf", 500),
        ],
    ),
];

const LICENSES: [FontAsset; 2] = [
    font_asset!("PlusJakartaSans-OFL.txt", 0),
    font_asset!("IBMPlexMono-OFL.txt", 0),
];

/// # Errors
/// Returns an error on an unsafe path, file conflict, or filesystem failure.
pub(crate) fn extract_fonts(root: &Path) -> Result<()> {
    use crate::utils::path_guard::{ProjectRelPath, safe_join};
    let fonts_dir = ProjectRelPath::new("assets/fonts")?;
    let mut pending = Vec::new();
    for asset in FONT_FAMILIES
        .iter()
        .flat_map(|(_, fonts)| *fonts)
        .chain(&LICENSES)
    {
        let relative = fonts_dir.join_segment(asset.filename)?;
        let destination = safe_join(root, &relative)?;
        match std::fs::read(&destination) {
            Ok(bytes) if bytes == asset.bytes => continue,
            Ok(_) => anyhow::bail!(
                "existing font file requires review: {}",
                destination.display()
            ),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(e.into()),
        }
        pending.push((destination, asset.bytes));
    }
    for (destination, bytes) in pending {
        let parent = destination.parent().unwrap_or(root);
        std::fs::create_dir_all(parent)?;
        let mut temp = tempfile::NamedTempFile::new_in(parent)?;
        temp.write_all(bytes)?;
        temp.flush()?;
        temp.persist_noclobber(&destination)?;
    }
    Ok(())
}

/// Extracts embedded design token files into `target_tokens_dir`.
///
/// # Errors
/// Returns an error if writing any extracted token file fails.
pub fn extract_tokens(
    target_tokens_dir: &Path,
    package_name: &str,
    dart_target: DartTarget,
) -> Result<()> {
    logger::info(&format!(
        "Extracting design tokens to {}...",
        target_tokens_dir.display()
    ));

    for file_path in TokensAssets::iter() {
        let path_str = file_path.as_ref();

        if let Some(content) = TokensAssets::get(path_str) {
            let Ok(mut file_content) = String::from_utf8(content.data.to_vec()) else {
                continue;
            };

            file_content = rewrite_tokens_internal_imports(&file_content, package_name);
            file_content = apply_dart_target(&file_content, dart_target);

            let rel_path_str = path_str
                .strip_prefix("src/")
                .or_else(|| path_str.strip_prefix("src\\"))
                .unwrap_or(path_str);

            let dest_path = target_tokens_dir.join(rel_path_str);
            write_scaffold(&dest_path, &file_content)?;
        }
    }

    Ok(())
}

/// Extracts embedded core theming files into `target_core_dir`, adapting
/// constructors and Material imports for the target project.
///
/// # Errors
/// Returns an error if writing any extracted core file fails.
pub fn extract_core(
    target_core_dir: &Path,
    package_name: &str,
    tokens_dir: &str,
    dart_target: DartTarget,
) -> Result<()> {
    logger::info(&format!(
        "Extracting core theming engine to {}...",
        target_core_dir.display()
    ));

    let project_root = target_core_dir
        .parent()
        .and_then(Path::parent)
        .filter(|root| !root.as_os_str().is_empty() && root.join("pubspec.yaml").exists())
        .unwrap_or_else(|| Path::new("."));
    let material_target = resolve_material_target(project_root);

    for file_path in CoreAssets::iter() {
        let path_str = file_path.as_ref();

        if path_str.starts_with("src/components/") || path_str.starts_with("src\\components\\") {
            continue;
        }

        if let Some(content) = CoreAssets::get(path_str) {
            let Ok(mut file_content) = String::from_utf8(content.data.to_vec()) else {
                continue;
            };

            file_content = rewrite_core_internal_imports(&file_content, package_name, tokens_dir);

            if path_str.ends_with("theme_data_material.dart") {
                file_content = sanitize_theme_data_material(&file_content);
            }
            file_content = apply_material_target(&file_content, material_target);
            file_content = apply_dart_target(&file_content, dart_target);

            let rel_path_str = path_str
                .strip_prefix("src/")
                .or_else(|| path_str.strip_prefix("src\\"))
                .unwrap_or(path_str);

            let dest_path = target_core_dir.join(rel_path_str);
            write_scaffold(&dest_path, &file_content)?;
        }
    }

    Ok(())
}

fn rewrite_tokens_internal_imports(content: &str, _package_name: &str) -> String {
    content
        .replace("export 'src/", "export '")
        .replace("import 'src/", "import '")
}

fn rewrite_core_internal_imports(content: &str, package_name: &str, tokens_dir: &str) -> String {
    let tokens_dir_rel = tokens_dir.strip_prefix("lib/").unwrap_or(tokens_dir);
    let tokens_import = format!("package:{package_name}/{tokens_dir_rel}/just_ui_tokens.dart");

    content
        .replace("export 'src/", "export '")
        .replace("import 'src/", "import '")
        .replace(
            "import 'package:just_ui_tokens/just_ui_tokens.dart';",
            &format!("import '{tokens_import}';"),
        )
        .replace(
            "export 'package:just_ui_tokens/just_ui_tokens.dart';",
            &format!("export '{tokens_import}';"),
        )
        .replace(
            "package:just_ui_tokens/src/",
            &format!("package:{package_name}/{tokens_dir_rel}/"),
        )
        .replace(
            "package:just_ui_tokens/",
            &format!("package:{package_name}/{tokens_dir_rel}/"),
        )
        .replace(
            "package:just_ui_core/src/",
            &format!("package:{package_name}/core/"),
        )
        .replace(
            "package:just_ui_core/",
            &format!("package:{package_name}/core/"),
        )
}

pub fn sanitize_theme_data_material(content: &str) -> String {
    let mut lines = Vec::new();
    let mut in_extensions = false;

    for line in content.lines() {
        let trimmed = line.trim();

        // Strip private component imports
        if trimmed.starts_with("import ")
            && (trimmed.contains("/components/") || trimmed.contains("_theme.dart"))
        {
            continue;
        }

        if matches!(
            trimmed,
            "extensions: const ["
                | "extensions: ["
                | "extensions: const <ThemeExtension<dynamic>>["
        ) {
            in_extensions = true;
            lines.push(line.to_string());
            lines.push("        // CLI:REGISTER_EXTENSIONS".to_string());
            continue;
        }

        if in_extensions {
            if trimmed.starts_with("],") || trimmed == "]" {
                in_extensions = false;
                lines.push(line.to_string());
            }
            continue;
        }

        lines.push(line.to_string());
    }

    lines.join("\n") + "\n"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn font_copy_detects_conflicts_before_writing_other_assets() {
        let dir = tempfile::tempdir().unwrap();
        let fonts = dir.path().join("assets/fonts");
        std::fs::create_dir_all(&fonts).unwrap();
        let existing = fonts.join("IBMPlexMono-Regular.ttf");
        std::fs::write(&existing, b"local font").unwrap();

        assert!(extract_fonts(dir.path()).is_err());
        assert_eq!(std::fs::read(&existing).unwrap(), b"local font");
        assert_eq!(std::fs::read_dir(&fonts).unwrap().count(), 1);
    }

    #[test]
    fn scaffold_retry_preserves_user_changes() {
        let _lock = crate::utils::lock_test_mutex();
        let dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(dir.path());
        let path = Path::new("lib/core/example.dart");
        assert!(write_scaffold(path, "class Example { final int x; Example(this.x); }").unwrap());
        assert!(!write_scaffold(path, "class Example { final int x; Example(this.x); }").unwrap());
        std::fs::write(path, "// user edit\n").unwrap();
        assert!(write_scaffold(path, "class Example { final int x; Example(this.x); }").is_err());
        assert_eq!(std::fs::read_to_string(path).unwrap(), "// user edit\n");
    }

    #[test]
    fn validate_destination_rejects_relative_backslash_and_allows_abs_project_path() {
        let _lock = crate::utils::lock_test_mutex();
        let dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(dir.path());
        let cwd = std::env::current_dir().unwrap();

        assert!(validate_destination(Path::new("lib\\tokens\\colors.dart")).is_err());
        assert!(validate_destination(Path::new(".\\lib\\core\\theme\\just_theme.dart")).is_err());

        let abs_dest = cwd.join("lib").join("tokens").join("colors.dart");
        assert!(validate_destination(&abs_dest).is_ok());
    }

    #[test]
    fn test_rewrite_imports_helpers() {
        let tok_res = rewrite_tokens_internal_imports("import 'src/colors/color.dart';", "my_app");
        assert_eq!(tok_res, "import 'colors/color.dart';");

        let core_res = rewrite_core_internal_imports(
            "import 'package:just_ui_tokens/just_ui_tokens.dart';\nimport 'src/theme/theme.dart';",
            "my_app",
            "lib/tokens",
        );
        assert!(core_res.contains("import 'package:my_app/tokens/just_ui_tokens.dart';"));
        assert!(core_res.contains("import 'theme/theme.dart';"));

        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());
        let tok_dir = temp_dir.path().join("tokens");
        let core_dir = temp_dir.path().join("core");

        assert!(extract_tokens(&tok_dir, "my_app", DartTarget::Standard).is_ok());
        assert!(extract_core(&core_dir, "my_app", "lib/tokens", DartTarget::Standard).is_ok());

        let provider = std::fs::read_to_string(core_dir.join("theme/theme_provider.dart")).unwrap();
        assert!(provider.contains("const JustThemeProvider({"));
        assert!(!provider.contains("class const"));

        let primary_dir = temp_dir.path().join("core_primary");
        assert!(extract_core(&primary_dir, "my_app", "lib/tokens", DartTarget::Primary).is_ok());
        let provider =
            std::fs::read_to_string(primary_dir.join("theme/theme_provider.dart")).unwrap();
        assert!(provider.contains("class const JustThemeProvider({"));
    }

    #[test]
    fn test_sanitize_theme_data_material() {
        let dirty = r"import 'package:flutter/material.dart';
import '../components/button/just_button_theme.dart';
import 'theme_data.dart';

      extensions: const [
        // CLI:REGISTER_EXTENSIONS
        JustButtonTheme.defaults,
      ],
";
        let clean = sanitize_theme_data_material(dirty);
        assert!(!clean.contains("just_button_theme.dart"));
        assert!(!clean.contains("JustButtonTheme.defaults"));
        assert!(clean.contains("// CLI:REGISTER_EXTENSIONS"));
    }

    #[test]
    fn test_sanitize_theme_data_material_typed_extensions_list() {
        let dirty = r"import 'package:flutter/material.dart';
import '../components/button/just_button_theme.dart';
import 'theme_data.dart';

      extensions: const <ThemeExtension<dynamic>>[
        JustButtonTheme.defaults,
      ],
";
        let clean = sanitize_theme_data_material(dirty);
        assert!(!clean.contains("just_button_theme.dart"));
        assert!(!clean.contains("JustButtonTheme.defaults"));
        assert!(clean.contains("extensions: const <ThemeExtension<dynamic>>["));
        assert!(clean.contains("// CLI:REGISTER_EXTENSIONS"));
    }

    #[test]
    fn test_extract_core_adapts_material_import() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        // 1. Without material_ui in pubspec -> theme_data_material.dart uses package:flutter/material.dart
        std::fs::write(
            "pubspec.yaml",
            "name: my_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        let core_fallback = temp_dir.path().join("core_fallback");
        extract_core(&core_fallback, "my_app", "lib/tokens", DartTarget::Primary).unwrap();
        let theme_fallback =
            std::fs::read_to_string(core_fallback.join("theme/theme_data_material.dart")).unwrap();
        assert!(theme_fallback.contains("import 'package:flutter/material.dart';"));
        assert!(!theme_fallback.contains("import 'package:material_ui/material_ui.dart';"));

        // 2. With Flutter 3.50 + material_ui in pubspec -> theme_data_material.dart uses package:material_ui/material_ui.dart
        std::fs::write(
            "pubspec.yaml",
            "name: my_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n  material_ui: ^1.11.0\n",
        )
        .unwrap();
        let core_material_ui = temp_dir.path().join("core_material_ui");
        extract_core(
            &core_material_ui,
            "my_app",
            "lib/tokens",
            DartTarget::Primary,
        )
        .unwrap();
        let theme_material_ui =
            std::fs::read_to_string(core_material_ui.join("theme/theme_data_material.dart"))
                .unwrap();
        assert!(theme_material_ui.contains("import 'package:material_ui/material_ui.dart';"));
        assert!(!theme_material_ui.contains("import 'package:flutter/material.dart';"));
    }
}
