#![expect(
    clippy::missing_errors_doc,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::Result;
use regex::Regex;
use std::io::Write;
use std::sync::LazyLock;

use crate::config::JustUIConfig;
use crate::utils::{embedded_templates, logger, prompt, pubspec_editor};

#[derive(Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum)]
pub enum TintArg {
    Warm,
    Graphite,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum TintChoice {
    Warm,
    Graphite,
    Hue(u16),
}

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
    pub tint: Option<TintArg>,
    pub tint_hue: Option<u16>,
    pub no_font: bool,
    pub dark: bool,
}

pub fn run(args: InitArgs) -> Result<()> {
    let pubspec = crate::utils::path_guard::safe_join(
        std::path::Path::new("."),
        &crate::utils::path_guard::ProjectRelPath::new("pubspec.yaml")?,
    )?;
    if !pubspec.exists() {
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

    let tint = resolve_tint(
        args.seed.as_deref(),
        args.tint,
        args.tint_hue,
        args.auto_yes,
    )?;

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
        preset,
        color_space,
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

    let pkg_name =
        pubspec_editor::get_package_name(&pubspec).unwrap_or_else(|_| "flutter_app".to_string());

    let starter = super::ai::starter(&config, &pkg_name)?;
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

    let theme_content = theme_template(&config.preset, tint, args.dark);
    embedded_templates::write_scaffold(&theme_path, &theme_content)?;

    if !args.no_font {
        embedded_templates::extract_fonts(std::path::Path::new("."))?;
        for family in pubspec_editor::register_justui_fonts(std::path::Path::new("pubspec.yaml"))? {
            logger::info(&format!(
                "Font family {family} already registered; leaving it unchanged."
            ));
        }
    }

    let mut config_temp = tempfile::NamedTempFile::new_in(".")?;
    config_temp.write_all(config.to_yaml_string().as_bytes())?;
    config_temp.flush()?;
    config_temp.persist_noclobber(config_path)?;
    logger::success("JustUI configuration initialized.");

    logger::success("Bootstrap theme created at lib/core/theme/just_theme.dart");
    super::ai::bootstrap(starter).map_err(|error| {
        anyhow::anyhow!(
            "project initialized but AI guidance failed: {error}. Run justui ai init to retry"
        )
    })?;

    Ok(())
}

fn resolve_tint(
    seed: Option<&str>,
    tint: Option<TintArg>,
    tint_hue: Option<u16>,
    auto_yes: bool,
) -> Result<TintChoice> {
    static HEX_SEED: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
            .expect("invariant: seed hex regex is valid")
    });
    let tint = if let Some(s) = seed {
        let trimmed = s.trim();
        if !HEX_SEED.is_match(trimmed) {
            anyhow::bail!(
                "Invalid HEX color format: \"{trimmed}\". Expected format e.g. #3b82f6 or 3b82f6."
            );
        }
        let hue = crate::utils::oklch::seed_tint_hue(trimmed)?;
        if let Some(h) = hue {
            logger::warning(&format!(
                "--seed is deprecated; using tint hue {h}. Use --tint-hue {h} next time."
            ));
            TintChoice::Hue(h)
        } else {
            logger::warning("--seed is deprecated; using warm tint. Use --tint warm next time.");
            TintChoice::Warm
        }
    } else if let Some(t) = tint {
        match t {
            TintArg::Warm => TintChoice::Warm,
            TintArg::Graphite => TintChoice::Graphite,
        }
    } else if let Some(h) = tint_hue {
        if h > 359 {
            anyhow::bail!("Tint hue must be 0-359.");
        }
        TintChoice::Hue(h)
    } else if auto_yes {
        logger::stdout("[auto] Using tint: warm");
        TintChoice::Warm
    } else {
        loop {
            let input = prompt::ask(
                "Choose a neutral tint: warm (default), graphite, or a hue 0-359",
                "warm",
            )?;
            let input = input.trim();
            if input.is_empty() || input.eq_ignore_ascii_case("warm") {
                break TintChoice::Warm;
            }
            if input.eq_ignore_ascii_case("graphite") {
                break TintChoice::Graphite;
            }
            if let Ok(h) = input.parse::<u16>()
                && h <= 359
            {
                break TintChoice::Hue(h);
            }
            logger::error("Invalid tint. Choose warm, graphite, or a hue from 0 to 359.");
        }
    };

    Ok(tint)
}

fn theme_template(preset: &str, tint: TintChoice, dark: bool) -> String {
    let preset_param = if preset == "default" {
        String::new()
    } else {
        format!("\n  preset: JustThemePreset.{preset},")
    };

    let tint_param = match tint {
        TintChoice::Warm => String::new(),
        TintChoice::Graphite => "\n  tint: JustTint.graphite,".to_string(),
        TintChoice::Hue(h) => format!("\n  tint: JustTint(hue: {h}),"),
    };

    let default_theme_ref = if dark {
        "justThemeDark"
    } else {
        "justThemeLight"
    };
    format!(
        "import 'dart:ui' show Brightness;
import '../just_ui_core.dart';

/// Ink and Paper light theme.
final JustThemeData justThemeLight = JustThemeData.inkAndPaper(
  brightness: Brightness.light,{preset_param}{tint_param}
);

/// Ink and Paper dark theme.
final JustThemeData justThemeDark = JustThemeData.inkAndPaper(
  brightness: Brightness.dark,{preset_param}{tint_param}
);

/// Default bootstrap theme matching configuration.
final JustThemeData justTheme = {default_theme_ref};
"
    )
}

#[cfg(test)]
#[path = "init_tests.rs"]
mod tests;
