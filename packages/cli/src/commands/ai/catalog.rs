//! Match local installations against the release bundled in the CLI. Never use
//! the application's registry URL or interpret project source as a template.

use super::{dart, files};
use crate::config::JustUIConfig;
use crate::registry::{RegistryIndex, validate_component_name, validate_preset_name};
use crate::utils::embedded_templates::CoreAssets;
use anyhow::{Context, Result, ensure};
use std::collections::{BTreeMap, BTreeSet};

pub(super) struct Component {
    pub name: String,
    pub sources: BTreeMap<String, String>,
    pub installed: bool,
}

pub(super) struct Project<'a> {
    pub config: &'a JustUIConfig,
    pub package: &'a str,
    pub components: Vec<Component>,
}

impl<'a> Project<'a> {
    pub fn load(config: &'a JustUIConfig, package: &'a str, full: bool) -> Result<Self> {
        validate_project(config, package)?;
        let index: RegistryIndex =
            serde_json::from_slice(include_bytes!("../../../../../registry/index.json"))?;
        let mut catalog = BTreeMap::new();
        let local = installed_dirs(config)?;
        let assets = catalog_assets(CoreAssets::iter());
        for component in index.components {
            if !component.internal && !component.name.starts_with('_') {
                let names = component
                    .files_for_preset(&config.preset)
                    .into_iter()
                    .map(|file| file.name)
                    .collect::<Vec<_>>();
                catalog.insert(component.name, names);
            }
        }
        ensure!(
            local.len() <= 256,
            "too many installed components for AI guidance"
        );
        let mut components = Vec::new();
        let mut remaining = 16 * 1024 * 1024_usize;
        for name in catalog.keys().chain(local.iter()).collect::<BTreeSet<_>>() {
            let installed = local.contains(name);
            let sources = if !full && name != "button" {
                BTreeMap::new()
            } else if installed {
                installed_files(&format!("{}/{name}", config.components_dir), &mut remaining)?
            } else {
                bundled_files(&catalog[name], &assets)?
            };
            components.push(Component {
                name: name.clone(),
                installed,
                sources,
            });
        }
        Ok(Self {
            config,
            package,
            components,
        })
    }

    pub fn import(&self, path: &str) -> String {
        if let Some(tail) = path.strip_prefix("lib/") {
            format!("package:{}/{tail}", self.package)
        } else {
            path.to_owned()
        }
    }
}

fn validate_project(config: &JustUIConfig, package: &str) -> Result<()> {
    ensure!(
        package.len() <= 128
            && package.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
            && package
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'_'),
        "invalid Dart package name"
    );
    validate_preset_name(&config.preset)?;
    for dir in [
        &config.components_dir,
        &config.shared_dir,
        &config.tokens_dir,
    ] {
        ensure!(
            dir.len() <= 240 && dir.split('/').all(valid_segment),
            "invalid project directory"
        );
        files::path(dir)?;
    }
    Ok(())
}

fn valid_segment(value: &str) -> bool {
    !value.is_empty()
        && value
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-'))
}

fn installed_dirs(config: &JustUIConfig) -> Result<BTreeSet<String>> {
    let root = files::path(&config.components_dir)?;
    let mut names = BTreeSet::new();
    if !root.try_exists()? {
        return Ok(names);
    }
    for child in std::fs::read_dir(root)? {
        let entry = child?;
        let name = entry.file_name().into_string().unwrap_or_default();
        if name.starts_with('_') || validate_component_name(&name).is_err() {
            continue;
        }
        let relative = format!("{}/{name}", config.components_dir);
        if relative == config.shared_dir || !files::path(&relative)?.is_dir() {
            continue;
        }
        ensure!(name.len() <= 100, "component directory name too long");
        let main = format!("{relative}/just_{}.dart", name.replace('-', "_"));
        let custom = format!("{relative}/{name}.dart");
        if files::path(&main)?.try_exists()? || files::path(&custom)?.try_exists()? {
            names.insert(name);
        }
    }
    Ok(names)
}

fn installed_files(dir: &str, remaining: &mut usize) -> Result<BTreeMap<String, String>> {
    let mut sources = BTreeMap::new();
    for child in std::fs::read_dir(files::path(dir)?)? {
        let name = child?.file_name().into_string().unwrap_or_default();
        if name.starts_with('_') || !name.strip_suffix(".dart").is_some_and(valid_segment) {
            continue;
        }
        let path = files::path(&format!("{dir}/{name}"))?;
        let code = files::read(&path)?.context("component disappeared during refresh")?;
        *remaining = remaining
            .checked_sub(code.len())
            .context("component sources exceed 16 MiB")?;
        ensure!(sources.len() < 128, "too many Dart files in a component");
        sources.insert(name, dart::declarations(&code));
    }
    Ok(sources)
}

fn catalog_assets<'a>(
    paths: impl IntoIterator<Item = std::borrow::Cow<'a, str>>,
) -> BTreeMap<String, String> {
    paths
        .into_iter()
        .filter_map(|path| {
            let normalized = path.replace('\\', "/");
            if !normalized.starts_with("src/components/") {
                return None;
            }
            let file_name = normalized.rsplit('/').next()?.to_owned();
            if file_name.is_empty() {
                return None;
            }
            Some((file_name, normalized))
        })
        .collect()
}

fn bundled_files(
    names: &[String],
    assets: &BTreeMap<String, String>,
) -> Result<BTreeMap<String, String>> {
    let mut sources = BTreeMap::new();
    for name in names.iter().filter(|file| file.starts_with("just_")) {
        let path = assets
            .get(name)
            .with_context(|| format!("missing bundled component: {name}"))?;
        let asset = CoreAssets::get(path).context("missing core asset")?;
        sources.insert(
            name.clone(),
            dart::declarations(std::str::from_utf8(&asset.data)?),
        );
    }
    Ok(sources)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::borrow::Cow;

    #[test]
    fn normalizes_windows_separators_in_catalog_assets() {
        let assets = catalog_assets([
            Cow::Borrowed(r"src\components\button\just_button.dart"),
            Cow::Borrowed("src/components/card/just_card.dart"),
            Cow::Borrowed(r"src\theme\theme_data.dart"),
        ]);

        assert_eq!(
            assets.get("just_button.dart").map(String::as_str),
            Some("src/components/button/just_button.dart")
        );
        assert_eq!(
            assets.get("just_card.dart").map(String::as_str),
            Some("src/components/card/just_card.dart")
        );
        assert_eq!(assets.len(), 2);
    }
}
