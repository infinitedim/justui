//! Render plain Markdown references and small, self-contained editor guides.

use super::catalog::Project;
use super::dart;
use crate::utils::embedded_templates::{AiAssets, CoreAssets, TokensAssets};
use anyhow::{Context, Result};
use std::fmt::Write;

fn template(name: &str) -> Result<String> {
    let asset = AiAssets::get(name).context("missing bundled AI guidance")?;
    Ok(String::from_utf8(asset.data.into_owned())?)
}

fn guide(project: &Project<'_>) -> Result<String> {
    let config = project.config;
    Ok(template("guide.md")?
        .replace("{package}", project.package)
        .replace("{widgets}", &config.components_dir)
        .replace("{tokens}", &config.tokens_dir)
        .replace("{shared}", &config.shared_dir))
}

fn import(project: &Project<'_>, component: &str, file: &str) -> String {
    project.import(&format!(
        "{}/{component}/{file}",
        project.config.components_dir
    ))
}

pub(super) fn rules(project: &Project<'_>, editor: &str) -> Result<String> {
    let header = template(&format!("{}.md", editor.to_ascii_lowercase()))?;
    let rules = guide(project)?;
    Ok(format!("{header}\n{rules}"))
}

fn supports_button_example(project: &Project<'_>) -> bool {
    let Some(component) = project.components.iter().find(|c| c.name == "button") else {
        return false;
    };
    if !component.installed {
        return true;
    }
    let Some(api) = component.sources.get("just_button.dart") else {
        return false;
    };
    let Some(variants) = component.sources.get("just_button_variants.dart") else {
        return false;
    };
    let Some(ctor) = api.lines().find(|line| line.starts_with("JustButton(")) else {
        return false;
    };
    let params = ctor
        .trim_start_matches("JustButton({")
        .trim_end_matches("})")
        .split(", ")
        .map(|arg| arg.split_once(" = ").map_or(arg, |(head, _)| head))
        .collect::<Vec<_>>();
    let required = [
        "required String label",
        "required VoidCallback? onPressed",
        "JustButtonVariant variant",
        "JustButtonSize size",
    ];
    required.iter().all(|param| params.contains(param))
        && params
            .iter()
            .filter(|param| param.starts_with("required "))
            .count()
            == 2
        && has_variant(variants, "JustButtonVariant", "primary")
        && has_variant(variants, "JustButtonSize", "md")
}

fn has_variant(declarations: &str, name: &str, value: &str) -> bool {
    let prefix = format!("enum {name} {{ ");
    declarations
        .lines()
        .filter_map(|line| line.strip_prefix(&prefix))
        .any(|list| {
            list.trim_end_matches(" }")
                .split(", ")
                .any(|entry| entry == value)
        })
}

pub(super) fn compact(project: &Project<'_>) -> Result<String> {
    let mut out = format!(
        "# JustUI for {}\n\n> Flutter widgets copied into this project by the JustUI CLI.\n\n{}",
        project.package,
        guide(project)?
    );
    let installed = project
        .components
        .iter()
        .filter(|c| c.installed)
        .map(|c| c.name.as_str())
        .collect::<Vec<_>>();
    let available = project
        .components
        .iter()
        .filter(|c| !c.installed)
        .map(|c| c.name.as_str())
        .collect::<Vec<_>>();
    let local = if installed.is_empty() {
        "none".to_owned()
    } else {
        installed.join(", ")
    };
    let _ = writeln!(
        out,
        "\nActive preset: {}. Dart target: {:?}.\nInstalled: {local}.",
        project.config.preset, project.config.dart_target
    );
    if !available.is_empty() {
        let _ = writeln!(
            out,
            "Bundled catalog (add before use): {}.",
            available.join(", ")
        );
    }
    let button = import(project, "button", "just_button.dart");
    if supports_button_example(project) {
        out.push('\n');
        out.push_str(
            &template("button.md")?
                .replace("{package}", project.package)
                .replace("{button}", &button),
        );
    }
    Ok(out)
}

pub(super) fn full(project: &Project<'_>) -> Result<String> {
    let mut out = format!(
        "# JustUI API for {}\n\n{}",
        project.package,
        guide(project)?
    );
    let _ = writeln!(
        out,
        "\nPreset: {}. Dart target: {:?}.\n\nInstalled entries reflect local declarations. Catalog entries describe this CLI release. Run justui add before importing a catalog widget. String literals are redacted.\n",
        project.config.preset, project.config.dart_target
    );
    theme(&mut out)?;
    for component in &project.components {
        let status = if component.installed {
            "installed"
        } else {
            "catalog"
        };
        let _ = writeln!(out, "\n## {} ({status})", component.name);
        for (file, declarations) in &component.sources {
            if declarations.is_empty() {
                if component.installed {
                    let _ = writeln!(
                        out,
                        "Check local source for {file}. No public constructor or enum recognized."
                    );
                }
                continue;
            }
            if component.installed {
                let uri = import(project, &component.name, file);
                let _ = writeln!(out, "\nImport: {uri}");
            } else {
                let _ = writeln!(out, "\n{file}");
            }
            let _ = writeln!(out, "~~~dart\n{declarations}~~~");
        }
    }
    Ok(out)
}

fn theme(out: &mut String) -> Result<()> {
    let colors =
        TokensAssets::get("src/colors/color_schemes.dart").context("missing color scheme")?;
    let presets =
        CoreAssets::get("src/theme/preset_tokens.dart").context("missing preset tokens")?;
    let theme = CoreAssets::get("src/theme/theme_data.dart").context("missing theme data")?;
    out.push_str("\n## JustColorScheme\n\n");
    let source = std::str::from_utf8(&colors.data)?;
    for line in source.lines().take_while(|line| !line.starts_with('}')) {
        if let Some(role) = line.trim().strip_prefix("Color get ") {
            let _ = writeln!(out, "- {}", role.trim_end_matches(';'));
        }
    }
    out.push_str("\n## JustPresetTokens\n\nDefault uses rounded corners and soft shadows. Neobrutalism uses sharp corners, solid offset shadows and a translated press state. Use the active preset from context.justPresetTokens.\n\n~~~dart\n");
    let source = std::str::from_utf8(&presets.data)?;
    out.push_str(&dart::declarations(source));
    out.push_str(&dart::members(source, "JustPresetTokens"));
    out.push_str("~~~\n");
    for preset in ["default", "neobrutalism"] {
        let path = format!("src/theme/preset_{preset}.dart");
        let asset = CoreAssets::get(&path).context("missing preset implementation")?;
        let source = std::str::from_utf8(&asset.data)?;
        let _ = writeln!(out, "\n### {preset} overrides\n");
        for line in source.lines().map(str::trim) {
            if let Some((getter, value)) = line.split_once(" => ")
                && getter.contains(" get ")
                && value.ends_with(';')
            {
                let _ = writeln!(out, "- {getter} = {}", value.trim_end_matches(';'));
            }
        }
    }
    out.push_str("\n## JustThemeData\n\nUse inkAndPaper for new themes. The legacy fromSeed entry point forwards the seed hue to the theme engine. Pass an opaque seed and set isDark for dark mode. Set typography, spacing and radius to override the corresponding schemes. The preset determines motion when animations is standard. colorSpace is retained for compatibility. Inspect lib/core/theme/just_theme.dart for the application's bootstrap.\n\n~~~dart\n");
    let source = std::str::from_utf8(&theme.data)?;
    out.push_str(&dart::members(source, "JustThemeData"));
    out.push_str("~~~\n");
    Ok(())
}
