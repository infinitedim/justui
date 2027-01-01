use anyhow::{Context, Result};
use regex::Regex;
use std::io::Write;
use std::path::Path;
use std::sync::LazyLock;

use crate::config::JustUIConfig;
use crate::utils::env_resolver::DartTarget;
use crate::utils::path_guard::{ProjectRelPath, check_not_symlink, safe_join};
use crate::utils::{embedded_templates, logger, prompt, pubspec_editor};

// JustUIConfig has no core_dir field yet; centralize the scaffolded core path here.
const DEFAULT_CORE_DIR: &str = "lib/core";

const FORBIDDEN_DIR_CHARS: &[char] = &[
    ':', '#', '{', '}', '[', ']', '&', '*', '!', '|', '>', '\'', '"', '%', '@', '`', ',', '?',
];

enum ConfigState {
    Missing,
    Exists,
}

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

fn normalize_slashes(input: &str) -> String {
    input.trim().replace('\\', "/")
}

fn starts_with_lib_segment(path: &str) -> bool {
    path.split('/').next() == Some("lib")
}

fn validate_dir_arg(label: &str, input: &str) -> Result<()> {
    if let Some(ch) = input
        .chars()
        .find(|c| c.is_control() || FORBIDDEN_DIR_CHARS.contains(c))
    {
        anyhow::bail!(
            "invalid {label} {input:?}: contains disallowed control or YAML character {ch:?}"
        );
    }
    Ok(())
}

fn to_lib_path(input: &str) -> String {
    let normalized = normalize_slashes(input);
    if normalized == "lib" || normalized.starts_with("lib/") {
        normalized
    } else {
        format!("lib/{normalized}")
    }
}

fn resolve_shared_dir(raw_input: &str, components_dir: &str, default_full_path: &str) -> String {
    let normalized = normalize_slashes(raw_input);

    if normalized.is_empty() {
        return default_full_path.to_string();
    }

    if normalized.contains('/') || starts_with_lib_segment(&normalized) {
        return to_lib_path(&normalized);
    }

    format!("{components_dir}/{normalized}")
}

fn check_config_state(config_path: &Path) -> Result<ConfigState> {
    check_not_symlink(config_path)?;
    match std::fs::symlink_metadata(config_path) {
        Ok(_) => Ok(ConfigState::Exists),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(ConfigState::Missing),
        Err(err) => {
            Err(anyhow::Error::new(err).context(format!("inspecting {}", config_path.display())))
        }
    }
}

fn resolve_package_name(pubspec_path: &Path) -> (String, Option<String>) {
    match pubspec_editor::get_package_name(pubspec_path) {
        Ok(name) => (name, None),
        Err(err) => (
            "flutter_app".to_string(),
            Some(format!(
                "could not read 'name:' from {}: {err}; using 'flutter_app'",
                pubspec_path.display()
            )),
        ),
    }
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

fn choose_preset(arg: Option<PresetArg>, auto_yes: bool) -> Result<String> {
    if let Some(p) = arg {
        return Ok(p.as_str().to_string());
    }
    if auto_yes {
        logger::stdout("[auto] Using preset: default");
        return Ok("default".to_string());
    }
    logger::stdout("");
    logger::stdout("Select visual style preset:");
    let preset_idx = prompt::select_one(
        "Choose preset",
        &["default", "neobrutalism (alias: neo)"],
        0,
    )?;
    if preset_idx == 1 {
        Ok("neobrutalism".to_string())
    } else {
        Ok("default".to_string())
    }
}

fn choose_color_space(arg: Option<ColorSpaceArg>, auto_yes: bool) -> Result<String> {
    if let Some(cs) = arg {
        return Ok(cs.as_str().to_string());
    }
    if auto_yes {
        logger::stdout("[auto] Using color space: hsl");
        return Ok("hsl".to_string());
    }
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
    Ok(match cs_idx {
        1 => "oklch".to_string(),
        2 => "hsluv".to_string(),
        _ => "hsl".to_string(),
    })
}

fn choose_components_dir(arg: Option<String>, auto_yes: bool) -> Result<String> {
    if let Some(d) = arg {
        validate_dir_arg("components_dir", &d)?;
        return Ok(to_lib_path(&d));
    }
    if auto_yes {
        let dir = "lib/widgets".to_string();
        logger::stdout(&format!("[auto] Using components dir: {dir}"));
        return Ok(dir);
    }
    logger::stdout("");
    logger::stdout("Select UI components directory (will be created under lib/):");
    let comp_choices = &["widgets", "components", "Custom..."];
    let comp_idx = prompt::select_one("Choose components dir", comp_choices, 0)?;
    if comp_idx == 2 {
        let custom_name = prompt::ask("Enter folder name (under lib/)", "ui")?;
        validate_dir_arg("components_dir", &custom_name)?;
        Ok(to_lib_path(&custom_name))
    } else {
        Ok(format!("lib/{}", comp_choices[comp_idx]))
    }
}

fn choose_tokens_dir(arg: Option<String>, auto_yes: bool) -> Result<String> {
    if let Some(t) = arg {
        validate_dir_arg("tokens_dir", &t)?;
        return Ok(to_lib_path(&t));
    }
    if auto_yes {
        let dir = "lib/tokens".to_string();
        logger::stdout(&format!("[auto] Using tokens dir: {dir}"));
        return Ok(dir);
    }
    logger::stdout("");
    let tokens_input = prompt::ask("Enter design tokens folder name (under lib/)", "tokens")?;
    validate_dir_arg("tokens_dir", &tokens_input)?;
    Ok(to_lib_path(&tokens_input))
}

fn choose_shared_dir(components_dir: &str, auto_yes: bool) -> Result<String> {
    let shared_dir_default = format!("{components_dir}/shared");
    if auto_yes {
        logger::stdout(&format!("[auto] Using shared dir: {shared_dir_default}"));
        return Ok(shared_dir_default);
    }
    logger::stdout(&format!(
        "  (This folder will be created relative to '{components_dir}', e.g. '{shared_dir_default}')"
    ));
    let raw_shared_dir = prompt::ask(
        "Enter shared components folder name (leave blank for default)",
        "shared",
    )?;
    validate_dir_arg("shared_dir", &raw_shared_dir)?;
    Ok(resolve_shared_dir(
        &raw_shared_dir,
        components_dir,
        &shared_dir_default,
    ))
}

fn validate_config_dirs(config: &JustUIConfig) -> Result<()> {
    let root = Path::new(".");
    for (label, path) in [
        ("components_dir", &config.components_dir),
        ("tokens_dir", &config.tokens_dir),
        ("shared_dir", &config.shared_dir),
    ] {
        validate_dir_arg(label, path)?;
        let relative = ProjectRelPath::new(path)?;
        safe_join(root, &relative)?;
    }
    Ok(())
}

fn scaffold_project(
    config: &JustUIConfig,
    config_path: &Path,
    pubspec: &Path,
    tint: TintChoice,
    no_font: bool,
    dark: bool,
) -> Result<()> {
    let root = Path::new(".");
    let cwd = std::env::current_dir().context("determining current working directory")?;
    let (pkg_name, warning) = resolve_package_name(pubspec);
    if let Some(msg) = warning {
        logger::warning(&msg);
    }

    let starter = super::ai::starter(config, &pkg_name)?;
    let tokens_rel = ProjectRelPath::new(&config.tokens_dir)?;
    let core_rel = ProjectRelPath::new(DEFAULT_CORE_DIR)?;
    // Pass absolute paths so embedded_templates does not re-parse Windows `\` separators.
    let tokens_path = cwd.join(tokens_rel.as_path());
    let core_path = cwd.join(core_rel.as_path());
    embedded_templates::extract_tokens(&tokens_path, &pkg_name, config.dart_target)?;
    embedded_templates::extract_core(
        &core_path,
        &pkg_name,
        &config.tokens_dir,
        config.dart_target,
    )?;
    logger::success("Design tokens & Core engine scaffolded locally.");

    let theme_rel = core_rel
        .join_segment("theme")?
        .join_segment("just_theme.dart")?;
    let theme_path = safe_join(&cwd, &theme_rel)?;
    let theme_content = theme_template(&config.preset, tint, dark);
    embedded_templates::write_scaffold(&theme_path, &theme_content)?;

    if !no_font {
        embedded_templates::extract_fonts(&cwd)?;
        let abs_pubspec = cwd.join("pubspec.yaml");
        for family in pubspec_editor::register_justui_fonts(&abs_pubspec)? {
            logger::info(&format!(
                "Font family {family} already registered; leaving it unchanged."
            ));
        }
    }

    let mut config_temp = tempfile::NamedTempFile::new_in(root)?;
    config_temp.write_all(config.to_yaml_string().as_bytes())?;
    config_temp.flush()?;
    config_temp.persist_noclobber(config_path)?;
    logger::success("JustUI configuration initialized.");
    logger::success(&format!(
        "Bootstrap theme created at {}",
        theme_rel.as_path().display()
    ));
    super::ai::bootstrap(starter).map_err(|error| {
        anyhow::anyhow!(
            "project initialized but AI guidance failed: {error}. Run justui ai init to retry"
        )
    })?;
    Ok(())
}

/// Initializes `justui.config.yaml`, tokens, core engine, and bootstrap theme in a Flutter project.
///
/// # Errors
/// Returns an error if `pubspec.yaml` is missing, `justui.config.yaml` is a symlink or unreadable,
/// directory/tint arguments are invalid or escape the project root, or scaffolding fails.
pub fn run(args: InitArgs) -> Result<()> {
    let pubspec = safe_join(Path::new("."), &ProjectRelPath::new("pubspec.yaml")?)?;
    if !pubspec.exists() {
        anyhow::bail!(
            "No pubspec.yaml found in the current directory.\n\
             Please run \"justui init\" from the root of your Flutter project."
        );
    }

    let config_path = Path::new(JustUIConfig::CONFIG_FILE_NAME);
    if matches!(check_config_state(config_path)?, ConfigState::Exists) {
        logger::warning(&format!(
            "{} already exists in this project.",
            JustUIConfig::CONFIG_FILE_NAME
        ));
        return Ok(());
    }

    logger::stdout("=== JustUI Initialization Wizard ===");
    let preset = choose_preset(args.preset, args.auto_yes)?;
    let color_space = choose_color_space(args.color_space, args.auto_yes)?;
    let components_dir = choose_components_dir(args.components_dir, args.auto_yes)?;
    let tokens_dir = choose_tokens_dir(args.tokens_dir, args.auto_yes)?;
    let shared_dir = choose_shared_dir(&components_dir, args.auto_yes)?;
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

    let dart_target: DartTarget = args.dart_target.unwrap_or_else(|| {
        let target = crate::utils::env_resolver::resolve_dart_target(Path::new("."));
        logger::info(&format!("Auto-detected dart_target: {target:?}"));
        target
    });

    let config = JustUIConfig {
        version: JustUIConfig::CURRENT_VERSION,
        components_dir,
        tokens_dir,
        shared_dir,
        registry_url: JustUIConfig::DEFAULT_REGISTRY_URL.to_string(),
        preset,
        color_space,
        dart_target,
    };
    validate_config_dirs(&config)?;
    scaffold_project(
        &config,
        config_path,
        &pubspec,
        tint,
        args.no_font,
        args.dark,
    )
}

fn prompt_tint() -> Result<TintChoice> {
    loop {
        let input = prompt::ask(
            "Choose a neutral tint: warm (default), graphite, or a hue 0-359",
            "warm",
        )?;
        let input = input.trim();
        if input.is_empty() || input.eq_ignore_ascii_case("warm") {
            return Ok(TintChoice::Warm);
        }
        if input.eq_ignore_ascii_case("graphite") {
            return Ok(TintChoice::Graphite);
        }
        if let Ok(h) = input.parse::<u16>()
            && h <= 359
        {
            return Ok(TintChoice::Hue(h));
        }
        logger::error("Invalid tint. Choose warm, graphite, or a hue from 0 to 359.");
    }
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
    if let Some(s) = seed {
        let trimmed = s.trim();
        if !HEX_SEED.is_match(trimmed) {
            anyhow::bail!(
                "Invalid HEX color format: \"{trimmed}\". Expected format e.g. #3b82f6 or 3b82f6."
            );
        }
        let hue = crate::utils::oklch::seed_tint_hue(trimmed)?;
        return Ok(if let Some(h) = hue {
            logger::warning(&format!(
                "--seed is deprecated; using tint hue {h}. Use --tint-hue {h} next time."
            ));
            TintChoice::Hue(h)
        } else {
            logger::warning("--seed is deprecated; using warm tint. Use --tint warm next time.");
            TintChoice::Warm
        });
    }
    if let Some(t) = tint {
        return Ok(match t {
            TintArg::Warm => TintChoice::Warm,
            TintArg::Graphite => TintChoice::Graphite,
        });
    }
    if let Some(h) = tint_hue {
        if h > 359 {
            anyhow::bail!("Tint hue must be 0-359.");
        }
        return Ok(TintChoice::Hue(h));
    }
    if auto_yes {
        logger::stdout("[auto] Using tint: warm");
        return Ok(TintChoice::Warm);
    }
    prompt_tint()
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
