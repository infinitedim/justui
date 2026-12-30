//! Print registry component metadata or diagnostics for the current project.

use anyhow::Result;
use serde::{Deserialize, Serialize};

use super::inspection::{ComponentSummary, SCHEMA_VERSION, print_json};
use crate::config::JustUIConfig;
use crate::errors::{self, RegistryError};
use crate::registry::{RegistryClient, RegistryIndex};
use crate::utils::{logger, trust_store};

const CLI_VERSION: &str = env!("CARGO_PKG_VERSION");
const PUBSPEC_FILE: &str = "pubspec.yaml";

#[derive(Serialize)]
struct ComponentInfo<'a> {
    version: u8,
    component: ComponentSummary<'a>,
}

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "snake_case")]
enum FileStatus {
    Found,
    NotFound,
    ReadError,
}

impl FileStatus {
    fn label(self) -> &'static str {
        match self {
            Self::Found => "[found]",
            Self::NotFound => "[not found]",
            Self::ReadError => "[read error]",
        }
    }
}

#[derive(Serialize)]
struct Diagnostics<'a> {
    version: u8,
    cli_version: &'static str,
    config: ConfigDiagnostics<'a>,
    project: ProjectDiagnostics,
    registry: RegistryDiagnostics<'a>,
}

#[derive(Serialize)]
struct ConfigDiagnostics<'a> {
    status: FileStatus,
    file: &'static str,
    components_dir: Option<&'a str>,
    tokens_dir: Option<&'a str>,
    shared_dir: Option<&'a str>,
}

#[derive(Serialize)]
struct ProjectDiagnostics {
    status: FileStatus,
    file: &'static str,
    name: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
enum RegistryStatus {
    Ok,
    Unreachable,
}

#[derive(Serialize)]
struct RegistryDiagnostics<'a> {
    status: RegistryStatus,
    index_version: Option<&'a str>,
    component_count: Option<usize>,
}

impl<'a> From<Option<&'a RegistryIndex>> for RegistryDiagnostics<'a> {
    fn from(index: Option<&'a RegistryIndex>) -> Self {
        Self {
            status: index.map_or(RegistryStatus::Unreachable, |_| RegistryStatus::Ok),
            index_version: index.map(|index| index.version.as_str()),
            component_count: index.map(|index| index.components.len()),
        }
    }
}

/// Prints component metadata or project diagnostics in text or versioned JSON.
///
/// # Errors
/// Returns an error if config parsing fails, a custom registry is untrusted,
/// a requested component is missing, signature/integrity verification fails,
/// its registry fails to load, or JSON serialization fails. A failed diagnostic
/// network probe is reported as an unreachable registry.
pub fn run(component_name: Option<&str>, json: bool) -> Result<()> {
    let config_file = JustUIConfig::CONFIG_FILE_NAME;
    let (config_status, config_source) = read_diagnostic_file(config_file);
    let config = match (&config_status, config_source.as_deref()) {
        (FileStatus::Found, Some(content)) => JustUIConfig::try_from_yaml(content)?,
        (FileStatus::ReadError, _) if component_name.is_some() => {
            anyhow::bail!("failed to read configuration file '{config_file}'");
        }
        _ => JustUIConfig::default(),
    };
    let client = RegistryClient::new(config.registry_url.clone());

    if let Some(name) = component_name {
        trust_store::ensure_registry_trusted_for_preview(&config.registry_url)?;
        return print_component(&client, name, json);
    }

    let project = read_project();
    let index = if matches!(config_status, FileStatus::ReadError) {
        None
    } else {
        trust_store::ensure_registry_trusted_for_preview(&config.registry_url)?;
        // An offline registry is an ordinary result for this diagnostic command,
        // but integrity or signature failures (exit code 4) must never be swallowed.
        match client.fetch_index() {
            Ok(index) => Some(index),
            Err(err) if errors::exit_code_for_error(&err) == 4 => return Err(err),
            Err(_) => None,
        }
    };
    let registry = RegistryDiagnostics::from(index.as_ref());

    if json {
        let available = config_source.is_some();
        print_json(&Diagnostics {
            version: SCHEMA_VERSION,
            cli_version: CLI_VERSION,
            config: ConfigDiagnostics {
                status: config_status,
                file: config_file,
                components_dir: available.then_some(config.components_dir.as_str()),
                tokens_dir: available.then_some(config.tokens_dir.as_str()),
                shared_dir: available.then_some(config.shared_dir.as_str()),
            },
            project,
            registry,
        })
    } else {
        print_diagnostics(&config, config_status, &project, &registry);
        Ok(())
    }
}

fn read_diagnostic_file(path: &str) -> (FileStatus, Option<String>) {
    match std::fs::read_to_string(path) {
        Ok(content) => (FileStatus::Found, Some(content)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => (FileStatus::NotFound, None),
        Err(_) => (FileStatus::ReadError, None),
    }
}

fn read_project() -> ProjectDiagnostics {
    #[derive(Deserialize)]
    struct Pubspec {
        name: Option<String>,
    }

    let (status, source) = read_diagnostic_file(PUBSPEC_FILE);
    let name = source
        .and_then(|source| serde_saphyr::from_str::<Pubspec>(&source).ok())
        .and_then(|pubspec| pubspec.name);
    ProjectDiagnostics {
        status,
        file: PUBSPEC_FILE,
        name,
    }
}

fn print_component(client: &RegistryClient, name: &str, json: bool) -> Result<()> {
    let printable_name = logger::terminal_text(name);
    if !json {
        logger::info(&format!("Component info for \"{printable_name}\""));
    }
    let index = client.fetch_index()?;
    let component = index
        .components
        .iter()
        .find(|component| component.name == name)
        .ok_or_else(|| RegistryError::ComponentNotFound(printable_name.into_owned()))?;

    if json {
        print_json(&ComponentInfo {
            version: SCHEMA_VERSION,
            component: component.into(),
        })
    } else {
        logger::stdout(&format!(
            "{} ({})",
            component.name,
            logger::terminal_text(&component.description)
        ));
        logger::stdout(&format!(
            "Version: {}",
            logger::terminal_text(&component.version)
        ));
        logger::stdout(&format!(
            "Category: {}",
            logger::terminal_text(&component.category)
        ));
        Ok(())
    }
}

fn print_diagnostics(
    config: &JustUIConfig,
    config_status: FileStatus,
    project: &ProjectDiagnostics,
    registry: &RegistryDiagnostics<'_>,
) {
    fn field(label: &str, value: &str) {
        logger::stdout(&format!("  {label:<14}: {}", logger::terminal_text(value)));
    }

    logger::stdout(&format!("JustUI CLI v{CLI_VERSION}"));
    logger::stdout("");
    logger::stdout("Config");
    field(
        "File",
        &format!(
            "{} {}",
            JustUIConfig::CONFIG_FILE_NAME,
            config_status.label()
        ),
    );
    field("Components", &config.components_dir);
    field("Tokens", &config.tokens_dir);
    field("Shared", &config.shared_dir);
    field("Registry URL", &config.registry_url);
    logger::stdout("");

    logger::stdout("Project");
    field(project.file, project.status.label());
    field("Project name", project.name.as_deref().unwrap_or("-"));
    logger::stdout("");

    logger::stdout("Registry");
    let status = match registry.status {
        RegistryStatus::Ok => "OK",
        RegistryStatus::Unreachable => "Unreachable",
    };
    field("Status", status);
    field("Index version", registry.index_version.unwrap_or("-"));
    field(
        "Components",
        &registry
            .component_count
            .map_or_else(|| "-".to_string(), |count| count.to_string()),
    );
}

#[cfg(test)]
#[path = "info_tests.rs"]
mod tests;
