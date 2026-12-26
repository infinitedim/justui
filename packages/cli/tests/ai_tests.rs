//! End-to-end contracts for project-local AI guidance. No registry or editor required.

use assert_cmd::Command;
use std::fs;
use std::path::Path;
use tempfile::TempDir;

fn cli(root: &Path) -> Command {
    let mut command = Command::cargo_bin("justui").expect("AI test fixture");
    command.current_dir(root).env("JUSTUI_NON_INTERACTIVE", "1");
    command
}

fn project() -> TempDir {
    let dir = TempDir::new().expect("AI test fixture");
    fs::write(dir.path().join("pubspec.yaml"), "name: demo_app\n").expect("AI test fixture");
    fs::write(
        dir.path().join("justui.config.yaml"),
        "version: 1\ncomponents_dir: lib/ui\npreset: neobrutalism\n",
    )
    .expect("AI test fixture");
    dir
}

#[test]
fn setup_preserves_team_rules() {
    let dir = project();
    let root = dir.path();
    fs::remove_file(root.join("justui.config.yaml")).expect("AI test fixture");
    fs::write(root.join(".cursorrules"), "Team conventions").expect("AI test fixture");
    cli(root)
        .args(["init", "-y", "--no-font"])
        .assert()
        .success();
    assert!(root.join("llms.txt").is_file());
    assert_eq!(
        fs::read_to_string(root.join(".cursorrules")).expect("AI test fixture"),
        "Team conventions"
    );
    assert!(!root.join("llms-full.txt").exists());
}

#[test]
fn init_and_refresh_are_offline_and_project_specific() {
    let dir = project();
    let root = dir.path();
    let output = cli(root).args(["ai", "init", "--json"]).assert().success();
    let report: serde_json::Value =
        serde_json::from_slice(&output.get_output().stdout).expect("AI test fixture");
    assert_eq!(report["version"], 1);
    assert_eq!(
        report["files"].as_array().expect("AI test fixture").len(),
        4
    );
    for file in ["llms.txt", "llms-full.txt", ".cursorrules", ".clinerules"] {
        let body = fs::read_to_string(root.join(file)).expect("AI test fixture");
        assert!(body.contains("package:demo_app/"), "{file}");
        assert!(!body.contains("package:just_ui/"));
    }
    let compact = fs::read_to_string(root.join("llms.txt")).expect("AI test fixture");
    assert!(compact.len() < 6000);
    let full = fs::read_to_string(root.join("llms-full.txt")).expect("AI test fixture");
    for item in [
        "JustButton.primary(",
        "JustButtonVariant",
        "JustCard",
        "JustInput",
        "JustThemeData.fromSeed(",
        "resolveShadow(",
        "textPrimary",
        "neobrutalism",
    ] {
        assert!(full.contains(item), "missing {item}");
    }
    let button = root.join("lib/ui/button");
    fs::create_dir_all(&button).expect("AI test fixture");
    fs::write(
        button.join("just_button.dart"),
        r"
        // Do not copy this comment
        class JustButton {
          final String caption;
          const JustButton({required this.caption});
        }
    ",
    )
    .expect("AI test fixture");
    cli(root).args(["ai", "refresh"]).assert().success();
    let updated = fs::read_to_string(root.join("llms-full.txt")).expect("AI test fixture");
    assert!(updated.contains("package:demo_app/ui/button/just_button.dart"));
    assert!(updated.contains("required String caption"));
    assert!(!updated.contains("JustButton.primary("));
    assert!(!updated.contains("Do not copy"));
    cli(root).args(["ai", "refresh"]).assert().success();
    assert_eq!(
        updated,
        fs::read_to_string(root.join("llms-full.txt")).expect("AI test fixture")
    );
    fs::remove_dir_all(button).expect("AI test fixture");
    cli(root).args(["ai", "refresh"]).assert().success();
    assert_eq!(
        full,
        fs::read_to_string(root.join("llms-full.txt")).expect("AI test fixture")
    );
}

#[test]
fn conflicts_do_not_overwrite_existing_or_create_unrelated_files() {
    let dir = project();
    let root = dir.path();
    fs::write(root.join(".clinerules"), "handwritten").expect("AI test fixture");
    cli(root).args(["ai", "init", "-y"]).assert().code(5);
    assert!(!root.join("llms.txt").exists());
    assert_eq!(
        fs::read_to_string(root.join(".clinerules")).expect("AI test fixture"),
        "handwritten"
    );
    fs::remove_file(root.join(".clinerules")).expect("AI test fixture");
    cli(root).args(["ai", "init"]).assert().success();
    let file = root.join("llms-full.txt");
    let edited = fs::read_to_string(&file).expect("AI test fixture") + "extra\n";
    fs::write(&file, &edited).expect("AI test fixture");
    cli(root).args(["ai", "refresh"]).assert().code(5);
    assert_eq!(fs::read_to_string(file).expect("AI test fixture"), edited);
}

#[test]
fn requires_a_valid_project() {
    let dir = project();
    for yaml in ["[invalid", "version: 500", "components_dir: ../other"] {
        fs::write(dir.path().join("justui.config.yaml"), yaml).expect("AI test fixture");
        cli(dir.path()).args(["ai", "init"]).assert().failure();
        assert!(!dir.path().join("llms.txt").exists());
    }
}

#[cfg(unix)]
#[test]
fn rejects_links_in_source_and_destinations() {
    let dir = project();
    let outside = TempDir::new().expect("AI test fixture");
    let root = dir.path();
    std::os::unix::fs::symlink(outside.path(), root.join("lib")).expect("AI test fixture");
    cli(root).args(["ai", "init"]).assert().failure();
    fs::remove_file(root.join("lib")).expect("AI test fixture");
    let target = outside.path().join("doc");
    std::os::unix::fs::symlink(&target, root.join("llms.txt")).expect("AI test fixture");
    cli(root).args(["ai", "refresh"]).assert().failure();
    assert!(!target.exists());
}

#[test]
fn custom_widget_redacts_comments_strings_and_nested_expressions() {
    let dir = project();
    let root = dir.path();
    let widget = root.join("lib/ui/summary_card");
    fs::create_dir_all(&widget).expect("AI test fixture");
    fs::write(
        widget.join("summary_card.dart"),
        r#"
class SummaryCard {
  const SummaryCard({
    required this.data,
    this.caption = r'local\',
    this.hint = "prefix ${lookup("private_text")} more_private",
    this.lines = 2,
  });
  final Map<String, List<int>> data;
  final String caption;
  final String hint;
  final int lines;
  // factory SummaryCard.fake() => ...
  Widget build() {
    return SummaryCard(data: {});
  }
}
enum Layout { left(1), right(2); const Layout(int index); }
"#,
    )
    .expect("AI test fixture");
    cli(root).args(["ai", "init"]).assert().success();
    let full = fs::read_to_string(root.join("llms-full.txt")).expect("AI test fixture");
    assert!(full.contains("required Map<String, List<int>> data"));
    assert!(full.contains("int lines = 2"));
    assert!(full.contains("enum Layout { left, right }"));
    assert!(!full.contains("private_text"));
    assert!(!full.contains("more_private"));
    assert!(!full.contains("SummaryCard.fake"));
    assert_eq!(full.matches("SummaryCard(").count(), 1);
}

#[test]
fn refresh_keeps_editor_rules_out_of_its_write_set() {
    let dir = project();
    let root = dir.path();
    fs::write(root.join(".cursorrules"), "team").expect("AI test fixture");
    cli(root)
        .args(["ai", "refresh", "--json"])
        .assert()
        .success();
    assert!(root.join("llms.txt").is_file());
    assert!(!root.join(".clinerules").exists());
    assert_eq!(
        fs::read_to_string(root.join(".cursorrules")).expect("AI test fixture"),
        "team"
    );
}

#[test]
fn setup_in_new_project_creates_only_starter_guidance() {
    let dir = TempDir::new().expect("AI test fixture");
    let root = dir.path();
    fs::write(root.join("pubspec.yaml"), "name: starter").expect("AI test fixture");
    cli(root)
        .args(["init", "-y", "--no-font"])
        .assert()
        .success();
    assert!(root.join("llms.txt").is_file());
    assert!(root.join(".cursorrules").is_file());
    assert!(!root.join(".clinerules").exists());
    assert!(!root.join("llms-full.txt").exists());
}

#[cfg(unix)]
#[test]
fn init_checks_project_links_before_writing_the_config() {
    for target in ["pubspec.yaml", "llms.txt", ".cursorrules"] {
        let dir = TempDir::new().expect("project");
        let outside = TempDir::new().expect("outside");
        let root = dir.path();
        let file = outside.path().join("document");
        fs::write(&file, "name: example\n").expect("project metadata");
        if target != "pubspec.yaml" {
            fs::write(root.join("pubspec.yaml"), "name: demo\n").expect("fixture");
        }
        std::os::unix::fs::symlink(&file, root.join(target)).expect("fixture link");
        cli(root)
            .args(["init", "-y", "--no-font"])
            .assert()
            .failure();
        assert!(!root.join("justui.config.yaml").exists());
        assert_eq!(
            fs::read_to_string(file).expect("original file"),
            "name: example\n"
        );
    }
}

#[test]
fn json_reports_conflicts_and_unchanged_outputs() {
    let dir = project();
    let root = dir.path();
    cli(root).args(["ai", "init"]).assert().success();
    let unchanged = cli(root).args(["ai", "init", "--json"]).assert().success();
    let json: serde_json::Value =
        serde_json::from_slice(&unchanged.get_output().stdout).expect("report");
    assert!(
        json["files"]
            .as_array()
            .expect("file array")
            .iter()
            .all(|entry| entry["status"] == "unchanged")
    );
    fs::write(root.join("llms.txt"), "handwritten").expect("fixture");
    let conflict = cli(root)
        .args(["ai", "refresh", "--json", "-y"])
        .assert()
        .code(5);
    let error: serde_json::Value =
        serde_json::from_slice(&conflict.get_output().stdout).expect("error report");
    insta::assert_json_snapshot!("ai_conflict", error);
    insta::assert_json_snapshot!("ai_unchanged", json);
    assert_eq!(error["code"], 5);
    assert_eq!(
        fs::read_to_string(root.join("llms.txt")).expect("local file"),
        "handwritten"
    );
}

#[test]
fn reference_includes_styles_annotations_and_callable_apis() {
    let dir = project();
    let root = dir.path();
    cli(root).args(["ai", "init"]).assert().success();
    let full = fs::read_to_string(root.join("llms-full.txt")).expect("full reference");
    for symbol in [
        "resolveJustButtonColors(",
        "resolveJustButtonBaseShadows(",
        "JustBadgeStyle(",
        "showJustDatePicker(",
        "showJustTimePicker(",
        "showJustBottomSheet<T>(",
        "JustDialogController.show<T>(",
        "JustToastController.show(",
        "dayBuilder",
        "headerBuilder",
    ] {
        assert!(full.contains(symbol), "missing {symbol}");
    }
    assert!(!full.contains("Deprecatedsuccess"));
    assert!(!full.contains("this.dayBuilder"));
    assert!(!full.contains("this.headerBuilder"));
    let card = root.join("lib/ui/notice");
    fs::create_dir_all(&card).expect("widget");
    fs::write(
        card.join("notice.dart"),
        r"
class const NoticeStyle({required final double width});
class const Notice({required final NoticeStyle style});
enum Mode { normal, @Deprecated('old') legacy, future }
Future<T?> showNotice<T>({required T content}) async => content;
class NoticeController {
  void show({required String message}) {}
}
",
    )
    .expect("custom API");
    cli(root).args(["ai", "refresh"]).assert().success();
    let actual = fs::read_to_string(root.join("llms-full.txt")).expect("local reference");
    for symbol in [
        "NoticeStyle({required double width})",
        "Notice({required NoticeStyle style})",
        "enum Mode { normal, legacy, future }",
        "showNotice<T>({required T content})",
        "NoticeController.show(",
    ] {
        assert!(actual.contains(symbol), "missing {symbol}");
    }
}

#[test]
fn incompatible_button_omits_the_example_even_if_other_classes_match() {
    let dir = project();
    let root = dir.path();
    let button = root.join("lib/ui/button");
    fs::create_dir_all(&button).expect("button dir");
    fs::write(
        button.join("just_button_variants.dart"),
        "enum JustButtonVariant { primary }\nenum JustButtonSize { md }\n",
    )
    .expect("variants");
    for api in [
        "required String label, required bool onPressed, JustButtonVariant variant, JustButtonSize size",
        "required String label, required VoidCallback? onPressed, JustButtonVariant variantOverride, JustButtonSize size",
        "required String label, required VoidCallback? onPressed",
    ] {
        fs::write(
            button.join("just_button.dart"),
            format!("class const JustButton({{{api}}});"),
        )
        .expect("button");
        cli(root).args(["ai", "refresh"]).assert().success();
        let compact = fs::read_to_string(root.join("llms.txt")).expect("compact reference");
        assert!(!compact.contains("child: JustButton("));
    }
}
