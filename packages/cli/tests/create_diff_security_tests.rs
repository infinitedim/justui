use std::fs;
use std::path::Path;

use assert_cmd::Command;
use sha2::{Digest, Sha256};
use tempfile::TempDir;

fn justui() -> Command {
    static NEXT_CONFIG_DIR: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

    let mut cmd = Command::cargo_bin("justui").expect("justui binary exists");
    cmd.env("JUSTUI_TRUST_REGISTRY", "1");
    let id = NEXT_CONFIG_DIR.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    cmd.env(
        "JUSTUI_CONFIG_DIR",
        Path::new(env!("CARGO_TARGET_TMPDIR")).join(format!(
            "justui-sec-test-config-{}-{id}",
            std::process::id()
        )),
    );
    cmd
}

fn setup_project(dir: &Path, components_dir: &str, registry_url: &str) {
    fs::write(dir.join("pubspec.yaml"), "name: sec_test_app\n").expect("write pubspec");
    fs::write(
        dir.join("justui.config.yaml"),
        format!(
            "version: 1\ncomponents_dir: {components_dir}\ntokens_dir: lib/tokens\nshared_dir: {components_dir}/shared\nregistry_url: {registry_url}\n"
        ),
    )
    .expect("write config");
}

#[test]
fn test_create_dry_run_matches_actual_snake_name_path_and_does_not_write() {
    let dir_dry = TempDir::new().expect("tempdir");
    setup_project(dir_dry.path(), "lib/ui", "https://example.com");

    let assert = justui()
        .current_dir(dir_dry.path())
        .args(["create", "--dry-run", "just_card"])
        .assert()
        .success();

    let output = assert.get_output();
    let combined = format!(
        "{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    assert!(
        combined.contains("lib/ui/just_card") || combined.contains("lib\\ui\\just_card"),
        "expected dry-run output to mention snake_name path lib/ui/just_card, got:\n{combined}"
    );
    assert!(
        !dir_dry.path().join("lib/ui/just_card").exists(),
        "dry-run must not create component directory on disk"
    );
    assert!(
        !dir_dry.path().join("lib/ui").exists(),
        "dry-run must not create components_dir on disk"
    );

    // Compare against real create
    let dir_real = TempDir::new().expect("tempdir");
    setup_project(dir_real.path(), "lib/ui", "https://example.com");
    justui()
        .current_dir(dir_real.path())
        .args(["create", "just_card"])
        .assert()
        .success();
    assert!(
        dir_real
            .path()
            .join("lib/ui/just_card/just_card.dart")
            .exists(),
        "real create should write into lib/ui/just_card"
    );
}

#[test]
fn test_create_dry_run_rejects_path_escape_and_absolute_components_dir() {
    for bad_dir in ["../outside", "lib/../../outside", "/tmp/justui_abs_escape"] {
        let dir = TempDir::new().expect("tempdir");
        setup_project(dir.path(), bad_dir, "https://example.com");

        justui()
            .current_dir(dir.path())
            .args(["create", "--dry-run", "my_widget"])
            .assert()
            .failure();
    }
}

#[cfg(unix)]
#[test]
fn test_create_dry_run_and_normal_reject_symlink_in_components_dir() {
    use std::os::unix::fs::symlink;

    for dry_run in [false, true] {
        let dir = TempDir::new().expect("tempdir");
        let outside = TempDir::new().expect("outside tempdir");
        setup_project(dir.path(), "lib/ui", "https://example.com");

        fs::create_dir_all(dir.path().join("lib")).expect("create lib");
        symlink(outside.path(), dir.path().join("lib/ui")).expect("create symlink");

        let mut args = vec!["create"];
        if dry_run {
            args.push("--dry-run");
        }
        args.push("my_widget");

        justui()
            .current_dir(dir.path())
            .args(&args)
            .assert()
            .failure();

        assert!(
            !outside.path().join("my_widget").exists(),
            "symlink target outside root must remain untouched (dry_run={dry_run})"
        );
    }
}

#[cfg(unix)]
#[test]
fn test_create_rejects_symlink_in_component_subdir_target() {
    use std::os::unix::fs::symlink;

    for dry_run in [false, true] {
        let dir = TempDir::new().expect("tempdir");
        let outside = TempDir::new().expect("outside tempdir");
        setup_project(dir.path(), "lib/ui", "https://example.com");

        fs::create_dir_all(dir.path().join("lib/ui")).expect("create lib/ui");
        symlink(outside.path(), dir.path().join("lib/ui/my_widget")).expect("create symlink");

        let mut args = vec!["create"];
        if dry_run {
            args.push("--dry-run");
        }
        args.push("my_widget");

        justui()
            .current_dir(dir.path())
            .args(&args)
            .assert()
            .failure();

        assert!(
            !outside.path().join("my_widget.dart").exists(),
            "symlink target outside root must remain untouched (dry_run={dry_run})"
        );
    }
}

#[test]
fn test_create_rejects_empty_and_traversal_component_names() {
    let dir = TempDir::new().expect("tempdir");
    setup_project(dir.path(), "lib/ui", "https://example.com");

    for bad_name in ["", "../evil", "foo/bar", "123invalid"] {
        justui()
            .current_dir(dir.path())
            .args(["create", "--dry-run", bad_name])
            .assert()
            .failure();
    }
}

fn setup_diff_registry(registry_dir: &Path, content: &str) {
    fs::create_dir_all(registry_dir.join("components/button")).expect("create registry dir");
    let mut hasher = Sha256::new();
    hasher.update(content.as_bytes());
    let hash = hex::encode(hasher.finalize());

    fs::write(
        registry_dir.join("index.json"),
        serde_json::to_string(&serde_json::json!({
            "version": "0.1.0",
            "presets": ["default"],
            "components": [{
                "name": "button",
                "version": "0.1.0",
                "description": "Button",
                "category": "primitives",
                "supportedPresets": ["default"],
                "registryDependencies": [],
                "pubDependencies": {},
                "files": {
                    "default": [{
                        "name": "just_button.dart",
                        "path": "components/button/just_button.dart",
                        "checksum": format!("sha256:{hash}")
                    }]
                }
            }]
        }))
        .expect("serialize index"),
    )
    .expect("write index");

    fs::write(
        registry_dir.join("components/button/just_button.dart"),
        content,
    )
    .expect("write button file");
}

#[cfg(unix)]
#[test]
fn test_diff_rejects_symlink_target_file() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new().expect("tempdir");
    let outside = TempDir::new().expect("outside");
    let outside_file = outside.path().join("secret.dart");
    fs::write(&outside_file, "// secret outside file\n").expect("write outside file");

    let registry_dir = dir.path().join("mock_registry");
    setup_diff_registry(&registry_dir, "class JustButton {}\n");
    setup_project(dir.path(), "lib/ui", &registry_dir.display().to_string());

    fs::create_dir_all(dir.path().join("lib/ui/button")).expect("create button dir");
    symlink(
        &outside_file,
        dir.path().join("lib/ui/button/just_button.dart"),
    )
    .expect("create symlink");

    justui()
        .current_dir(dir.path())
        .args(["diff", "button"])
        .assert()
        .failure();
}

#[cfg(unix)]
#[test]
fn test_create_dry_run_rejects_symlink_at_scaffold_file_target() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new().expect("tempdir");
    let outside = TempDir::new().expect("outside");
    let outside_file = outside.path().join("outside_theme.dart");
    fs::write(&outside_file, "// keep\n").expect("write outside");
    setup_project(dir.path(), "lib/ui", "https://example.com");

    fs::create_dir_all(dir.path().join("lib/ui/my_widget")).expect("create my_widget dir");
    symlink(
        &outside_file,
        dir.path().join("lib/ui/my_widget/my_widget_theme.dart"),
    )
    .expect("create file symlink");

    justui()
        .current_dir(dir.path())
        .args(["create", "--dry-run", "my_widget"])
        .assert()
        .failure();
}

#[cfg(unix)]
#[test]
fn test_diff_rejects_broken_symlink_target_file() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new().expect("tempdir");
    let registry_dir = dir.path().join("mock_registry");
    setup_diff_registry(&registry_dir, "class JustButton {}\n");
    setup_project(dir.path(), "lib/ui", &registry_dir.display().to_string());

    fs::create_dir_all(dir.path().join("lib/ui/button")).expect("create button dir");
    symlink(
        dir.path().join("does_not_exist.dart"),
        dir.path().join("lib/ui/button/just_button.dart"),
    )
    .expect("create dangling symlink");

    justui()
        .current_dir(dir.path())
        .args(["diff", "button"])
        .assert()
        .failure();
}

#[test]
fn test_diff_propagates_error_when_local_file_is_unreadable_directory() {
    let dir = TempDir::new().expect("tempdir");
    let registry_dir = dir.path().join("mock_registry");
    setup_diff_registry(&registry_dir, "class JustButton {}\n");
    setup_project(dir.path(), "lib/ui", &registry_dir.display().to_string());

    // Replace expected file path with a directory so read_to_string fails.
    fs::create_dir_all(dir.path().join("lib/ui/button/just_button.dart"))
        .expect("create dir at file path");

    justui()
        .current_dir(dir.path())
        .args(["diff", "button"])
        .assert()
        .failure();
}
