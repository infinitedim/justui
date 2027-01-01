//! Regression tests for inspection JSON, terminal output, and preview trust.

use std::fs;
use std::path::Path;

use assert_cmd::Command;
use predicates::prelude::{PredicateBooleanExt, predicate};
use serde_json::Value;
use sha2::{Digest, Sha256};
use tempfile::TempDir;

const SOURCE: &str = "class JustButton {\n\tfinal int value = 1;\n}\n";
const REGISTRY: &str = "./registry";

fn configure(project: &Path, registry: &str) -> std::io::Result<()> {
    fs::write(project.join("pubspec.yaml"), "name: fixture_app\n")?;
    fs::write(
        project.join("justui.config.yaml"),
        format!("components_dir: lib/ui\nregistry_url: {registry}\n"),
    )
}

fn fixture() -> std::io::Result<TempDir> {
    let dir = tempfile::tempdir()?;
    configure(dir.path(), REGISTRY)?;
    let registry = dir.path().join("registry");
    fs::create_dir_all(registry.join("components"))?;
    fs::write(registry.join("components/button.dart"), SOURCE)?;
    let checksum = format!("sha256:{}", hex::encode(Sha256::digest(SOURCE)));
    let index = serde_json::json!({
        "version": "1.0.0",
        "presets": ["default"],
        "components": [
            {"name": "input", "description": "Includes button actions", "version": "1.0.0",
             "category": "forms"},
            {"name": "button", "description": "A button", "version": "1.2.0",
             "category": "controls", "supportedPresets": ["default"],
             "files": {"default": [{"name": "button.dart", "path": "components/button.dart",
             "checksum": checksum}]}}
        ]
    });
    fs::write(registry.join("index.json"), index.to_string())?;
    Ok(dir)
}

fn cli(project: &Path) -> Command {
    let mut cmd = Command::new(assert_cmd::cargo::cargo_bin!("justui"));
    cmd.current_dir(project)
        .env("JUSTUI_CONFIG_DIR", project.join("user-config"))
        .env_remove("JUSTUI_TRUST_REGISTRY")
        .env_remove("JUSTUI_FORCE_INTERACTIVE")
        .env_remove("NO_COLOR")
        .env_remove("CLICOLOR_FORCE");
    cmd
}

fn json_trusted(project: &Path, args: &[&str]) -> serde_json::Result<Value> {
    let asserted = cli(project)
        .args(args)
        .args(["--json", "--trust-registry"])
        .assert()
        .success();
    serde_json::from_slice(&asserted.get_output().stdout)
}

#[test]
fn search_json_reports_ordered_component_summaries_and_empty_matches() {
    let dir = fixture().unwrap();
    insta::assert_json_snapshot!(
        "search_components",
        json_trusted(dir.path(), &["search", "button"]).unwrap()
    );
    insta::assert_json_snapshot!(
        "search_empty",
        json_trusted(dir.path(), &["search", "button", "--category", "missing"]).unwrap()
    );
}

#[test]
fn info_json_reports_component_and_project_diagnostics() {
    let dir = fixture().unwrap();
    insta::assert_json_snapshot!(
        "info_component",
        json_trusted(dir.path(), &["info", "button"]).unwrap()
    );
    let mut diagnostics = json_trusted(dir.path(), &["info"]).unwrap();
    assert_eq!(diagnostics["cli_version"], env!("CARGO_PKG_VERSION"));
    diagnostics["cli_version"] = Value::String("[CLI version]".to_string());
    insta::assert_json_snapshot!("info_diagnostics", diagnostics);
}

#[test]
fn info_json_reports_missing_config_and_unreachable_registry() {
    let dir = tempfile::tempdir().unwrap();
    let asserted = cli(dir.path())
        .env("JUSTUI_OFFLINE", "1")
        .args(["info", "--json"])
        .assert()
        .success();
    let mut diagnostics: Value = serde_json::from_slice(&asserted.get_output().stdout).unwrap();
    assert_eq!(diagnostics["cli_version"], env!("CARGO_PKG_VERSION"));
    diagnostics["cli_version"] = Value::String("[CLI version]".to_string());
    insta::assert_json_snapshot!("info_unavailable", diagnostics);
}

#[tokio::test]
async fn fetch_failure_and_missing_component_are_distinct() {
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let dir = fixture().unwrap();
    for name in ["missing", "checksum"] {
        cli(dir.path())
            .args(["info", name, "--json", "--trust-registry"])
            .assert()
            .code(1)
            .stdout(predicate::str::is_empty())
            .stderr(predicate::str::contains("not found in registry"));
    }

    fs::write(dir.path().join("registry/index.json.sig"), "").unwrap();
    for args in [
        ["info", "button", "--json", "--trust-registry"],
        ["search", "button", "--json", "--trust-registry"],
    ] {
        cli(dir.path())
            .args(args)
            .assert()
            .code(4)
            .stdout(predicate::str::is_empty())
            .stderr(predicate::str::contains("signature"));
    }

    configure(dir.path(), "./conflict-registry").unwrap();
    for args in [
        ["info", "button", "--json", "--trust-registry"],
        ["search", "button", "--json", "--trust-registry"],
    ] {
        cli(dir.path())
            .args(args)
            .assert()
            .code(1)
            .stdout(predicate::str::is_empty())
            .stderr(predicate::str::contains("conflict-registry"));
    }

    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/index.json"))
        .respond_with(ResponseTemplate::new(404))
        .expect(2)
        .mount(&server)
        .await;
    configure(dir.path(), &server.uri()).unwrap();
    for args in [
        ["info", "button", "--json", "--trust-registry"],
        ["search", "button", "--json", "--trust-registry"],
    ] {
        cli(dir.path())
            .env_remove("JUSTUI_OFFLINE")
            .args(args)
            .assert()
            .code(3)
            .stdout(predicate::str::is_empty())
            .stderr(predicate::str::contains("registry"));
    }
}

#[test]
fn search_and_diff_respect_stdout_color_settings() {
    let dir = fixture().unwrap();
    let local = dir.path().join("lib/ui/button");
    fs::create_dir_all(&local).unwrap();
    fs::write(local.join("button.dart"), "class LocalButton {}\n").unwrap();

    for args in [
        &["search", "button"][..],
        &["diff", "button"][..],
        &["diff", "button", "-v"][..],
    ] {
        cli(dir.path())
            .args(args)
            .arg("--trust-registry")
            .assert()
            .success()
            .stdout(predicate::str::contains('\u{1b}').not());
        cli(dir.path())
            .env("CLICOLOR_FORCE", "1")
            .args(args)
            .arg("--trust-registry")
            .assert()
            .success()
            .stdout(predicate::str::contains('\u{1b}'));
        cli(dir.path())
            .env("CLICOLOR_FORCE", "1")
            .args(args)
            .args(["--trust-registry", "--no-color"])
            .assert()
            .success()
            .stdout(predicate::str::contains('\u{1b}').not());
        cli(dir.path())
            .env("NO_COLOR", "1")
            .env("CLICOLOR_FORCE", "1")
            .args(args)
            .arg("--trust-registry")
            .assert()
            .success()
            .stdout(predicate::str::contains('\u{1b}').not());
    }
}

#[test]
fn renders_control_whitespace_before_terminal_formatting() {
    let dir = fixture().unwrap();
    let index_path = dir.path().join("registry/index.json");
    let mut index: Value = serde_json::from_slice(&fs::read(&index_path).unwrap()).unwrap();
    index["components"][1]["description"] = Value::String("First line\nSecond line".to_string());
    fs::write(index_path, index.to_string()).unwrap();

    cli(dir.path())
        .args(["search", "button", "--trust-registry"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r"First line\nSecond line"));
    assert_eq!(
        json_trusted(dir.path(), &["search", "button"]).unwrap()["components"][0]["description"],
        "First line\nSecond line"
    );

    let local = dir.path().join("lib/ui/button");
    let content = "\tclass LocalButton {}\n";
    fs::create_dir_all(&local).unwrap();
    let local_file = local.join("button.dart");
    fs::write(&local_file, content).unwrap();
    for verbose in [false, true] {
        let mut cmd = cli(dir.path());
        cmd.args(["diff", "button", "--trust-registry"]);
        if verbose {
            cmd.arg("-v");
        }
        cmd.assert()
            .success()
            .stdout(predicate::str::contains(r"\tclass LocalButton {}"));
    }
    assert_eq!(fs::read_to_string(local_file).unwrap(), content);
}

#[test]
fn add_previews_do_not_persist_trust() {
    let dir = fixture().unwrap();
    let trust_dir = dir.path().join("user-config");
    let trust_file = trust_dir.join("trusted_registries.json");

    cli(dir.path())
        .args(["add", "button", "--dry-run", "--trust-registry"])
        .assert()
        .success();
    assert!(!trust_dir.exists());

    cli(dir.path())
        .env("JUSTUI_FORCE_INTERACTIVE", "1")
        .write_stdin("y\n")
        .args(["add", "button", "--diff"])
        .assert()
        .success()
        .stderr(predicate::str::contains("for this preview?"));
    assert!(!trust_dir.exists());

    fs::create_dir(&trust_dir).unwrap();
    let existing = b"{\"version\":1,\"trusted_registries\":[\"./other-registry\"]}\n";
    fs::write(&trust_file, existing).unwrap();
    cli(dir.path())
        .env("JUSTUI_TRUST_REGISTRY", "1")
        .args(["add", "button", "--show-diff"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r"+ \tfinal int value = 1;"));
    assert_eq!(fs::read(&trust_file).unwrap(), existing);
    assert_eq!(
        fs::read_to_string(dir.path().join("registry/components/button.dart")).unwrap(),
        SOURCE
    );
    assert!(!dir.path().join("lib").exists());

    // Removing the index distinguishes a refusal before fetch from a read failure.
    fs::remove_file(dir.path().join("registry/index.json")).unwrap();
    for flag in ["--dry-run", "--diff", "--show-diff"] {
        cli(dir.path())
            .args(["add", "button", flag, "-y"])
            .assert()
            .code(2)
            .stderr(predicate::str::contains("requires confirmation"));
    }
    assert_eq!(fs::read(trust_file).unwrap(), existing);
}
