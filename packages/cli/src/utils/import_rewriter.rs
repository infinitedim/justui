//! Rewrites Dart import/export directives when copying components into a user project.
//!
//! # Invariants
//! - Only rewrites real top-level `import`/`export` directives outside comments and string literals.
//! - Matches opening and closing quotes symmetrically and preserves non-directive content verbatim.

use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

use crate::{
    registry::{RegistryComponent, RegistryFile, RegistryIndex},
    utils::constructor_transpiler::{advance_dart_non_code, is_dart_ident_byte},
    utils::logger,
};

static META_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^// justui-meta: registry=([0-9a-f]{64}) local=([0-9a-f]{64})\r?\n")
        .expect("invariant: metadata header regex is valid")
});

const CORE_BARREL_PATHS: &[&str] = &[
    "just_ui_core.dart",
    "theme/theme_provider.dart",
    "theme/theme_data.dart",
    "theme/theme_aspects.dart",
    "theme/theme_data_material.dart",
    "theme/preset_tokens.dart",
    "theme/just_theme.dart",
    "theme/schemes/spacing_scheme.dart",
    "theme/schemes/shadow_scheme.dart",
    "theme/schemes/radius_scheme.dart",
    "theme/schemes/typography_scheme.dart",
    "overlay/just_overlay_controller.dart",
    "overlay/just_overlay_scope.dart",
];

pub struct JustUIMetadata {
    pub registry_hash: String,
    pub local_hash: String,
}

/// Maps a path inside the `just_ui_core` / `just_ui_tokens` packages to its
/// location in the user project.
#[must_use]
pub fn local_package_subpath(subpath: &str) -> &str {
    subpath.strip_prefix("src/").unwrap_or(subpath)
}

#[must_use]
pub fn normalize_shared_file_name(file_name: &str) -> String {
    if let Some(rest) = file_name.strip_prefix("_shared_") {
        format!("just_{rest}")
    } else {
        file_name.to_string()
    }
}

#[must_use]
pub fn parse_metadata(content: &str) -> Option<JustUIMetadata> {
    let caps = META_REGEX.captures(content)?;
    Some(JustUIMetadata {
        registry_hash: caps[1].to_string(),
        local_hash: caps[2].to_string(),
    })
}

#[must_use]
pub fn strip_metadata(content: &str) -> String {
    if META_REGEX.is_match(content) {
        META_REGEX.replace(content, "").into_owned()
    } else {
        content.to_string()
    }
}

#[must_use]
pub fn inject_metadata(content: &str, registry_hash: &str, local_hash: &str) -> String {
    let clean = strip_metadata(content);
    format!("// justui-meta: registry={registry_hash} local={local_hash}\n{clean}")
}

fn unix_dirname(path: &str) -> &str {
    match path.rfind('/') {
        Some(idx) => &path[..idx],
        None => ".",
    }
}

fn unix_join(base: &str, path: &str) -> String {
    if path.starts_with('/') {
        return path.to_string();
    }
    if base == "." || base.is_empty() {
        return path.to_string();
    }
    format!("{base}/{path}")
}

fn normalize_unix_path(path: &str) -> String {
    let mut segments: Vec<&str> = Vec::new();
    for segment in path.split('/') {
        match segment {
            "" | "." => {}
            ".." => {
                segments.pop();
            }
            s => segments.push(s),
        }
    }
    if segments.is_empty() {
        ".".to_string()
    } else {
        segments.join("/")
    }
}

fn path_relative_unix(target: &str, from_dir: &str) -> String {
    let target_parts: Vec<&str> = target.split('/').filter(|s| !s.is_empty()).collect();
    let from_parts: Vec<&str> = from_dir.split('/').filter(|s| !s.is_empty()).collect();

    let common_len = target_parts
        .iter()
        .zip(from_parts.iter())
        .take_while(|(a, b)| a == b)
        .count();

    let up_count = from_parts.len() - common_len;
    let rel: Vec<String> = std::iter::repeat_n("..".to_string(), up_count)
        .chain(
            target_parts[common_len..]
                .iter()
                .map(std::string::ToString::to_string),
        )
        .collect();

    if rel.is_empty() {
        ".".to_string()
    } else {
        rel.join("/")
    }
}

/// Canonicalizes a registry relative path into a flat logical path without any preset folder.
#[must_use]
pub fn canonicalize_registry_path(path: &str) -> String {
    let parts: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();
    if parts.len() == 4 && parts[0] == "components" {
        format!("{}/{}/{}", parts[0], parts[1], parts[3])
    } else {
        path.to_string()
    }
}

#[derive(Clone)]
pub struct ResolvedTarget<'a> {
    pub comp: &'a RegistryComponent,
    pub file: RegistryFile,
}

/// Inverted index for O(1) canonical registry path resolution.
pub struct CanonicalRegistryResolver<'a> {
    index_by_logical_path: HashMap<String, ResolvedTarget<'a>>,
}

impl<'a> CanonicalRegistryResolver<'a> {
    #[must_use]
    pub fn new(registry_index: &'a RegistryIndex, active_preset: &str) -> Self {
        let mut map = HashMap::new();
        for comp in &registry_index.components {
            for file in comp.files_for_preset(active_preset) {
                let canonical = canonicalize_registry_path(&file.path);
                let target = ResolvedTarget {
                    comp,
                    file: file.clone(),
                };
                map.insert(canonical.clone(), target.clone());
                if comp.internal {
                    let dir = unix_dirname(&canonical);
                    let filename = canonical.split('/').next_back().unwrap_or(&canonical);
                    if let Some(stripped) = filename.strip_prefix("_shared_") {
                        map.insert(format!("{dir}/just_{stripped}"), target);
                    } else if let Some(stripped) = filename.strip_prefix("just_") {
                        map.insert(format!("{dir}/_shared_{stripped}"), target);
                    }
                }
            }
        }
        Self {
            index_by_logical_path: map,
        }
    }

    #[must_use]
    pub fn resolve(&self, resolved_flat_path: &str) -> Option<&ResolvedTarget<'a>> {
        if let Some(target) = self.index_by_logical_path.get(resolved_flat_path) {
            return Some(target);
        }
        let dir = unix_dirname(resolved_flat_path);
        let filename = resolved_flat_path
            .split('/')
            .next_back()
            .unwrap_or(resolved_flat_path);
        let alt_key = if let Some(stripped) = filename.strip_prefix("_shared_") {
            format!("{dir}/just_{stripped}")
        } else {
            let stripped = filename.strip_prefix("just_")?;
            format!("{dir}/_shared_{stripped}")
        };
        self.index_by_logical_path.get(&alt_key)
    }
}

struct Directive {
    start: usize,
    end: usize,
    kw: &'static str,
    uri: String,
    trailing: String,
}

fn parse_directive_at(src: &str, start: usize) -> Option<Directive> {
    let kw = if src[start..].starts_with("import") {
        "import"
    } else if src[start..].starts_with("export") {
        "export"
    } else {
        return None;
    };
    let bytes = src.as_bytes();
    let after_kw = start + kw.len();
    if !bytes.get(after_kw).is_some_and(u8::is_ascii_whitespace) {
        return None;
    }
    let mut q = after_kw;
    while q < bytes.len() && bytes[q].is_ascii_whitespace() {
        q += 1;
    }
    let quote = bytes.get(q).copied()?;
    if quote != b'\'' && quote != b'"' {
        return None;
    }
    let uri_start = q + 1;
    let mut j = uri_start;
    while j < bytes.len() && bytes[j] != quote && bytes[j] != b'\n' && bytes[j] != b'\r' {
        if bytes[j] == b'\\' {
            j = (j + 2).min(bytes.len());
            continue;
        }
        j += 1;
    }
    if bytes.get(j) != Some(&quote) {
        return None;
    }
    let uri = src[uri_start..j].to_string();
    let trailing_start = j + 1;
    let mut k = trailing_start;
    while k < bytes.len() {
        if let Some(next_k) = advance_dart_non_code(bytes, k) {
            k = next_k;
            continue;
        }
        if bytes[k] == b';' {
            return Some(Directive {
                start,
                end: k + 1,
                kw,
                uri,
                trailing: src[trailing_start..k].to_string(),
            });
        }
        k += 1;
    }
    None
}

fn scan_directives(src: &str) -> Vec<Directive> {
    let bytes = src.as_bytes();
    let mut out = Vec::new();
    let mut brace_depth = 0usize;
    let mut at_stmt_boundary = true;
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
            continue;
        }
        if bytes[i..].starts_with(b"//") || bytes[i..].starts_with(b"/*") {
            i = advance_dart_non_code(bytes, i).unwrap_or(bytes.len());
            continue;
        }
        if let Some(next_i) = advance_dart_non_code(bytes, i) {
            at_stmt_boundary = false;
            i = next_i;
            continue;
        }
        match bytes[i] {
            b'{' => {
                brace_depth += 1;
                at_stmt_boundary = false;
            }
            b'}' => {
                brace_depth = brace_depth.saturating_sub(1);
                at_stmt_boundary = false;
            }
            b';' | b')' if brace_depth == 0 => {
                at_stmt_boundary = true;
            }
            b'i' | b'e'
                if brace_depth == 0
                    && at_stmt_boundary
                    && (i == 0 || (!is_dart_ident_byte(bytes[i - 1]) && bytes[i - 1] != b'.')) =>
            {
                if let Some(dir) = parse_directive_at(src, i) {
                    i = dir.end;
                    at_stmt_boundary = true;
                    out.push(dir);
                    continue;
                }
                if (src[i..].starts_with("import") || src[i..].starts_with("export"))
                    && bytes.get(i + 6).is_some_and(u8::is_ascii_whitespace)
                {
                    // Recover at end of line after a malformed directive so later directives still scan.
                    i = src[i..].find('\n').map_or(bytes.len(), |rel| i + rel + 1);
                    at_stmt_boundary = true;
                    continue;
                }
                at_stmt_boundary = false;
            }
            _ => {
                at_stmt_boundary = false;
            }
        }
        i += 1;
    }
    out
}

fn trailing_is_empty(trailing: &str) -> bool {
    let bytes = trailing.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_whitespace() {
            i += 1;
        } else if bytes[i..].starts_with(b"//") || bytes[i..].starts_with(b"/*") {
            let Some(next_i) = advance_dart_non_code(bytes, i) else {
                return false;
            };
            i = next_i;
        } else {
            return false;
        }
    }
    true
}

fn is_core_barrel_path(path: &str) -> bool {
    let trimmed = path.strip_prefix("components/").unwrap_or(path);
    trimmed.starts_with("theme/")
        || trimmed.starts_with("overlay/")
        || trimmed.starts_with("schemes/")
        || CORE_BARREL_PATHS.contains(&trimmed)
}

fn normalize_tokens_rel(tokens_dir: &str) -> String {
    let norm = tokens_dir.replace('\\', "/");
    let trimmed = norm.trim_matches('/');
    if trimmed == "lib" {
        String::new()
    } else {
        trimmed
            .strip_prefix("lib/")
            .map_or(trimmed, |rest| rest.trim_matches('/'))
            .to_string()
    }
}

struct RewriteCtx<'a> {
    source_registry_path: &'a str,
    current_component_name: &'a str,
    current_file_dir: &'a str,
    components_dir: &'a str,
    tokens_dir: &'a str,
    shared_dir: &'a str,
    package_name: &'a str,
    resolver: &'a CanonicalRegistryResolver<'a>,
}

fn rewrite_package_directive(dir: &Directive, ctx: &RewriteCtx<'_>) -> Option<String> {
    if let Some(subpath) = dir.uri.strip_prefix("package:just_ui_tokens/") {
        let tokens_rel = normalize_tokens_rel(ctx.tokens_dir);
        let local_sub = local_package_subpath(subpath);
        let uri = if tokens_rel.is_empty() {
            format!("package:{}/{local_sub}", ctx.package_name)
        } else {
            format!("package:{}/{tokens_rel}/{local_sub}", ctx.package_name)
        };
        return Some(format!("{} '{uri}'{};", dir.kw, dir.trailing));
    }
    if let Some(subpath) = dir.uri.strip_prefix("package:just_ui_core/") {
        let local_sub = local_package_subpath(subpath);
        let uri = if is_core_barrel_path(local_sub) {
            format!("package:{}/core/just_ui_core.dart", ctx.package_name)
        } else {
            format!("package:{}/core/{local_sub}", ctx.package_name)
        };
        return Some(format!("{} '{uri}'{};", dir.kw, dir.trailing));
    }
    (dir.uri == "package:just_ui_core").then(|| {
        format!(
            "{} 'package:{}/core/just_ui_core.dart'{};",
            dir.kw, ctx.package_name, dir.trailing
        )
    })
}

fn rewrite_single_directive(dir: &Directive, raw_match: &str, ctx: &RewriteCtx<'_>) -> String {
    if let Some(rewritten) = rewrite_package_directive(dir, ctx) {
        return rewritten;
    }
    if dir.uri.starts_with("package:") || dir.uri.starts_with("dart:") {
        return raw_match.to_string();
    }

    let flat_source_path = canonicalize_registry_path(ctx.source_registry_path);
    let flat_source_dir = unix_dirname(&flat_source_path);
    let resolved_flat_path = normalize_unix_path(&unix_join(flat_source_dir, &dir.uri));
    if is_core_barrel_path(&resolved_flat_path) {
        return format!(
            "{} 'package:{}/core/just_ui_core.dart'{};",
            dir.kw, ctx.package_name, dir.trailing
        );
    }

    if let Some(target) = ctx.resolver.resolve(&resolved_flat_path) {
        let comp = target.comp;
        let target_dir = if comp.category == "tokens" || comp.category == "core" {
            ctx.tokens_dir.to_string()
        } else if comp.internal {
            ctx.shared_dir.to_string()
        } else {
            format!("{}/{}", ctx.components_dir, comp.name)
        };
        let local_name = if comp.internal {
            normalize_shared_file_name(&target.file.name)
        } else {
            target.file.name.clone()
        };
        let rel = path_relative_unix(&format!("{target_dir}/{local_name}"), ctx.current_file_dir);
        return format!("{} '{rel}'{};", dir.kw, dir.trailing);
    }

    logger::warning(&format!(
        "Relative {} \"{}\" in component \"{}\" (source file: \"{}\") could not be resolved in \
         the registry. The import/export will be left as-is and may need manual fixing.",
        dir.kw, dir.uri, ctx.current_component_name, ctx.source_registry_path
    ));
    raw_match.to_string()
}

fn collapse_blank_lines_in_range(text: &str, range_end: usize, had_trailing_nl: bool) -> String {
    let split = range_end.min(text.len());
    let (head, tail) = text.split_at(split);
    let mut cleaned = Vec::new();
    let mut prev_empty = false;
    for line in head.lines() {
        if line.trim().is_empty() {
            if !prev_empty && !cleaned.is_empty() {
                cleaned.push("");
                prev_empty = true;
            }
        } else {
            cleaned.push(line);
            prev_empty = false;
        }
    }
    let mut out = cleaned.join("\n");
    if tail.is_empty() {
        if had_trailing_nl && !out.ends_with('\n') && !out.is_empty() {
            out.push('\n');
        }
        return out;
    }
    let head_ends_nl = head.ends_with('\n');
    if head_ends_nl && !out.is_empty() && !out.ends_with('\n') {
        out.push('\n');
    }
    out.push_str(tail);
    out
}

fn prune_directives(rewritten: &str, package_name: &str, had_trailing_nl: bool) -> String {
    let full_core_target = format!("package:{package_name}/core/just_ui_core.dart");
    let tokens_target = format!("package:{package_name}/tokens/just_ui_tokens.dart");
    let core_theme_prefix = format!("package:{package_name}/core/theme/");
    let core_overlay_prefix = format!("package:{package_name}/core/overlay/");

    let directives = scan_directives(rewritten);
    let Some(last_dir) = directives.last() else {
        return rewritten.to_string();
    };
    let last_dir_end = last_dir.end;
    let block_end = rewritten[last_dir_end..]
        .find('\n')
        .map_or(rewritten.len(), |rel| last_dir_end + rel + 1);

    let has_full_core_import = directives
        .iter()
        .any(|d| d.kw == "import" && d.uri == full_core_target && trailing_is_empty(&d.trailing));

    let mut seen_imports = HashSet::new();
    let mut seen_exports = HashSet::new();
    let mut seen_core_barrel = false;
    let mut out = String::with_capacity(rewritten.len());
    let mut cursor = 0;

    for dir in &directives {
        out.push_str(&rewritten[cursor..dir.start]);
        let raw = &rewritten[dir.start..dir.end];
        let norm_trailing = dir
            .trailing
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        let key = format!("{} '{}' {norm_trailing};", dir.kw, dir.uri);
        let drop_it = if dir.kw == "import" {
            let redundant_tokens = has_full_core_import && dir.uri == tokens_target;
            let redundant_sub = has_full_core_import
                && (dir.uri.starts_with(&core_theme_prefix)
                    || dir.uri.starts_with(&core_overlay_prefix));
            let dup_barrel = if dir.uri == full_core_target && trailing_is_empty(&dir.trailing) {
                let was_seen = seen_core_barrel;
                seen_core_barrel = true;
                was_seen
            } else {
                false
            };
            redundant_tokens || redundant_sub || dup_barrel || !seen_imports.insert(key)
        } else {
            !seen_exports.insert(key)
        };
        if !drop_it {
            out.push_str(raw);
        }
        cursor = dir.end;
    }
    let removed = rewritten
        .len()
        .saturating_sub(out.len() + (rewritten.len() - cursor));
    out.push_str(&rewritten[cursor..]);
    let new_block_end = block_end.saturating_sub(removed);
    collapse_blank_lines_in_range(&out, new_block_end, had_trailing_nl)
}

#[allow(
    clippy::too_many_arguments,
    reason = "legacy rewrite engine requires path, component, and config context"
)]
#[must_use]
pub fn rewrite(
    content: &str,
    source_registry_path: &str,
    current_component_name: &str,
    registry_index: &RegistryIndex,
    components_dir: &str,
    tokens_dir: &str,
    shared_dir: &str,
    preset: &str,
    package_name: &str,
) -> String {
    let clean_content = strip_metadata(content);
    let directives = scan_directives(&clean_content);
    if directives.is_empty() {
        return clean_content;
    }

    let current_component = registry_index
        .components
        .iter()
        .find(|c| c.name == current_component_name);
    let current_dir = match current_component {
        Some(comp) if comp.category == "tokens" || comp.category == "core" => {
            tokens_dir.to_string()
        }
        Some(comp) if comp.internal => shared_dir.to_string(),
        _ => format!("{components_dir}/{current_component_name}"),
    };
    let filename = source_registry_path
        .split('/')
        .next_back()
        .unwrap_or(source_registry_path);
    let local_filename = if current_component.is_some_and(|c| c.internal) {
        normalize_shared_file_name(filename)
    } else {
        filename.to_string()
    };
    let current_file_path = format!("{current_dir}/{local_filename}");
    let current_file_dir = unix_dirname(&current_file_path);
    let resolver = CanonicalRegistryResolver::new(registry_index, preset);
    let ctx = RewriteCtx {
        source_registry_path,
        current_component_name,
        current_file_dir,
        components_dir,
        tokens_dir,
        shared_dir,
        package_name,
        resolver: &resolver,
    };

    let mut rewritten = String::with_capacity(clean_content.len());
    let mut cursor = 0;
    for dir in &directives {
        rewritten.push_str(&clean_content[cursor..dir.start]);
        rewritten.push_str(&rewrite_single_directive(
            dir,
            &clean_content[dir.start..dir.end],
            &ctx,
        ));
        cursor = dir.end;
    }
    rewritten.push_str(&clean_content[cursor..]);
    prune_directives(&rewritten, package_name, clean_content.ends_with('\n'))
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn test_import_rewriter_path_helpers() {
        assert_eq!(unix_dirname("a/b/c.dart"), "a/b");
        assert_eq!(unix_dirname("c.dart"), ".");

        assert_eq!(unix_join("a/b", "c.dart"), "a/b/c.dart");
        assert_eq!(unix_join(".", "c.dart"), "c.dart");
        assert_eq!(unix_join("a", "/c.dart"), "/c.dart");

        assert_eq!(normalize_unix_path("a/b/../c/./d"), "a/c/d");
        assert_eq!(normalize_unix_path("a/.."), ".");

        assert_eq!(
            path_relative_unix("lib/tokens/color.dart", "lib/widgets/button"),
            "../../tokens/color.dart"
        );
        assert_eq!(
            path_relative_unix("lib/widgets/button/just_button.dart", "lib/widgets/button"),
            "just_button.dart"
        );
    }

    #[test]
    fn test_package_and_unresolved_import_rewriting() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = "import 'package:just_ui_tokens/src/colors.dart';\nimport 'package:just_ui_core/src/theme.dart';\nimport 'unresolved.dart';\nimport 'unresolved.dart';";
        let rewritten = rewrite(
            content,
            "components/button/just_button.dart",
            "button",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(rewritten.contains("import 'package:my_app/tokens/colors.dart';"));
        assert!(rewritten.contains("import 'package:my_app/core/theme.dart';"));
        assert!(rewritten.contains("import 'unresolved.dart';"));
        let count = rewritten
            .lines()
            .filter(|l| l.trim() == "import 'unresolved.dart';")
            .count();
        assert_eq!(count, 1);
    }

    #[test]
    fn test_package_imports_preserve_nested_subpaths() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = "import 'package:just_ui_core/src/theme/preset_tokens.dart';\nimport 'package:just_ui_core/src/theme/schemes/spacing_scheme.dart';\nimport 'package:just_ui_tokens/src/colors/oklch_engine.dart';\n";
        let rewritten = rewrite(
            content,
            "components/slider/default/just_slider.dart",
            "slider",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(rewritten.contains("import 'package:my_app/core/just_ui_core.dart';"));
        assert!(!rewritten.contains("import 'package:my_app/core/theme/preset_tokens.dart';"));
        assert!(
            !rewritten.contains("import 'package:my_app/core/theme/schemes/spacing_scheme.dart';")
        );
        assert!(rewritten.contains("import 'package:my_app/tokens/colors/oklch_engine.dart';"));
    }

    #[test]
    fn test_theme_suffix_package_import_collapses_and_dedupes_with_relative_theme_import() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = "import 'package:just_ui_core/src/theme/preset_tokens.dart';\n\
                        import 'package:just_ui_core/src/theme/theme_data.dart';\n\
                        import '../../theme/theme_provider.dart';\n";
        let rewritten = rewrite(
            content,
            "components/icon_button/default/just_icon_button.dart",
            "icon-button",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(!rewritten.contains("theme/preset_tokens.dart"));
        assert!(!rewritten.contains("theme/theme_data.dart'"));
        let barrel_line = "import 'package:my_app/core/just_ui_core.dart';";
        let count = rewritten
            .lines()
            .filter(|l| l.trim() == barrel_line)
            .count();
        assert_eq!(
            count, 1,
            "all three theme imports must collapse into exactly one barrel import, got:\n{rewritten}"
        );
    }

    #[test]
    fn test_export_and_trailing_clauses_and_core_rewriting() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = r"import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';
import 'package:flutter/widgets.dart' show BuildContext, Widget;
import 'package:flutter/math.dart' as math;
import '../../../just_ui_core.dart';
export 'just_carousel_style.dart';
";

        let rewritten = rewrite(
            content,
            "components/carousel/default/just_carousel.dart",
            "carousel",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(rewritten.contains("import 'package:my_app/core/just_ui_core.dart';"));
        assert!(!rewritten.contains("import 'package:my_app/tokens/just_ui_tokens.dart';"));
        assert!(
            rewritten.contains("import 'package:flutter/widgets.dart' show BuildContext, Widget;")
        );
        assert!(rewritten.contains("import 'package:flutter/math.dart' as math;"));
        assert!(rewritten.contains("export 'just_carousel_style.dart';"));
    }

    #[test]
    fn test_tokens_retained_when_no_core_import() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = "import 'package:just_ui_tokens/just_ui_tokens.dart';\n";
        let rewritten = rewrite(
            content,
            "components/button/just_button.dart",
            "button",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(rewritten.contains("import 'package:my_app/tokens/just_ui_tokens.dart';"));
    }

    #[test]
    fn test_multiline_tokens_import_pruned_when_core_barrel_imported() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };

        let content = r"import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;
";

        let rewritten = rewrite(
            content,
            "components/button/default/just_button.dart",
            "button",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );

        assert!(rewritten.contains("import 'package:my_app/core/just_ui_core.dart';"));
        assert!(!rewritten.contains("tokens/just_ui_tokens.dart"));
        assert!(!rewritten.contains("JustColorScheme"));
    }

    #[test]
    fn test_canonicalize_registry_path() {
        assert_eq!(
            canonicalize_registry_path("components/accordion/neobrutalism/just_accordion.dart"),
            "components/accordion/just_accordion.dart"
        );
        assert_eq!(
            canonicalize_registry_path("components/shared/default/_shared_pressable.dart"),
            "components/shared/_shared_pressable.dart"
        );
        assert_eq!(
            canonicalize_registry_path("components/button/just_button_theme.dart"),
            "components/button/just_button_theme.dart"
        );
        assert_eq!(
            canonicalize_registry_path("tokens/color.dart"),
            "tokens/color.dart"
        );
    }

    fn make_cross_preset_index() -> RegistryIndex {
        let mut shared_files = HashMap::new();
        shared_files.insert(
            "default".to_string(),
            vec![
                RegistryFile {
                    name: "_shared_pressable.dart".to_string(),
                    path: "components/shared/default/_shared_pressable.dart".to_string(),
                    checksum: "sha256:111".to_string(),
                },
                RegistryFile {
                    name: "just_pressable.dart".to_string(),
                    path: "components/shared/default/_shared_pressable.dart".to_string(),
                    checksum: "sha256:111".to_string(),
                },
            ],
        );
        let shared_comp = RegistryComponent {
            name: "_shared_pressable".to_string(),
            version: "0.15.0".to_string(),
            description: String::new(),
            category: "internal".to_string(),
            internal: true,
            supported_presets: vec!["default".to_string()],
            registry_dependencies: vec![],
            pub_dependencies: HashMap::new(),
            files: shared_files,
        };
        let mut accordion_files = HashMap::new();
        accordion_files.insert(
            "neobrutalism".to_string(),
            vec![RegistryFile {
                name: "just_accordion.dart".to_string(),
                path: "components/accordion/neobrutalism/just_accordion.dart".to_string(),
                checksum: "sha256:222".to_string(),
            }],
        );
        let accordion_comp = RegistryComponent {
            name: "accordion".to_string(),
            version: "0.15.0".to_string(),
            description: String::new(),
            category: "primitive".to_string(),
            internal: false,
            supported_presets: vec!["default".to_string(), "neobrutalism".to_string()],
            registry_dependencies: vec!["_shared_pressable".to_string()],
            pub_dependencies: HashMap::new(),
            files: accordion_files,
        };
        RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string(), "neobrutalism".to_string()],
            components: vec![shared_comp, accordion_comp],
        }
    }

    #[test]
    fn test_cross_preset_shared_resolution_neobrutalism() {
        let index = make_cross_preset_index();

        let rewritten_a = rewrite(
            "import '../shared/_shared_pressable.dart';\n",
            "components/accordion/neobrutalism/just_accordion.dart",
            "accordion",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "neobrutalism",
            "showcase",
        );
        assert_eq!(
            rewritten_a.trim(),
            "import '../shared/just_pressable.dart';"
        );

        let rewritten_b = rewrite(
            "import '../shared/just_pressable.dart';\n",
            "components/accordion/neobrutalism/just_accordion.dart",
            "accordion",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "neobrutalism",
            "showcase",
        );
        assert_eq!(
            rewritten_b.trim(),
            "import '../shared/just_pressable.dart';"
        );
    }

    #[test]
    fn test_shared_tooltip_overlay_reverse_resolution() {
        let mut tooltip_files = HashMap::new();
        tooltip_files.insert(
            "default".to_string(),
            vec![RegistryFile {
                name: "just_tooltip.dart".to_string(),
                path: "components/tooltip/default/just_tooltip.dart".to_string(),
                checksum: "sha256:333".to_string(),
            }],
        );
        let tooltip_comp = RegistryComponent {
            name: "tooltip".to_string(),
            version: "0.15.0".to_string(),
            description: String::new(),
            category: "overlay".to_string(),
            internal: false,
            supported_presets: vec!["default".to_string()],
            registry_dependencies: vec![],
            pub_dependencies: HashMap::new(),
            files: tooltip_files,
        };
        let mut shared_overlay_files = HashMap::new();
        shared_overlay_files.insert(
            "default".to_string(),
            vec![RegistryFile {
                name: "just_tooltip_overlay.dart".to_string(),
                path: "components/shared/default/_shared_tooltip_overlay.dart".to_string(),
                checksum: "sha256:444".to_string(),
            }],
        );
        let shared_overlay_comp = RegistryComponent {
            name: "_shared_tooltip_overlay".to_string(),
            version: "0.15.0".to_string(),
            description: String::new(),
            category: "internal".to_string(),
            internal: true,
            supported_presets: vec!["default".to_string()],
            registry_dependencies: vec!["tooltip".to_string()],
            pub_dependencies: HashMap::new(),
            files: shared_overlay_files,
        };
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string(), "neobrutalism".to_string()],
            components: vec![tooltip_comp, shared_overlay_comp],
        };

        let rewritten = rewrite(
            "import '../tooltip/just_tooltip.dart';\n",
            "components/shared/default/_shared_tooltip_overlay.dart",
            "_shared_tooltip_overlay",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "neobrutalism",
            "showcase",
        );
        assert_eq!(rewritten.trim(), "import '../tooltip/just_tooltip.dart';");
    }

    #[test]
    fn test_hardened_rewriter_snapshot_comments_strings_quotes_and_clauses() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };
        let content = "\
// import 'package:just_ui_tokens/src/ignored.dart';
import 'package:just_ui_core/just_ui_core.dart' show JustTheme;
import 'package:just_ui_core/just_ui_core.dart' hide Foo;
import 'package:just_ui_core/just_ui_core.dart' as core;
import 'package:just_ui_core/just_ui_core.dart' deferred as lazy_core;
import 'package:just_ui_tokens/just_ui_tokens.dart';
import 'package:just_ui_core/src/my_theme_data.dart';
import '../custom/theme_data.dart';
import 'bad_quote\";
export 'just_widget_style.dart';
export 'just_widget_style.dart';

const snippet = '''
import 'package:just_ui_tokens/src/in_string.dart';
''';


class Demo {}
";
        let rewritten = rewrite(
            content,
            "components/demo/default/just_demo.dart",
            "demo",
            &index,
            "lib/widgets",
            r"lib\tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );
        insta::assert_snapshot!("import_rewriter_hardened", rewritten);
    }

    #[test]
    fn test_full_core_import_with_comment_still_prunes_tokens_and_collapses_dupes() {
        let index = RegistryIndex {
            version: "1.0".to_string(),
            presets: vec!["default".to_string()],
            components: vec![],
        };
        let content = "\
import 'package:just_ui_core/just_ui_core.dart' /* full */;
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';
";
        let rewritten = rewrite(
            content,
            "components/demo/default/just_demo.dart",
            "demo",
            &index,
            "lib/widgets",
            "lib/tokens",
            "lib/widgets/shared",
            "default",
            "my_app",
        );
        assert_eq!(
            rewritten,
            "import 'package:my_app/core/just_ui_core.dart' /* full */;\n"
        );
    }

    proptest! {
        #[test]
        fn proptest_path_resolver_never_panics_or_emits_double_slashes(
            parts in prop::collection::vec("[a-z0-9_]{1,8}|\\.|\\.\\.", 1..6),
            from_parts in prop::collection::vec("[a-z0-9_]{1,8}", 1..5),
        ) {
            let raw = parts.join("/");
            let normalized = normalize_unix_path(&raw);
            prop_assert!(!normalized.is_empty());
            prop_assert!(!normalized.contains("//"));
            let from_dir = from_parts.join("/");
            let rel = path_relative_unix(&normalized, &from_dir);
            prop_assert!(!rel.is_empty());
            prop_assert!(!rel.contains("//"));
        }

        #[test]
        fn proptest_non_import_input_preserved_unchanged(
            body in "[a-zA-Z0-9_ \n(){};:=.,'\"/]{0,120}"
        ) {
            prop_assume!(!body.contains("import"));
            prop_assume!(!body.contains("export"));
            let index = RegistryIndex {
                version: "1.0".to_string(),
                presets: vec!["default".to_string()],
                components: vec![],
            };
            let out = rewrite(
                &body,
                "components/demo/just_demo.dart",
                "demo",
                &index,
                "lib/widgets",
                "lib/tokens",
                "lib/widgets/shared",
                "default",
                "my_app",
            );
            prop_assert_eq!(out, body);
        }
    }
}
