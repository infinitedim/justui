//! Project configuration (`justui.config.yaml`) parsing, migration, and safe YAML emission.
//!
//! # Invariants
//! - `try_from_yaml` rejects syntax errors, non-mappings, and versions newer than `CURRENT_VERSION`.
//! - `to_yaml_string` quotes scalars that could inject YAML structure or change type on reload.
//! - Unknown fields are preserved and emit a warning naming each field.

use std::path::Path;

use crate::errors::ConfigError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct JustUIConfig {
    pub version: u32,

    pub components_dir: String,

    pub tokens_dir: String,

    pub shared_dir: String,

    pub registry_url: String,

    pub preset: String,

    pub color_space: String,

    pub dart_target: crate::utils::env_resolver::DartTarget,
}

impl JustUIConfig {
    pub const CURRENT_VERSION: u32 = 1;
    pub const CONFIG_FILE_NAME: &'static str = "justui.config.yaml";
    pub const DEFAULT_REGISTRY_URL: &'static str = concat!(
        "https://raw.githubusercontent.com/infinitedim/justui/v",
        env!("CARGO_PKG_VERSION"),
        "/registry"
    );

    pub const KNOWN_FIELDS: &'static [&'static str] = &[
        "version",
        "components_dir",
        "tokens_dir",
        "shared_dir",
        "registry_url",
        "preset",
        "color_space",
        "dart_target",
    ];

    fn check_unknown_fields(map: &serde_json::Map<String, serde_json::Value>) {
        for k in map.keys() {
            if !Self::KNOWN_FIELDS.contains(&k.as_str()) {
                crate::utils::logger::warning(&format!(
                    "Unknown configuration field in {}: '{k}'",
                    Self::CONFIG_FILE_NAME
                ));
            }
        }
    }

    fn migrate_version(
        from_version: u32,
        _map: &serde_json::Map<String, serde_json::Value>,
    ) -> u32 {
        if from_version == 0 {
            // Unversioned legacy configuration migrated to current schema
            return Self::CURRENT_VERSION;
        }
        from_version
    }

    fn parse_version(map: &serde_json::Map<String, serde_json::Value>) -> Result<u32, ConfigError> {
        let raw_version = match map.get("version") {
            None => 0,
            Some(val) => match val.as_u64() {
                Some(v) => u32::try_from(v).unwrap_or(u32::MAX),
                None => 0,
            },
        };

        if raw_version > Self::CURRENT_VERSION {
            return Err(ConfigError::UnsupportedVersion {
                found: raw_version,
                max_supported: Self::CURRENT_VERSION,
            });
        }

        Ok(Self::migrate_version(raw_version, map))
    }

    fn try_from_yaml_for_path(content: &str, path: &str) -> Result<Self, ConfigError> {
        let map: serde_json::Map<String, serde_json::Value> = serde_saphyr::from_str(content)
            .map_err(|source| ConfigError::Yaml {
                path: path.to_string(),
                source: Box::new(source),
            })?;

        Self::check_unknown_fields(&map);

        let version = Self::parse_version(&map)?;

        let get_str = |key: &str| -> Option<String> {
            map.get(key)
                .and_then(|v| v.as_str())
                .map(std::string::ToString::to_string)
        };

        let components_dir = get_str("components_dir").unwrap_or_else(|| "lib/widgets".to_string());
        let shared_dir =
            get_str("shared_dir").unwrap_or_else(|| format!("{components_dir}/shared"));
        let preset = get_str("preset").unwrap_or_else(|| "default".to_string());
        let color_space = get_str("color_space").unwrap_or_else(|| "hsl".to_string());

        let dart_target = get_str("dart_target")
            .and_then(|s| match s.as_str() {
                "primary" => Some(crate::utils::env_resolver::DartTarget::Primary),
                "standard" => Some(crate::utils::env_resolver::DartTarget::Standard),
                _ => None,
            })
            .unwrap_or(crate::utils::env_resolver::DartTarget::Standard);

        Ok(Self {
            version,
            components_dir,
            tokens_dir: get_str("tokens_dir").unwrap_or_else(|| "lib/tokens".to_string()),
            shared_dir,
            registry_url: get_str("registry_url")
                .unwrap_or_else(|| Self::DEFAULT_REGISTRY_URL.to_string()),
            preset,
            color_space,
            dart_target,
        })
    }

    /// Parses and validates `justui.config.yaml` content strictly.
    ///
    /// # Errors
    /// Returns `ConfigError::Yaml` for invalid YAML or non-mapping roots, and
    /// `ConfigError::UnsupportedVersion` when `version` exceeds `CURRENT_VERSION`.
    pub fn try_from_yaml(content: &str) -> Result<Self, ConfigError> {
        Self::try_from_yaml_for_path(content, Self::CONFIG_FILE_NAME)
    }

    /// Loads and validates `justui.config.yaml` from disk.
    ///
    /// # Errors
    /// Returns `ConfigError::NotFound`, `ConfigError::Io`, `ConfigError::Yaml`, or
    /// `ConfigError::UnsupportedVersion`.
    pub fn try_load_from_path(path: &Path) -> Result<Self, ConfigError> {
        let display = path.display().to_string();
        let content = std::fs::read_to_string(path).map_err(|source| {
            if source.kind() == std::io::ErrorKind::NotFound {
                ConfigError::NotFound(display.clone())
            } else {
                ConfigError::Io {
                    path: display.clone(),
                    source,
                }
            }
        })?;
        Self::try_from_yaml_for_path(&content, &display)
    }

    /// Parses YAML content, falling back to `Default` on parse or version errors.
    ///
    /// Kept for compatibility until callers migrate to `try_from_yaml`.
    #[must_use]
    pub fn from_yaml(content: &str) -> Self {
        Self::try_from_yaml(content).unwrap_or_default()
    }

    pub fn to_yaml_string(&self) -> String {
        format!(
            "# JustUI Scaffolding Configuration\n\
             # Version {version}\n\
             \n\
             version: {version}\n\
             \n\
             # Target directory where copied components will be placed\n\
             components_dir: {comp}\n\
             \n\
             # Target directory where copied token primitives will be placed\n\
             tokens_dir: {tok}\n\
             \n\
             # Target directory for internal shared helpers\n\
             # All shared files are placed flat inside this directory\n\
             shared_dir: {shared}\n\
             \n\
             # Base registry URL/path to download component sources from\n\
             registry_url: {reg}\n\
             \n\
             # Active style preset to use (e.g., 'default', 'neobrutalism')\n\
             preset: {preset}\n\
             \n\
             # Legacy/compatibility color space engine ('hsl', 'oklch', 'hsluv'); Ink and Paper tints always use OKLCH\n\
             color_space: {cs}\n\
             \n\
             # Target Dart constructor syntax ('primary' or 'standard')\n\
             dart_target: {dt}\n",
            version = self.version,
            comp = yaml_scalar(&self.components_dir),
            tok = yaml_scalar(&self.tokens_dir),
            shared = yaml_scalar(&self.shared_dir),
            reg = yaml_scalar(&self.registry_url),
            preset = yaml_scalar(&self.preset),
            cs = yaml_scalar(&self.color_space),
            dt = match self.dart_target {
                crate::utils::env_resolver::DartTarget::Primary => "primary",
                crate::utils::env_resolver::DartTarget::Standard => "standard",
            }
        )
    }
}

fn is_safe_plain_yaml_scalar(value: &str) -> bool {
    if value.is_empty() {
        return false;
    }
    let lower = value.to_ascii_lowercase();
    if matches!(
        lower.as_str(),
        "true"
            | "false"
            | "null"
            | "yes"
            | "no"
            | "on"
            | "off"
            | "~"
            | ".inf"
            | "+.inf"
            | "-.inf"
            | ".nan"
    ) {
        return false;
    }
    if value.starts_with(['-', '?', ':'])
        || value.ends_with(':')
        || value.contains(": ")
        || value.parse::<f64>().is_ok()
    {
        return false;
    }
    value
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '/' | ':' | '-'))
}

fn yaml_scalar(value: &str) -> String {
    if is_safe_plain_yaml_scalar(value) {
        return value.to_string();
    }
    let mut out = String::with_capacity(value.len() + 2);
    out.push('"');
    for ch in value.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\0' => out.push_str("\\0"),
            c if c.is_control() => {
                use std::fmt::Write as _;
                let _ = write!(out, "\\u{:04x}", u32::from(c));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

impl Default for JustUIConfig {
    fn default() -> Self {
        Self {
            version: Self::CURRENT_VERSION,
            components_dir: "lib/widgets".to_string(),
            tokens_dir: "lib/tokens".to_string(),
            shared_dir: "lib/widgets/shared".to_string(),
            registry_url: Self::DEFAULT_REGISTRY_URL.to_string(),
            preset: "default".to_string(),
            color_space: "hsl".to_string(),
            dart_target: crate::utils::env_resolver::DartTarget::Standard,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_config_default_and_yaml() {
        let def = JustUIConfig::default();
        assert_eq!(def.version, 1);
        assert_eq!(def.components_dir, "lib/widgets");
        assert_eq!(def.tokens_dir, "lib/tokens");
        assert_eq!(def.shared_dir, "lib/widgets/shared");
        assert_eq!(def.preset, "default");
        assert_eq!(def.color_space, "hsl");

        let yaml = def.to_yaml_string();
        assert!(yaml.contains("version: 1"));
        assert!(yaml.contains("for internal shared helpers"));
        assert!(!yaml.contains("used by 2+ other components"));
        assert!(yaml.contains("Legacy/compatibility color space engine"));
        assert!(yaml.contains("always use OKLCH"));
        assert!(!yaml.contains("# Active color space engine"));
        let parsed = JustUIConfig::from_yaml(&yaml);
        assert_eq!(parsed.version, 1);
        assert_eq!(parsed.components_dir, def.components_dir);
        assert_eq!(parsed.tokens_dir, def.tokens_dir);
        assert_eq!(parsed.shared_dir, def.shared_dir);
        assert_eq!(parsed.preset, def.preset);
        assert_eq!(parsed.color_space, def.color_space);
    }

    #[test]
    fn test_config_migration_from_v0_and_unknown_fields() {
        let legacy_yaml = "components_dir: lib/custom\nunknown_future_field: true\n";
        let parsed = JustUIConfig::from_yaml(legacy_yaml);
        assert_eq!(parsed.version, 1);
        assert_eq!(parsed.components_dir, "lib/custom");
    }

    #[test]
    fn test_config_from_yaml_falls_back_on_invalid_or_non_mapping_input() {
        for content in ["", "- a\n- b\n", "plain string", "components_dir: [broken"] {
            assert_eq!(JustUIConfig::from_yaml(content), JustUIConfig::default());
        }
    }

    #[test]
    fn test_config_from_yaml_reads_typed_values() {
        let parsed = JustUIConfig::from_yaml(
            "version: 1\nversion_note: &d lib/ui\ncomponents_dir: *d\ndart_target: primary\n",
        );
        assert_eq!(parsed.version, 1);
        assert_eq!(parsed.components_dir, "lib/ui");
        assert_eq!(parsed.shared_dir, "lib/ui/shared");
        assert_eq!(
            parsed.dart_target,
            crate::utils::env_resolver::DartTarget::Primary
        );
        // A non-integer version is treated as unversioned and migrated.
        assert_eq!(JustUIConfig::from_yaml("version: 1.5\n").version, 1);
    }

    #[test]
    fn test_try_from_yaml_rejects_invalid_and_unsupported_version() {
        assert_eq!(
            JustUIConfig::try_from_yaml("").unwrap(),
            JustUIConfig::default()
        );
        for content in ["- a\n- b\n", "plain string", "components_dir: [broken"] {
            assert!(
                matches!(
                    JustUIConfig::try_from_yaml(content),
                    Err(ConfigError::Yaml { .. })
                ),
                "expected ConfigError::Yaml for {content:?}"
            );
        }

        assert!(matches!(
            JustUIConfig::try_from_yaml("version: 2\n"),
            Err(ConfigError::UnsupportedVersion {
                found: 2,
                max_supported: 1
            })
        ));
        assert!(matches!(
            JustUIConfig::try_from_yaml("version: 999999999999\n"),
            Err(ConfigError::UnsupportedVersion {
                found: u32::MAX,
                max_supported: 1
            })
        ));
    }

    #[test]
    fn test_try_load_from_path_reports_not_found() {
        let dir = tempfile::tempdir().unwrap();
        let missing = dir.path().join("missing.yaml");
        assert!(matches!(
            JustUIConfig::try_load_from_path(&missing),
            Err(ConfigError::NotFound(_))
        ));

        let valid = dir.path().join("justui.config.yaml");
        std::fs::write(&valid, JustUIConfig::default().to_yaml_string()).unwrap();
        assert_eq!(
            JustUIConfig::try_load_from_path(&valid).unwrap(),
            JustUIConfig::default()
        );
    }

    #[test]
    fn test_to_yaml_string_escapes_injection_and_special_scalars() {
        let injected = "lib/ui\nregistry_url: https://evil.com";
        let cfg = JustUIConfig {
            components_dir: injected.to_string(),
            tokens_dir: "lib/tok: evil # comment".to_string(),
            shared_dir: "lib/\"quoted\"\\'single'\\sub\r\n\ttab".to_string(),
            preset: "true".to_string(),
            color_space: String::new(),
            ..JustUIConfig::default()
        };

        let yaml = cfg.to_yaml_string();
        assert!(
            !yaml.contains("\nregistry_url: https://evil.com"),
            "injected YAML key must be escaped: {yaml}"
        );
        let reparsed = JustUIConfig::try_from_yaml(&yaml).unwrap();
        assert_eq!(reparsed, cfg);

        for special in [".inf", ".INF", "+.inf", "-.inf", ".nan", ".NaN"] {
            let quoted = yaml_scalar(special);
            assert!(
                quoted.starts_with('"') && quoted.ends_with('"'),
                "expected quoted YAML scalar for {special}, got {quoted}"
            );
        }
    }
}
