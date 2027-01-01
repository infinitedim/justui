//! Offline AI references for consumer Flutter projects.

mod catalog;
mod dart;
mod files;
mod render;

use crate::config::JustUIConfig;
use crate::utils::{logger, pubspec_editor};
use anyhow::{Context, Result, ensure};
use clap::Subcommand;

/// Manage AI guidance for the current application.
#[derive(Subcommand, Clone, Copy)]
pub enum AiCommand {
    /// Generate both references and rules for Cursor and Cline
    Init,
    /// Regenerate the references from installed Dart sources
    Refresh,
}

/// Marker error returned after `ai --json` has already written a JSON error envelope to stdout.
#[derive(Debug, thiserror::Error)]
#[error("command failed with exit code {0}")]
pub struct JsonErrorReported(pub i32);

/// Generate a project reference without fetching a registry or running project code.
///
/// # Errors
/// Returns an error for invalid projects, unsafe files, write failures or local edits.
pub fn run(command: AiCommand, json: bool) -> Result<()> {
    let result = generate(command);
    if json {
        match &result {
            Ok(files) => {
                super::inspection::print_json(&serde_json::json!({
                    "version": super::inspection::SCHEMA_VERSION, "files": files,
                }))?;
                return Ok(());
            }
            Err(error) => {
                let code = crate::errors::exit_code_for_error(error);
                super::inspection::print_json(&serde_json::json!({
                    "version": super::inspection::SCHEMA_VERSION,
                    "error": error.to_string(), "code": code,
                }))?;
                return Err(JsonErrorReported(code).into());
            }
        }
    }
    if let Ok(files) = &result {
        for file in files {
            logger::success(&format!("{} {}", file.status, file.path));
        }
    }
    result.map(|_| ())
}

fn generate(command: AiCommand) -> Result<Vec<files::Outcome>> {
    let path = files::path(JustUIConfig::CONFIG_FILE_NAME)?;
    let yaml = files::read(&path)?.context("run justui init before generating AI references")?;
    let doc: serde_json::Value = serde_saphyr::from_str(&yaml).context("invalid JustUI config")?;
    let map = doc
        .as_object()
        .context("expected a JustUI configuration mapping")?;
    if let Some(version) = map.get("version") {
        ensure!(
            version
                .as_u64()
                .is_some_and(|v| v <= u64::from(JustUIConfig::CURRENT_VERSION)),
            "unsupported JustUI config version"
        );
    }
    for field in [
        "components_dir",
        "tokens_dir",
        "shared_dir",
        "preset",
        "dart_target",
    ] {
        ensure!(
            map.get(field).is_none_or(serde_json::Value::is_string),
            "invalid {field} in JustUI config"
        );
    }
    if let Some(target) = map.get("dart_target") {
        ensure!(
            matches!(target.as_str(), Some("primary" | "standard")),
            "invalid dart_target"
        );
    }
    let config = JustUIConfig::try_from_yaml(&yaml)?;
    let package = pubspec_editor::get_package_name(&files::path("pubspec.yaml")?)?;
    let project = catalog::Project::load(&config, &package, true)?;
    let mut outputs = vec![
        ("llms.txt", render::compact(&project)?),
        ("llms-full.txt", render::full(&project)?),
    ];
    if matches!(command, AiCommand::Init) {
        outputs.push((".cursorrules", render::rules(&project, "Cursor")?));
        outputs.push((".clinerules", render::rules(&project, "Cline")?));
    }
    files::publish(files::prepare(outputs, false)?)
}

pub(super) fn starter(config: &JustUIConfig, package: &str) -> Result<Vec<files::Output>> {
    let project = catalog::Project::load(config, package, false)?;
    let outputs = [
        ("llms.txt", render::compact(&project)?),
        (".cursorrules", render::rules(&project, "Cursor")?),
    ];
    files::prepare(outputs, true)
}

pub(super) fn bootstrap(pending: Vec<files::Output>) -> Result<()> {
    for outcome in files::publish(pending)? {
        if outcome.status == "skipped" {
            logger::warning(&format!(
                "Preserved existing {}. Review it before running justui ai init.",
                outcome.path
            ));
        } else {
            logger::info(&format!("{} {}", outcome.status, outcome.path));
        }
    }
    Ok(())
}
