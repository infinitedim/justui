#![expect(
    clippy::missing_errors_doc,
    clippy::missing_panics_doc,
    clippy::too_many_lines,
    clippy::unwrap_used,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use regex::Regex;
use std::io::Write;

use crate::config::JustUIConfig;
use crate::utils::{embedded_templates, logger, prompt, pubspec_editor};

fn to_lib_path(input: &str) -> String {
    let trimmed = input.trim();
    if trimmed.starts_with("lib/") {
        trimmed.to_string()
    } else {
        format!("lib/{trimmed}")
    }
}

fn resolve_shared_dir(raw_input: &str, components_dir: &str, default_full_path: &str) -> String {
    let trimmed = raw_input.trim();

    if trimmed.is_empty() {
        return default_full_path.to_string();
    }

    if trimmed.contains('/') || trimmed.starts_with("lib") {
        return to_lib_path(trimmed);
    }

    format!("{components_dir}/{trimmed}")
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum, serde::Serialize, serde::Deserialize,
)]
#[serde(rename_all = "lowercase")]
pub enum PresetArg {
    #[value(name = "default", alias = "d")]
    Default,
    #[value(name = "neobrutalism", alias = "neo")]
    Neobrutalism,
}

impl PresetArg {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Default => "default",
            Self::Neobrutalism => "neobrutalism",
        }
    }
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum, serde::Serialize, serde::Deserialize,
)]
#[serde(rename_all = "lowercase")]
pub enum ColorSpaceArg {
    Hsl,
    Oklch,
    Hsluv,
}

impl ColorSpaceArg {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Hsl => "hsl",
            Self::Oklch => "oklch",
            Self::Hsluv => "hsluv",
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct InitArgs {
    pub preset: Option<PresetArg>,
    pub color_space: Option<ColorSpaceArg>,
    pub components_dir: Option<String>,
    pub tokens_dir: Option<String>,
    pub auto_yes: bool,
    pub experimental: Option<String>,
    pub dart_target: Option<crate::utils::env_resolver::DartTarget>,
    pub seed: Option<String>,
    pub dark: bool,
}

pub fn run(args: InitArgs) -> Result<()> {
    if !std::path::Path::new("pubspec.yaml").exists() {
        anyhow::bail!(
            "No pubspec.yaml found in the current directory.\n\
             Please run \"justui init\" from the root of your Flutter project."
        );
    }

    let config_path = std::path::Path::new(JustUIConfig::CONFIG_FILE_NAME);
    if config_path.exists() {
        logger::warning(&format!(
            "{} already exists in this project.",
            JustUIConfig::CONFIG_FILE_NAME
        ));
        return Ok(());
    }

    logger::stdout("=== JustUI Initialization Wizard ===");

    let preset = if let Some(p) = args.preset {
        p.as_str().to_string()
    } else if args.auto_yes {
        logger::stdout("[auto] Using preset: default");
        "default".to_string()
    } else {
        logger::stdout("");
        logger::stdout("Select visual style preset:");
        let preset_idx = prompt::select_one(
            "Choose preset",
            &["default", "neobrutalism (alias: neo)"],
            0,
        )?;
        if preset_idx == 1 {
            "neobrutalism".to_string()
        } else {
            "default".to_string()
        }
    };

    let color_space = if let Some(cs) = args.color_space {
        cs.as_str().to_string()
    } else if args.auto_yes {
        logger::stdout("[auto] Using color space: hsl");
        "hsl".to_string()
    } else {
        logger::stdout("");
        logger::stdout("Select color space engine:");
        let cs_idx = prompt::select_one(
            "Choose color space",
            &[
                "hsl (classic)",
                "oklch (perceptual uniform)",
                "hsluv (gamut-safe)",
            ],
            0,
        )?;
        match cs_idx {
            1 => "oklch".to_string(),
            2 => "hsluv".to_string(),
            _ => "hsl".to_string(),
        }
    };

    let components_dir = if let Some(d) = args.components_dir {
        to_lib_path(&d)
    } else if args.auto_yes {
        let dir = "lib/widgets".to_string();
        logger::stdout(&format!("[auto] Using components dir: {dir}"));
        dir
    } else {
        logger::stdout("");
        logger::stdout("Select UI components directory (will be created under lib/):");
        let comp_choices = &["widgets", "components", "Custom..."];
        let comp_idx = prompt::select_one("Choose components dir", comp_choices, 0)?;

        if comp_idx == 2 {
            let custom_name = prompt::ask("Enter folder name (under lib/)", "ui")?;
            to_lib_path(&custom_name)
        } else {
            format!("lib/{}", comp_choices[comp_idx])
        }
    };

    let tokens_dir = if let Some(t) = args.tokens_dir {
        to_lib_path(&t)
    } else if args.auto_yes {
        let dir = "lib/tokens".to_string();
        logger::stdout(&format!("[auto] Using tokens dir: {dir}"));
        dir
    } else {
        logger::stdout("");
        let tokens_input = prompt::ask("Enter design tokens folder name (under lib/)", "tokens")?;
        to_lib_path(&tokens_input)
    };

    let shared_dir_default = format!("{components_dir}/shared");
    let shared_dir = if args.auto_yes {
        logger::stdout(&format!("[auto] Using shared dir: {shared_dir_default}"));
        shared_dir_default
    } else {
        logger::stdout(&format!(
            "  (This folder will be created relative to '{components_dir}', e.g. '{shared_dir_default}')"
        ));
        let raw_shared_dir = prompt::ask(
            "Enter shared components folder name (leave blank for default)",
            "shared",
        )?;
        resolve_shared_dir(&raw_shared_dir, &components_dir, &shared_dir_default)
    };

    let hex_regex = Regex::new(r"^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$").unwrap();
    let brand_color = if let Some(ref s) = args.seed {
        let trimmed = s.trim();
        if !hex_regex.is_match(trimmed) {
            anyhow::bail!(
                "Invalid HEX color format: \"{trimmed}\". Expected format e.g. #3b82f6 or 3b82f6."
            );
        }
        if trimmed.starts_with('#') {
            trimmed.to_string()
        } else {
            format!("#{trimmed}")
        }
    } else if args.auto_yes {
        let color = "#3b82f6".to_string();
        logger::stdout(&format!("[auto] Using brand color: {color}"));
        color
    } else {
        loop {
            let input = prompt::ask("Enter your brand seed color (HEX)", "#3b82f6")?;
            if hex_regex.is_match(&input) {
                break input;
            }
            logger::error("Invalid HEX color format. Please try again (e.g. #3b82f6 or FFF).");
        }
    };

    let mut clean_hex = brand_color.replace('#', "").to_uppercase();
    if clean_hex.len() == 3 {
        clean_hex = clean_hex.chars().flat_map(|c| [c, c]).collect();
    }
    let hex_code = format!("0xFF{clean_hex}");

    if let Some(ref feat) = args.experimental
        && feat != "auto-detect-flutter-version"
    {
        logger::warning(&format!(
            "Unknown experimental feature: \"{feat}\". Ignoring."
        ));
    }

    let dart_target = if let Some(dt) = args.dart_target {
        dt
    } else {
        let target = crate::utils::env_resolver::resolve_dart_target(std::path::Path::new("."));
        logger::info(&format!("Auto-detected dart_target: {target:?}"));
        target
    };

    let config = JustUIConfig {
        version: JustUIConfig::CURRENT_VERSION,
        components_dir,
        tokens_dir: tokens_dir.clone(),
        shared_dir,
        registry_url: JustUIConfig::DEFAULT_REGISTRY_URL.to_string(),
        preset: preset.clone(),
        color_space: color_space.clone(),
        dart_target,
    };
    for path in [
        &config.components_dir,
        &config.tokens_dir,
        &config.shared_dir,
    ] {
        let relative = crate::utils::path_guard::ProjectRelPath::new(path)?;
        crate::utils::path_guard::safe_join(std::path::Path::new("."), &relative)?;
    }

    let pkg_name = pubspec_editor::get_package_name(std::path::Path::new("pubspec.yaml"))
        .unwrap_or_else(|_| "flutter_app".to_string());

    embedded_templates::extract_tokens(std::path::Path::new(&tokens_dir), &pkg_name, dart_target)?;
    embedded_templates::extract_core(
        std::path::Path::new("lib/core"),
        &pkg_name,
        &tokens_dir,
        dart_target,
    )?;

    logger::success("Design tokens & Core engine scaffolded locally.");

    let theme_rel =
        crate::utils::path_guard::ProjectRelPath::new("lib/core/theme/just_theme.dart")?;
    let theme_path = crate::utils::path_guard::safe_join(std::path::Path::new("."), &theme_rel)?;
    std::fs::create_dir_all("lib/core/theme")
        .map_err(|e| anyhow::anyhow!("Failed to create lib/core/theme: {e}"))?;

    let preset_param = if preset == "neobrutalism" {
        "\n  preset: JustThemePreset.neobrutalism,"
    } else {
        ""
    };

    let color_space_param = match color_space.as_str() {
        "oklch" => "\n  colorSpace: JustColorSpaceEngine.oklch,",
        "hsluv" => "\n  colorSpace: JustColorSpaceEngine.hsluv,",
        _ => "",
    };

    let default_theme_ref = if args.dark {
        "justThemeDark"
    } else {
        "justThemeLight"
    };
    let theme_content = format!(
        "import 'package:flutter/widgets.dart' show Color;\n\
         import '../just_ui_core.dart';\n\
         \n\
         /// Dynamically generated light theme from brand seed color.\n\
         final JustThemeData justThemeLight = JustThemeData.fromSeed(\n\
           const Color({hex_code}),\n\
           isDark: false,{preset_param}{color_space_param}\n\
         );\n\
         \n\
         /// Dynamically generated dark theme from brand seed color.\n\
         final JustThemeData justThemeDark = JustThemeData.fromSeed(\n\
           const Color({hex_code}),\n\
           isDark: true,{preset_param}{color_space_param}\n\
         );\n\
         \n\
         /// Default bootstrap theme matching configuration.\n\
         final JustThemeData justTheme = {default_theme_ref};\n"
    );

    embedded_templates::write_scaffold(&theme_path, &theme_content)?;

    let mut config_temp = tempfile::NamedTempFile::new_in(".")?;
    config_temp.write_all(config.to_yaml_string().as_bytes())?;
    config_temp.flush()?;
    config_temp.persist_noclobber(config_path)?;
    logger::success("JustUI configuration initialized.");

    logger::success("Bootstrap theme created at lib/core/theme/just_theme.dart");

    Ok(())
}

#[cfg(test)]
#[path = "init_tests.rs"]
mod tests;
