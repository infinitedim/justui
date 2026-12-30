//! End-to-end CLI contract tests for version, view, list, --json gating, and non-TTY exit codes.

use std::fs;
use std::path::Path;

use assert_cmd::Command;
use predicates::prelude::predicate;
use serde_json::Value;
use sha2::{Digest, Sha256};
use tempfile::TempDir;

const BUTTON_SRC_NO_NL: &str = "class JustButton { final int v = 1; }";
const NEO_BUTTON_SRC: &str = "class JustButton { final int v = 2; }\n";

fn sha256_prefixed(content: &str) -> String {
    format!("sha256:{}", hex::encode(Sha256::digest(content)))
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

fn setup_fixture() -> TempDir {
    let dir = tempfile::tempdir().expect("contract test fixture");
    let root = dir.path();
    let reg = root.join("registry");
    fs::create_dir_all(reg.join("components/button")).expect("contract test fixture");
    fs::write(
        reg.join("components/button/just_button.dart"),
        BUTTON_SRC_NO_NL,
    )
    .expect("contract test fixture");
    fs::write(
        reg.join("components/button/just_button_neo.dart"),
        NEO_BUTTON_SRC,
    )
    .expect("contract test fixture");

    let index = serde_json::json!({
        "version": "1.0.0",
        "presets": ["default", "neobrutalism"],
        "components": [{
            "name": "button",
            "version": "1.0.0",
            "description": "Interactive button component",
            "category": "Primitives",
            "internal": false,
            "supportedPresets": ["default", "neobrutalism"],
            "registryDependencies": [],
            "pubDependencies": {"intl": "^0.19.0"},
            "files": {
                "default": [{
                    "name": "just_button.dart",
                    "path": "components/button/just_button.dart",
                    "checksum": sha256_prefixed(BUTTON_SRC_NO_NL)
                }],
                "neobrutalism": [{
                    "name": "just_button.dart",
                    "path": "components/button/just_button_neo.dart",
                    "checksum": sha256_prefixed(NEO_BUTTON_SRC)
                }]
            }
        }]
    });
    fs::write(reg.join("index.json"), index.to_string()).expect("contract test fixture");
    fs::write(root.join("pubspec.yaml"), "name: contract_app\n").expect("contract test fixture");
    fs::write(
        root.join("justui.config.yaml"),
        "version: 1\ncomponents_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\nregistry_url: ./registry\n",
    )
    .expect("contract test fixture");
    dir
}

#[test]
fn version_flag_and_subcommand_report_version_offline() {
    let dir = tempfile::tempdir().unwrap();
    let expected = format!("Current JustUI CLI version: v{}", env!("CARGO_PKG_VERSION"));
    for args in [&["--version"][..], &["version"][..]] {
        cli(dir.path())
            .env("JUSTUI_OFFLINE", "1")
            .args(args)
            .assert()
            .success()
            .stdout(predicate::str::contains(&expected))
            .stderr(predicate::str::contains("JUSTUI_OFFLINE"));
    }
}

#[test]
fn global_json_rejects_unsupported_commands_with_exit_code_2() {
    let dir = setup_fixture();
    for args in [
        &["doctor", "--json"][..],
        &["init", "--json"][..],
        &["version", "--json"][..],
        &["--version", "--json"][..],
        &["--json"][..],
    ] {
        cli(dir.path())
            .args(args)
            .assert()
            .code(2)
            .stderr(predicate::str::contains("--json is not supported"))
            .stderr(predicate::str::contains("supported commands"));
    }
}

#[test]
fn view_covers_happy_raw_exact_bytes_missing_and_untrusted_exit_2() {
    let dir = setup_fixture();
    let root = dir.path();

    // Untrusted custom registry must fail with exit code 2.
    cli(root)
        .args(["view", "button"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("untrusted"));

    // Formatted happy path.
    cli(root)
        .args(["view", "button", "--trust-registry"])
        .assert()
        .success()
        .stdout(predicate::str::contains("just_button.dart"))
        .stdout(predicate::str::contains(BUTTON_SRC_NO_NL));

    // --raw preserves missing trailing newline byte-for-byte.
    let raw = cli(root)
        .args(["view", "button", "--raw", "--trust-registry"])
        .assert()
        .success();
    assert_eq!(raw.get_output().stdout, BUTTON_SRC_NO_NL.as_bytes());

    // Missing component exits 1 with RegistryError::ComponentNotFound message.
    cli(root)
        .args(["view", "does-not-exist", "--trust-registry"])
        .assert()
        .code(1)
        .stderr(predicate::str::contains("not found in registry"));

    // Missing --file exits 1 without printing the header box.
    cli(root)
        .args(["view", "button", "--file", "nope.dart", "--trust-registry"])
        .assert()
        .code(1)
        .stdout(predicate::str::is_empty())
        .stderr(predicate::str::contains("nope.dart"));
}

#[test]
fn list_covers_non_tty_category_case_insensitive_untrusted_and_json_snapshot() {
    let dir = setup_fixture();
    let root = dir.path();

    // Untrusted custom registry must fail with exit code 2.
    cli(root)
        .arg("list")
        .assert()
        .code(2)
        .stderr(predicate::str::contains("untrusted"));

    // Non-TTY table output with case-insensitive --category filter.
    cli(root)
        .args(["list", "--category", "PRIMITIVES", "--trust-registry"])
        .assert()
        .success()
        .stdout(predicate::str::contains(
            "=== JustUI Registry Components ===",
        ))
        .stdout(predicate::str::contains("button"))
        .stdout(predicate::str::contains("Not Installed"));

    // Snapshot the list --json envelope shape.
    let output = cli(root)
        .args(["list", "--json", "--trust-registry"])
        .assert()
        .success();
    let payload: Value = serde_json::from_slice(&output.get_output().stdout).unwrap();
    insta::assert_json_snapshot!("list_components", payload);
}

#[test]
fn non_tty_without_yes_exits_2_for_mutating_commands() {
    let init_dir = tempfile::tempdir().unwrap();
    fs::write(init_dir.path().join("pubspec.yaml"), "name: init_app\n").unwrap();
    cli(init_dir.path()).arg("init").assert().code(2);

    let dir = setup_fixture();
    let root = dir.path();

    cli(root)
        .args(["add", "button", "--trust-registry"])
        .assert()
        .code(2);

    cli(root).arg("create").assert().code(2);

    cli(root)
        .args(["preset", "apply", "neobrutalism", "--trust-registry"])
        .assert()
        .code(2);
}

#[test]
fn ai_json_error_writes_only_json_without_duplicate_stderr() {
    let dir = setup_fixture();
    let root = dir.path();
    fs::write(root.join("llms.txt"), "handwritten").unwrap();
    let output = cli(root)
        .args(["ai", "refresh", "--json", "-y"])
        .assert()
        .code(5);
    let parsed: Value = serde_json::from_slice(&output.get_output().stdout).unwrap();
    assert_eq!(parsed["code"], 5);
    let stderr = String::from_utf8_lossy(&output.get_output().stderr);
    assert!(
        stderr.trim().is_empty(),
        "expected empty stderr on ai --json error, got: {stderr:?}"
    );
    assert!(!stderr.contains("handwritten"));
}
