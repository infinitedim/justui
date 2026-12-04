use anyhow::Result;
use regex::Regex;
use std::sync::LazyLock;

use crate::config::JustUIConfig;
use crate::utils::env_resolver::{MaterialTarget, resolve_material_target};
use crate::utils::path_guard::{ProjectRelPath, atomic_write, safe_join};
use crate::utils::{logger, prompt};

static COMPONENT_NAME_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-zA-Z_][a-zA-Z0-9_]*$")
        .expect("invariant: component name regex literal is valid")
});

static CAMEL_BOUNDARY_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"([a-z])([A-Z])").expect("invariant: camel boundary regex literal is valid")
});

struct ScaffoldPlan {
    class_name: String,
    snake_name: String,
    dir_rel: ProjectRelPath,
    safe_target_dir: std::path::PathBuf,
}

/// Scaffolds a 4-file custom component under the configured components directory.
///
/// # Errors
/// Returns an error if the project is not initialized, config parsing fails,
/// the component name is invalid, the target path escapes the project or traverses
/// a symlink, or writing scaffold files fails.
pub fn run(
    component_name_arg: Option<String>,
    category_arg: Option<String>,
    dry_run: bool,
    auto_yes: bool,
) -> Result<()> {
    run_with_stdout(component_name_arg, category_arg, dry_run, auto_yes, |msg| {
        logger::stdout(msg);
    })
}

fn run_with_stdout(
    component_name_arg: Option<String>,
    _category_arg: Option<String>,
    dry_run: bool,
    auto_yes: bool,
    mut emit_stdout: impl FnMut(&str),
) -> Result<()> {
    let config_path = std::path::Path::new(JustUIConfig::CONFIG_FILE_NAME);
    if !config_path.exists() {
        anyhow::bail!(
            "Project not initialized. Please run \"justui init\" in the root directory first."
        );
    }

    let config = std::fs::read_to_string(config_path)
        .map(|content| JustUIConfig::from_yaml(&content))
        .map_err(|e| {
            anyhow::anyhow!("Failed to parse {}: {}", JustUIConfig::CONFIG_FILE_NAME, e)
        })?;

    let component_name = resolve_component_name(component_name_arg)?;
    let plan = build_scaffold_plan(&config, &component_name)?;

    if dry_run {
        emit_stdout(&format!(
            "[dry-run] Would scaffold component \"{}\" in {}",
            plan.class_name, plan.dir_rel
        ));
        return Ok(());
    }

    logger::info(&format!(
        "Scaffolding custom component \"{}\" in {}...",
        plan.class_name, plan.dir_rel
    ));

    let material_target = resolve_material_target(std::path::Path::new("."));
    write_scaffold_files(&plan, material_target, auto_yes, &mut emit_stdout)?;

    logger::success(&format!(
        "Scaffolded custom component \"{}\" successfully.",
        plan.class_name
    ));
    Ok(())
}

fn scaffold_file_names(snake_name: &str) -> [String; 4] {
    [
        format!("{snake_name}_style.dart"),
        format!("{snake_name}_variants.dart"),
        format!("{snake_name}_theme.dart"),
        format!("{snake_name}.dart"),
    ]
}

fn build_scaffold_plan(config: &JustUIConfig, component_name: &str) -> Result<ScaffoldPlan> {
    let snake_name = to_snake_case(component_name);
    if !COMPONENT_NAME_REGEX.is_match(&snake_name) {
        anyhow::bail!(
            "Invalid component name \"{component_name}\". \
             It must contain only letters, numbers, or underscores."
        );
    }

    let class_name = to_pascal_case(&snake_name);
    let raw_target_dir = std::path::Path::new(&config.components_dir).join(&snake_name);
    let dir_rel = ProjectRelPath::new(&raw_target_dir).map_err(|e| {
        anyhow::anyhow!(
            "Invalid target directory \"{}\": {e}",
            raw_target_dir.display()
        )
    })?;
    let safe_target_dir = safe_join(std::path::Path::new("."), &dir_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target directory \"{dir_rel}\": {e}"))?;

    for file_name in scaffold_file_names(&snake_name) {
        let file_rel = ProjectRelPath::new(dir_rel.as_path().join(&file_name))
            .map_err(|e| anyhow::anyhow!("Invalid target file \"{file_name}\": {e}"))?;
        safe_join(std::path::Path::new("."), &file_rel)
            .map_err(|e| anyhow::anyhow!("Unsafe target file \"{file_name}\": {e}"))?;
    }

    Ok(ScaffoldPlan {
        class_name,
        snake_name,
        dir_rel,
        safe_target_dir,
    })
}

fn resolve_component_name(arg: Option<String>) -> Result<String> {
    if let Some(name) = arg {
        return Ok(name);
    }
    let name = prompt::ask("Enter custom component name", "");
    if name.trim().is_empty() {
        anyhow::bail!("Component name cannot be empty.");
    }
    Ok(name)
}

fn write_scaffold_files(
    plan: &ScaffoldPlan,
    material_target: MaterialTarget,
    auto_yes: bool,
    emit_stdout: &mut impl FnMut(&str),
) -> Result<()> {
    let [style_name, variants_name, theme_name, widget_name] =
        scaffold_file_names(&plan.snake_name);
    let files_to_write = [
        (style_name, generate_style_template(&plan.class_name)),
        (variants_name, generate_variants_template(&plan.class_name)),
        (
            theme_name,
            generate_theme_template(&plan.class_name, &plan.snake_name, material_target),
        ),
        (
            widget_name,
            generate_widget_template(&plan.class_name, &plan.snake_name),
        ),
    ];

    std::fs::create_dir_all(&plan.safe_target_dir)
        .map_err(|e| anyhow::anyhow!("Failed to scaffold custom component: {e}"))?;

    for (file_name, content) in &files_to_write {
        let file_rel = ProjectRelPath::new(plan.dir_rel.as_path().join(file_name))
            .map_err(|e| anyhow::anyhow!("Invalid target file \"{file_name}\": {e}"))?;
        let path = safe_join(std::path::Path::new("."), &file_rel)
            .map_err(|e| anyhow::anyhow!("Unsafe target file \"{file_name}\": {e}"))?;

        let should_write = if path.exists() {
            if auto_yes {
                emit_stdout(&format!("[auto] Skipping {file_name} (already exists)"));
                false
            } else {
                prompt::confirm(
                    &format!("File \"{file_name}\" already exists. Overwrite?"),
                    false,
                )
            }
        } else {
            true
        };

        if should_write {
            atomic_write(&path, content)
                .map_err(|e| anyhow::anyhow!("Failed to scaffold custom component: {e}"))?;
            emit_stdout(&format!("  - Generated {file_name}"));
        } else if !auto_yes {
            emit_stdout(&format!("  - Skipped {file_name}"));
        }
    }

    Ok(())
}

fn to_snake_case(input: &str) -> String {
    CAMEL_BOUNDARY_REGEX
        .replace_all(input, "${1}_${2}")
        .replace('-', "_")
        .to_lowercase()
}

fn to_pascal_case(input: &str) -> String {
    let snake = CAMEL_BOUNDARY_REGEX
        .replace_all(input, "${1}_${2}")
        .replace('-', "_");
    snake
        .split('_')
        .map(|w| {
            if w.is_empty() {
                String::new()
            } else {
                let mut chars = w.chars();
                match chars.next() {
                    None => String::new(),
                    Some(c) => c.to_uppercase().to_string() + &chars.as_str().to_lowercase(),
                }
            }
        })
        .collect()
}

fn generate_style_template(class_name: &str) -> String {
    format!(
        "import 'package:flutter/widgets.dart';\n\
         \n\
         /// Customized per-instance visual styles for [{class_name}].\n\
         class {class_name}Style {{\n\
           /// Custom background color.\n\
           final Color? backgroundColor;\n\
         \n\
           /// Custom padding inside the container.\n\
           final EdgeInsetsGeometry? padding;\n\
         \n\
           /// Custom border radius.\n\
           final BorderRadius? borderRadius;\n\
         \n\
           /// Creates a [{class_name}Style] override.\n\
           const {class_name}Style({{\n\
             this.backgroundColor,\n\
             this.padding,\n\
             this.borderRadius,\n\
           }});\n\
         }}\n"
    )
}

fn generate_variants_template(class_name: &str) -> String {
    format!(
        "/// The visual style variants for [{class_name}].\n\
         enum {class_name}Variant {{\n\
           /// Default variant.\n\
           default_,\n\
         \n\
           /// Outline variant.\n\
           outline,\n\
         }}\n\
         \n\
         /// Sizing classifications for [{class_name}].\n\
         enum {class_name}Size {{\n\
           /// Small size.\n\
           sm,\n\
         \n\
           /// Medium size.\n\
           md,\n\
         \n\
           /// Large size.\n\
           lg,\n\
         }}\n"
    )
}

fn generate_theme_template(
    class_name: &str,
    snake_name: &str,
    material_target: crate::utils::env_resolver::MaterialTarget,
) -> String {
    let material_uri = material_target.import_uri();
    format!(
        "import '{material_uri}' show ThemeExtension;\n\
         import '{snake_name}_style.dart';\n\
         \n\
         /// Global theme configuration for [{class_name}], extending Flutter's [ThemeExtension].\n\
         class {class_name}Theme extends ThemeExtension<{class_name}Theme> {{\n\
           /// Style override for the default variant.\n\
           final {class_name}Style? defaultStyle;\n\
         \n\
           /// Style override for the outline variant.\n\
           final {class_name}Style? outlineStyle;\n\
         \n\
           /// Creates a [{class_name}Theme] configuration.\n\
           const {class_name}Theme({{\n\
             this.defaultStyle,\n\
             this.outlineStyle,\n\
           }});\n\
         \n\
           /// Default configuration for the theme.\n\
           static const defaults = {class_name}Theme();\n\
         \n\
           @override\n\
           {class_name}Theme copyWith({{\n\
             {class_name}Style? defaultStyle,\n\
             {class_name}Style? outlineStyle,\n\
           }}) {{\n\
             return {class_name}Theme(\n\
               defaultStyle: defaultStyle ?? this.defaultStyle,\n\
               outlineStyle: outlineStyle ?? this.outlineStyle,\n\
             );\n\
           }}\n\
         \n\
           @override\n\
           {class_name}Theme lerp(ThemeExtension<{class_name}Theme>? other, double t) {{\n\
             if (other is! {class_name}Theme) return this;\n\
             return t < 0.5 ? this : other;\n\
           }}\n\
         }}\n"
    )
}

fn generate_widget_template(class_name: &str, snake_name: &str) -> String {
    format!(
        "import 'package:flutter/widgets.dart';\n\
         import 'package:just_ui_core/just_ui_core.dart';\n\
         import '{snake_name}_style.dart';\n\
         import '{snake_name}_variants.dart';\n\
         import '{snake_name}_theme.dart';\n\
         \n\
         /// A custom widget [{class_name}] created following the aspect-based design conventions.\n\
         class {class_name} extends StatelessWidget {{\n\
           /// The child widget.\n\
           final Widget child;\n\
         \n\
           /// The visual style variant.\n\
           final {class_name}Variant variant;\n\
         \n\
           /// The physical size classification.\n\
           final {class_name}Size size;\n\
         \n\
           /// Per-instance style overrides.\n\
           final {class_name}Style? style;\n\
         \n\
           /// Default constructor for [{class_name}].\n\
           const {class_name}({{\n\
             super.key,\n\
             required this.child,\n\
             this.variant = .default_,\n\
             this.size = .md,\n\
             this.style,\n\
           }});\n\
         \n\
           @override\n\
           Widget build(BuildContext context) {{\n\
             // Aspect-based read of design tokens\n\
             final colors = context.justColors;\n\
             final spacing = context.justSpacing;\n\
             final radius = context.justRadius;\n\
         \n\
             // Retrieve widget theme extension from the nearest Theme ancestor if registered.\n\
             final widgetTheme = context.justThemeExtension<{class_name}Theme>() ?? {class_name}Theme.defaults;\n\
         \n\
             // Resolve base styles by variant\n\
             final baseStyle = variant == .outline ? widgetTheme.outlineStyle : widgetTheme.defaultStyle;\n\
         \n\
         {body}",
        body = generate_widget_body()
    )
}

const fn generate_widget_body() -> &'static str {
    "// Resolve sizes\n\
             double paddingH;\n\
             double paddingV;\n\
             BorderRadius defaultRadius;\n\
         \n\
             switch (size) {\n\
               case .sm:\n\
                 paddingH = spacing.sm;\n\
                 paddingV = spacing.xs;\n\
                 defaultRadius = .all(radius.sm);\n\
                 break;\n\
               case .md:\n\
                 paddingH = spacing.md;\n\
                 paddingV = spacing.sm;\n\
                 defaultRadius = .all(radius.md);\n\
                 break;\n\
               case .lg:\n\
                 paddingH = spacing.lg;\n\
                 paddingV = spacing.md;\n\
                 defaultRadius = .all(radius.lg);\n\
                 break;\n\
             }\n\
         \n\
             // Colors mapping\n\
             final Color bg = variant == .outline ? const Color(0x00000000) : colors.background;\n\
             final Color border = variant == .outline ? colors.borderDefault : const Color(0x00000000);\n\
         \n\
             // Combine overrides\n\
             final finalBg = style?.backgroundColor ?? baseStyle?.backgroundColor ?? bg;\n\
             final finalPadding = style?.padding ?? baseStyle?.padding ?? .symmetric(horizontal: paddingH, vertical: paddingV);\n\
             final finalRadius = style?.borderRadius ?? baseStyle?.borderRadius ?? defaultRadius;\n\
         \n\
             return Container(\n\
               padding: finalPadding,\n\
               decoration: BoxDecoration(\n\
                 color: finalBg,\n\
                 borderRadius: finalRadius,\n\
                 border: border != const Color(0x00000000) ? .all(color: border, width: 1.0) : null,\n\
               ),\n\
               child: child,\n\
             );\n\
           }\n\
         }\n"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_create_case_conversion_helpers() {
        assert_eq!(to_snake_case("CustomButton"), "custom_button");
        assert_eq!(to_snake_case("custom-card"), "custom_card");
        assert_eq!(to_snake_case("my_widget"), "my_widget");

        assert_eq!(to_pascal_case("custom_button"), "CustomButton");
        assert_eq!(to_pascal_case("custom-card"), "CustomCard");
        assert_eq!(to_pascal_case("my_widget"), "MyWidget");
    }

    #[test]
    fn test_create_run_execution() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        // 1. Uninitialized -> returns Err
        assert!(run(None, None, false, false).is_err());

        // 2. Initialized -> creates component files
        std::fs::write("pubspec.yaml", "name: test_app").unwrap();
        std::fs::write(
            "justui.config.yaml",
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        assert!(run(Some("my_widget".to_string()), None, false, true).is_ok());
        let theme_src = std::fs::read_to_string("lib/ui/my_widget/my_widget_theme.dart").unwrap();
        assert!(theme_src.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
        assert!(!theme_src.contains("import 'package:flutter/material.dart';"));
        let widget_src = std::fs::read_to_string("lib/ui/my_widget/my_widget.dart").unwrap();
        assert!(!widget_src.contains("final theme = context.justTheme;"));
        assert!(widget_src.contains("context.justThemeExtension<MyWidgetTheme>()"));

        // Non-interactive / empty prompt returns Err (Finding #10)
        assert!(run(None, None, false, false).is_err());
    }

    #[test]
    fn test_create_templates_scope_material_and_omit_unused_locals() {
        let theme_tpl = generate_theme_template(
            "CustomCard",
            "custom_card",
            crate::utils::env_resolver::MaterialTarget::FlutterMaterial,
        );
        assert!(theme_tpl.contains("import 'package:flutter/material.dart' show ThemeExtension;"));
        assert!(!theme_tpl.contains("import 'package:flutter/material.dart';"));

        let theme_mui_tpl = generate_theme_template(
            "CustomCard",
            "custom_card",
            crate::utils::env_resolver::MaterialTarget::MaterialUi,
        );
        assert!(
            theme_mui_tpl
                .contains("import 'package:material_ui/material_ui.dart' show ThemeExtension;")
        );

        let widget_tpl = generate_widget_template("CustomCard", "custom_card");
        assert!(!widget_tpl.contains("final theme = context.justTheme;"));
        assert!(widget_tpl.contains("context.justThemeExtension<CustomCardTheme>()"));
    }

    #[test]
    fn test_create_adapts_material_import_to_project() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        std::fs::write(
            "justui.config.yaml",
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        // 1. Flutter 3.50 + material_ui in dependencies -> uses package:material_ui/material_ui.dart
        std::fs::write(
            "pubspec.yaml",
            "name: test_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n  material_ui: ^1.11.0\n",
        )
        .unwrap();
        assert!(run(Some("modern_widget".to_string()), None, false, true).is_ok());
        let modern_theme =
            std::fs::read_to_string("lib/ui/modern_widget/modern_widget_theme.dart").unwrap();
        assert!(
            modern_theme
                .contains("import 'package:material_ui/material_ui.dart' show ThemeExtension;")
        );

        // 2. Flutter 3.50 WITHOUT material_ui in dependencies -> uses package:flutter/material.dart
        std::fs::write(
            "pubspec.yaml",
            "name: test_app\nenvironment:\n  flutter: '>=3.50.0'\ndependencies:\n  flutter:\n    sdk: flutter\n",
        )
        .unwrap();
        assert!(run(Some("fallback_widget".to_string()), None, false, true).is_ok());
        let fallback_theme =
            std::fs::read_to_string("lib/ui/fallback_widget/fallback_widget_theme.dart").unwrap();
        assert!(
            fallback_theme.contains("import 'package:flutter/material.dart' show ThemeExtension;")
        );
    }

    #[test]
    fn test_create_rejects_path_escape() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let project_dir = temp_dir.path().join("project");
        std::fs::create_dir_all(&project_dir).unwrap();
        let _guard = crate::utils::set_dir(&project_dir);

        std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
        std::fs::write(
            JustUIConfig::CONFIG_FILE_NAME,
            "components_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        let res = run(Some("my_widget".to_string()), None, false, true);
        assert!(
            res.is_err(),
            "create must reject path escape in components_dir"
        );
        assert!(
            !temp_dir.path().join("outside").exists(),
            "escaped directory must not be created"
        );
    }

    #[test]
    fn test_create_dry_run_rejects_path_escape() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let project_dir = temp_dir.path().join("project");
        std::fs::create_dir_all(&project_dir).unwrap();
        let _guard = crate::utils::set_dir(&project_dir);

        std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
        std::fs::write(
            JustUIConfig::CONFIG_FILE_NAME,
            "components_dir: ../outside\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        let res = run(Some("my_widget".to_string()), None, true, true);
        assert!(
            res.is_err(),
            "create --dry-run must reject path escape in components_dir"
        );
        assert!(
            !temp_dir.path().join("outside").exists(),
            "escaped directory must not be created"
        );
    }

    #[cfg(unix)]
    #[test]
    fn test_create_rejects_symlink_in_components_dir() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let project_dir = temp_dir.path().join("project");
        let outside_dir = temp_dir.path().join("outside");
        std::fs::create_dir_all(project_dir.join("lib")).unwrap();
        std::fs::create_dir_all(&outside_dir).unwrap();
        std::os::unix::fs::symlink(&outside_dir, project_dir.join("lib/ui")).unwrap();
        let _guard = crate::utils::set_dir(&project_dir);

        std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
        std::fs::write(
            JustUIConfig::CONFIG_FILE_NAME,
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        let dry_res = run(Some("my_widget".to_string()), None, true, true);
        assert!(
            dry_res.is_err(),
            "create --dry-run must reject symlink in components_dir"
        );

        let write_res = run(Some("my_widget".to_string()), None, false, true);
        assert!(
            write_res.is_err(),
            "create must reject symlink in components_dir"
        );
        assert!(
            !outside_dir.join("my_widget").exists(),
            "files must not be written through symlink target"
        );
    }

    #[test]
    fn test_create_dry_run_uses_target_dir_and_does_not_write() {
        let _lock = crate::utils::lock_test_mutex();
        let temp_dir = tempfile::tempdir().unwrap();
        let _guard = crate::utils::set_dir(temp_dir.path());

        std::fs::write("pubspec.yaml", "name: test_app\n").unwrap();
        std::fs::write(
            JustUIConfig::CONFIG_FILE_NAME,
            "components_dir: lib/ui\ntokens_dir: lib/tokens\nshared_dir: lib/ui/shared\npreset: default\n",
        )
        .unwrap();

        let mut outputs = Vec::new();
        let res = run_with_stdout(
            Some("just_card".to_string()),
            None,
            true,
            true,
            &mut |msg: &str| outputs.push(msg.to_string()),
        );
        assert!(res.is_ok(), "dry-run should succeed: {res:?}");
        let expected_just_card = std::path::Path::new("lib").join("ui").join("just_card");
        let stripped_card = std::path::Path::new("lib").join("ui").join("card");
        assert_eq!(outputs.len(), 1);
        assert!(
            outputs[0].contains(&expected_just_card.display().to_string()),
            "dry-run must report snake_name target dir ({}), got: {}",
            expected_just_card.display(),
            outputs[0]
        );
        assert!(
            !outputs[0].contains(&stripped_card.display().to_string()),
            "dry-run must not strip just_ prefix, got: {}",
            outputs[0]
        );
        assert!(!expected_just_card.exists());
        assert!(!stripped_card.exists());

        let mut my_widget_outputs = Vec::new();
        assert!(
            run_with_stdout(
                Some("my_widget".to_string()),
                None,
                true,
                true,
                &mut |msg: &str| my_widget_outputs.push(msg.to_string()),
            )
            .is_ok()
        );
        let expected_my_widget = std::path::Path::new("lib").join("ui").join("my_widget");
        assert!(my_widget_outputs[0].contains(&expected_my_widget.display().to_string()));
        assert!(!expected_my_widget.exists());
    }
}
