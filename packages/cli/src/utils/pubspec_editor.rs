#![expect(
    clippy::manual_let_else,
    clippy::missing_errors_doc,
    reason = "legacy: fix when touched"
)]

use anyhow::{Context, Result};
use std::path::Path;
use std::sync::LazyLock;

static PUB_DEP_NAME_REGEX: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"^[a-z_][a-z0-9_]*$").expect("invariant: pub dependency name regex is valid")
});

/// Validates package name against pub naming rules (`^[a-z_][a-z0-9_]*$`).
///
/// # Errors
/// Returns error if dependency name format is invalid.
pub fn validate_pub_dependency_name(name: &str) -> Result<()> {
    if !PUB_DEP_NAME_REGEX.is_match(name) {
        anyhow::bail!("invalid pub dependency name '{name}': must match ^[a-z_][a-z0-9_]*$");
    }
    Ok(())
}

/// Validates that a version constraint is safe semver without YAML injection.
///
/// # Errors
/// Returns error if constraint is empty, contains quotes, newlines, or invalid semver syntax.
pub fn validate_semver_constraint(constraint: &str) -> Result<()> {
    let trimmed = constraint.trim();
    if trimmed.is_empty() {
        anyhow::bail!("pub dependency semver constraint cannot be empty");
    }
    if trimmed.contains('\n') || trimmed.contains('\r') {
        anyhow::bail!("pub dependency constraint contains newlines");
    }
    if trimmed.contains('"') || trimmed.contains('\'') {
        anyhow::bail!("pub dependency constraint contains quotes");
    }
    if trimmed.contains(':') || trimmed.contains('{') || trimmed.contains('}') {
        anyhow::bail!("pub dependency constraint contains invalid YAML characters");
    }

    if trimmed == "any" {
        return Ok(());
    }

    for ch in trimmed.chars() {
        if !ch.is_ascii_alphanumeric()
            && ch != '.'
            && ch != '-'
            && ch != '+'
            && ch != '^'
            && ch != '>'
            && ch != '<'
            && ch != '='
            && ch != ','
            && ch != ' '
        {
            anyhow::bail!("pub dependency constraint contains invalid character: '{ch}'");
        }
    }

    let normalized = trimmed.split_whitespace().collect::<Vec<_>>().join(",");
    semver::VersionReq::parse(&normalized)
        .map_err(|e| anyhow::anyhow!("invalid semver constraint '{trimmed}': {e}"))?;

    Ok(())
}

/// Validates both dependency name and semver constraint before modifying pubspec.yaml.
///
/// # Errors
/// Returns error if name or constraint is invalid.
pub fn validate_pub_dependency(name: &str, constraint: &str) -> Result<()> {
    validate_pub_dependency_name(name)?;
    validate_semver_constraint(constraint)?;
    Ok(())
}

pub fn add_dependency(
    pubspec_path: &Path,
    dependency_name: &str,
    version_constraint: &str,
) -> Result<()> {
    validate_pub_dependency(dependency_name, version_constraint)?;
    let content = std::fs::read_to_string(pubspec_path).with_context(|| {
        format!(
            "Target project pubspec.yaml not found at: {}",
            pubspec_path.display()
        )
    })?;

    if let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content)
        && let Some(deps) = doc.get("dependencies")
        && deps.get(dependency_name).is_some()
    {
        return Ok(());
    }

    let mut backup_name = pubspec_path.as_os_str().to_os_string();
    backup_name.push(".bak");
    let backup_path = std::path::PathBuf::from(backup_name);
    crate::utils::path_guard::atomic_write(&backup_path, &content)
        .with_context(|| format!("Failed to write backup to {}", backup_path.display()))?;

    let lines: Vec<&str> = content.split('\n').collect();
    let mut dependencies_line_index: Option<usize> = None;

    for (i, line) in lines.iter().enumerate() {
        if line.trim() == "dependencies:" {
            let spaces = line.find("dependencies:").unwrap_or(1);
            if spaces == 0 {
                dependencies_line_index = Some(i);
                break;
            }
        }
    }

    let dep_idx = dependencies_line_index
        .ok_or_else(|| anyhow::anyhow!("Root \"dependencies:\" key not found in pubspec.yaml."))?;

    let dependency_line = format!("  {dependency_name}: \"{version_constraint}\"");
    let mut new_lines: Vec<String> = lines.iter().map(std::string::ToString::to_string).collect();
    new_lines.insert(dep_idx + 1, dependency_line);

    crate::utils::path_guard::atomic_write(pubspec_path, new_lines.join("\n"))
        .context("Failed to write modified pubspec.yaml")?;

    Ok(())
}

pub fn get_package_name(pubspec_path: &Path) -> Result<String> {
    let content = std::fs::read_to_string(pubspec_path).with_context(|| {
        format!(
            "Target project pubspec.yaml not found at: {}",
            pubspec_path.display()
        )
    })?;

    if let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content)
        && let Some(name) = doc.get("name").and_then(|v| v.as_str())
    {
        return Ok(name.to_string());
    }

    anyhow::bail!("Could not parse 'name:' from pubspec.yaml")
}

/// Register bundled `JustUI` fonts while preserving existing pubspec keys.
pub(crate) fn register_justui_fonts(pubspec_path: &Path) -> Result<Vec<&'static str>> {
    use crate::utils::embedded_templates::FONT_FAMILIES;
    use crate::utils::path_guard::{ProjectRelPath, atomic_write, safe_join};
    let root = std::env::current_dir()?;
    let relative = ProjectRelPath::from_project_root(&root, pubspec_path)?;
    let path = safe_join(&root, &relative)?;
    let original = std::fs::read_to_string(&path)?;
    let mut expected: serde_json::Value =
        serde_saphyr::from_str(&original).context("invalid pubspec.yaml")?;
    let mut already = Vec::new();
    let mut additions = Vec::new();
    for (family, assets) in FONT_FAMILIES {
        if font_family_in_doc(&expected, family) {
            already.push(family);
        } else {
            additions.push((family, assets));
        }
    }
    if additions.is_empty() {
        return Ok(already);
    }

    let block_edit = insert_font_families(&original, &additions);
    add_expected_fonts(&mut expected, additions)?;
    let updated = match block_edit {
        Ok(updated) => updated,
        Err(block_error) => rewrite_font_flow_value(&original, &expected)?.ok_or(block_error)?,
    };
    let actual: serde_json::Value =
        serde_saphyr::from_str(&updated).context("invalid font registration YAML")?;
    anyhow::ensure!(
        actual == expected,
        "font registration would change existing pubspec keys"
    );

    let mut backup_name = relative.as_path().as_os_str().to_os_string();
    backup_name.push(".bak");
    let backup = ProjectRelPath::new(backup_name)?;
    atomic_write(&safe_join(&root, &backup)?, original.as_bytes())?;
    atomic_write(&path, updated.as_bytes())?;
    crate::utils::logger::info(&format!("Registered bundled fonts. Backup: {backup}"));
    Ok(already)
}

#[derive(serde::Deserialize)]
struct PubspecFontSpans {
    flutter: Option<serde_saphyr::Spanned<FlutterFontSpans>>,
}

#[derive(serde::Deserialize)]
struct FlutterFontSpans {
    fonts: Option<serde_saphyr::Spanned<serde_json::Value>>,
}

fn rewrite_font_flow_value(original: &str, expected: &serde_json::Value) -> Result<Option<String>> {
    let pubspec: PubspecFontSpans =
        serde_saphyr::from_str(original).context("locating flutter font settings")?;
    let Some(flutter) = pubspec.flutter else {
        return Ok(None);
    };
    let candidates = [
        (flutter.referenced.span(), "{", &expected["flutter"]),
        (
            flutter
                .value
                .fonts
                .as_ref()
                .map_or_else(serde_saphyr::Span::default, |fonts| fonts.referenced.span()),
            "[",
            &expected["flutter"]["fonts"],
        ),
    ];
    for (span, opening, replacement) in candidates {
        let Some(start) = span
            .byte_offset()
            .and_then(|offset| usize::try_from(offset).ok())
        else {
            continue;
        };
        if !original
            .get(start..)
            .is_some_and(|tail| tail.starts_with(opening))
        {
            continue;
        }
        let Some(end) = flow_value_end(original, start) else {
            continue;
        };
        let mut updated = original.to_owned();
        updated.replace_range(start..end, &serde_json::to_string(replacement)?);
        return Ok(Some(updated));
    }
    Ok(None)
}

fn flow_value_end(original: &str, start: usize) -> Option<usize> {
    use serde_saphyr::granit_parser::{Event, Parser};

    let mut depth = 0usize;
    for event in Parser::new_from_str(original) {
        let (kind, span) = event.ok()?;
        let range = span.byte_range()?;
        match kind {
            Event::MappingStart(..) | Event::SequenceStart(..)
                if depth > 0 || range.start == start =>
            {
                depth += 1;
            }
            Event::MappingEnd | Event::SequenceEnd if depth > 0 => {
                depth -= 1;
                if depth == 0 {
                    return Some(range.end);
                }
            }
            _ => {}
        }
    }
    None
}

fn add_expected_fonts(
    expected: &mut serde_json::Value,
    additions: Vec<(&str, &[crate::utils::embedded_templates::FontAsset])>,
) -> Result<()> {
    let mut all_fonts = match expected.pointer("/flutter/fonts") {
        None | Some(serde_json::Value::Null) => Vec::new(),
        Some(serde_json::Value::Array(fonts)) => fonts.clone(),
        Some(_) => anyhow::bail!("expected a list under flutter.fonts in pubspec.yaml"),
    };
    for (family, assets) in additions {
        let fonts: Vec<_> = assets
            .iter()
            .map(|asset| {
                serde_json::json!({
                    "asset": format!("assets/fonts/{}", asset.filename),
                    "weight": asset.weight
                })
            })
            .collect();
        all_fonts.push(serde_json::json!({ "family": family, "fonts": fonts }));
    }
    let root_doc = expected
        .as_object_mut()
        .context("expected a mapping in pubspec.yaml")?;
    let flutter = root_doc.entry("flutter").or_insert(serde_json::Value::Null);
    if flutter.is_null() {
        *flutter = serde_json::json!({});
    }
    flutter
        .as_object_mut()
        .context("expected a mapping under flutter in pubspec.yaml")?
        .insert("fonts".into(), serde_json::Value::Array(all_fonts));
    Ok(())
}

fn insert_font_families(
    original: &str,
    families: &[(&str, &[crate::utils::embedded_templates::FontAsset])],
) -> Result<String> {
    use std::fmt::Write as _;
    let newline = if original.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    };
    let mut lines: Vec<String> = original.split_inclusive('\n').map(str::to_string).collect();
    let (index, indent) = font_insertion_point(&mut lines, newline)?;
    let nested = indent + 2;
    let entry = nested + 2;
    let weight = entry + 2;
    let mut addition = String::new();
    for (family, assets) in families {
        write!(
            addition,
            "{:indent$}- family: {family}{newline}{:nested$}fonts:{newline}",
            "", ""
        )?;
        for asset in *assets {
            write!(
                addition,
                "{:entry$}- asset: assets/fonts/{}{newline}{:weight$}weight: {}{newline}",
                "", asset.filename, "", asset.weight
            )?;
        }
    }
    insert_yaml_line(&mut lines, index, addition, newline);
    Ok(lines.concat())
}

fn font_insertion_point(lines: &mut Vec<String>, newline: &str) -> Result<(usize, usize)> {
    let root_key = lines
        .iter()
        .position(|line| yaml_key_suffix(line, "flutter").is_some() && yaml_indent(line) == 0);
    let Some(flutter) = root_key else {
        let end = lines
            .iter()
            .position(|line| line.trim() == "...")
            .unwrap_or(lines.len());
        insert_yaml_line(
            lines,
            end,
            format!("flutter:{newline}  fonts:{newline}"),
            newline,
        );
        return Ok((end + 1, 4));
    };
    open_yaml_block(&mut lines[flutter], "flutter", "{}", newline)?;
    let end = (flutter + 1..lines.len())
        .find(|&index| yaml_has_value(&lines[index]) && yaml_indent(&lines[index]) == 0)
        .unwrap_or(lines.len());
    let children = (flutter + 1..end).filter(|&index| yaml_has_value(&lines[index]));
    let indent = children
        .clone()
        .map(|index| yaml_indent(&lines[index]))
        .min()
        .unwrap_or(2);
    let fonts = children
        .filter(|&index| yaml_indent(&lines[index]) == indent)
        .find(|&index| yaml_key_suffix(&lines[index], "fonts").is_some());
    let Some(fonts) = fonts else {
        insert_yaml_line(
            lines,
            end,
            format!("{:indent$}fonts:{newline}", ""),
            newline,
        );
        return Ok((end + 1, indent + 2));
    };
    open_yaml_block(&mut lines[fonts], "fonts", "[]", newline)?;
    let entries: Vec<_> = (fonts + 1..end)
        .filter(|&index| yaml_has_value(&lines[index]))
        .take_while(|&index| {
            yaml_indent(&lines[index]) > indent
                || (yaml_indent(&lines[index]) == indent
                    && lines[index].trim_start().starts_with("- "))
        })
        .collect();
    let item_indent = entries
        .first()
        .map_or(indent + 2, |&index| yaml_indent(&lines[index]));
    Ok((
        entries.last().map_or(fonts + 1, |index| index + 1),
        item_indent,
    ))
}

fn insert_yaml_line(lines: &mut Vec<String>, index: usize, line: String, newline: &str) {
    if index > 0 && !lines[index - 1].ends_with('\n') {
        lines[index - 1].push_str(newline);
    }
    lines.insert(index, line);
}

fn open_yaml_block(line: &mut String, key: &str, empty: &str, newline: &str) -> Result<()> {
    let suffix = yaml_key_suffix(line, key)
        .context("missing pubspec key")?
        .trim();
    let Some(rest) = suffix.strip_prefix(empty) else {
        anyhow::ensure!(
            suffix.is_empty() || suffix.starts_with('#'),
            "use block syntax for {key} in pubspec.yaml before bundling fonts"
        );
        return Ok(());
    };
    let comment = rest.trim().to_owned();
    anyhow::ensure!(
        comment.is_empty() || comment.starts_with('#'),
        "invalid inline {key} in pubspec.yaml"
    );
    let key_end = line.find(':').context("invalid pubspec key")? + 1;
    line.truncate(key_end);
    if !comment.is_empty() {
        line.push(' ');
        line.push_str(&comment);
    }
    line.push_str(newline);
    Ok(())
}

fn yaml_key_suffix<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    let (name, suffix) = line.trim_start().split_once(':')?;
    (name == key
        || name
            .strip_prefix('\'')
            .and_then(|name| name.strip_suffix('\''))
            == Some(key)
        || name
            .strip_prefix('"')
            .and_then(|name| name.strip_suffix('"'))
            == Some(key))
    .then_some(suffix)
}

fn yaml_indent(line: &str) -> usize {
    line.len() - line.trim_start().len()
}

fn yaml_has_value(line: &str) -> bool {
    let line = line.trim();
    !line.is_empty() && !line.starts_with('#')
}

fn font_family_in_doc(doc: &serde_json::Value, family: &str) -> bool {
    doc.pointer("/flutter/fonts")
        .and_then(serde_json::Value::as_array)
        .is_some_and(|items| {
            items
                .iter()
                .any(|item| item.get("family").and_then(serde_json::Value::as_str) == Some(family))
        })
}

pub(crate) fn has_font_family(pubspec_path: &Path, family: &str) -> bool {
    let Ok(content) = std::fs::read_to_string(pubspec_path) else {
        return false;
    };
    let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content) else {
        return false;
    };
    font_family_in_doc(&doc, family)
}

static OP_SPACE_REGEX: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"([<>]=?|=|\^|~)\s+").expect("invariant: operator space regex is valid")
});

fn parse_version_req(constraint_str: &str) -> Option<semver::VersionReq> {
    let cleaned = constraint_str
        .trim()
        .trim_matches('\'')
        .trim_matches('"')
        .replace(',', " ");
    let collapsed = OP_SPACE_REGEX.replace_all(&cleaned, "$1");
    let normalized = collapsed.split_whitespace().collect::<Vec<_>>().join(",");
    semver::VersionReq::parse(&normalized).ok()
}

pub fn parse_min_version(constraint_str: &str) -> Option<semver::Version> {
    let req = parse_version_req(constraint_str)?;
    let mut min_version: Option<semver::Version> = None;

    for comp in &req.comparators {
        let v = semver::Version {
            major: comp.major,
            minor: comp.minor.unwrap_or(0),
            patch: comp.patch.unwrap_or(0),
            pre: comp.pre.clone(),
            build: semver::BuildMetadata::EMPTY,
        };

        match comp.op {
            semver::Op::GreaterEq | semver::Op::Greater | semver::Op::Caret | semver::Op::Exact => {
                if let Some(ref current_min) = min_version {
                    if v > *current_min {
                        min_version = Some(v);
                    }
                } else {
                    min_version = Some(v);
                }
            }
            _ => {}
        }
    }

    min_version
}

pub fn supports_primary_constructors(pubspec_path: &Path) -> Result<bool> {
    let content = match std::fs::read_to_string(pubspec_path) {
        Ok(c) => c,
        Err(_) => return Ok(false),
    };

    let doc: serde_json::Value = match serde_saphyr::from_str(&content) {
        Ok(d) => d,
        Err(_) => return Ok(false),
    };

    let env = match doc.get("environment") {
        Some(e) if e.is_object() => e,
        _ => return Ok(false),
    };

    let mut dart_supported = false;
    let mut checked = false;

    if let Some(sdk_str) = env.get("sdk").and_then(|v| v.as_str()) {
        checked = true;
        if let Some(min_sdk) = parse_min_version(sdk_str)
            && (min_sdk.major, min_sdk.minor) >= (3, 13)
        {
            dart_supported = true;
        }
    }

    if let Some(flutter_str) = env.get("flutter").and_then(|v| v.as_str())
        && let Some(min_flutter) = parse_min_version(flutter_str)
    {
        if (min_flutter.major, min_flutter.minor) < (3, 47) {
            return Ok(false);
        }
        if env.get("sdk").is_none() {
            checked = true;
            dart_supported = true;
        }
    }

    if checked {
        Ok(dart_supported)
    } else {
        Ok(false)
    }
}

/// Checks whether `pubspec.yaml` declares `dependency_name` under root `dependencies`.
#[must_use]
pub(crate) fn has_dependency(pubspec_path: &Path, dependency_name: &str) -> bool {
    let Ok(content) = std::fs::read_to_string(pubspec_path) else {
        return false;
    };
    let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content) else {
        return false;
    };
    doc.get("dependencies")
        .and_then(|deps| deps.get(dependency_name))
        .is_some()
}

/// Checks whether `pubspec.yaml` explicitly constrains `environment.flutter` below `3.50.0`.
#[must_use]
pub(crate) fn has_flutter_constraint_below_350(pubspec_path: &Path) -> bool {
    let Ok(content) = std::fs::read_to_string(pubspec_path) else {
        return false;
    };
    let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content) else {
        return false;
    };
    let Some(env) = doc.get("environment").filter(|e| e.is_object()) else {
        return false;
    };
    let Some(flutter_str) = env.get("flutter").and_then(|v| v.as_str()) else {
        return false;
    };
    if parse_min_version(flutter_str)
        .is_some_and(|min_flutter| (min_flutter.major, min_flutter.minor) < (3, 50))
    {
        return true;
    }
    parse_version_req(flutter_str).is_some_and(|req| {
        req.comparators.iter().any(|comp| {
            let minor = comp.minor.unwrap_or(0);
            match comp.op {
                semver::Op::Less => (comp.major, minor) <= (3, 50),
                semver::Op::LessEq => (comp.major, minor) < (3, 50),
                _ => false,
            }
        })
    })
}

/// Checks whether `pubspec.yaml` `environment` constraints target Flutter `>= 3.50.0`
/// or Dart SDK `>= 3.14.0` (without an explicit `flutter < 3.50.0` constraint).
#[must_use]
pub(crate) fn supports_material_ui(pubspec_path: &Path) -> bool {
    if has_flutter_constraint_below_350(pubspec_path) {
        return false;
    }
    let Ok(content) = std::fs::read_to_string(pubspec_path) else {
        return false;
    };
    let Ok(doc) = serde_saphyr::from_str::<serde_json::Value>(&content) else {
        return false;
    };
    let Some(env) = doc.get("environment").filter(|e| e.is_object()) else {
        return false;
    };

    if let Some(flutter_str) = env.get("flutter").and_then(|v| v.as_str())
        && let Some(min_flutter) = parse_min_version(flutter_str)
    {
        return (min_flutter.major, min_flutter.minor) >= (3, 50);
    }

    if let Some(sdk_str) = env.get("sdk").and_then(|v| v.as_str())
        && let Some(min_sdk) = parse_min_version(sdk_str)
    {
        return (min_sdk.major, min_sdk.minor) >= (3, 14);
    }

    false
}

#[cfg(test)]
#[path = "pubspec_editor_tests.rs"]
mod tests;
