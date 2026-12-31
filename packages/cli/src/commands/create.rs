use anyhow::Result;
use regex::Regex;
use std::sync::LazyLock;

use crate::config::JustUIConfig;
use crate::utils::env_resolver::{DartTarget, MaterialTarget, resolve_material_target};
use crate::utils::path_guard::{ProjectRelPath, atomic_write, safe_join};
use crate::utils::{logger, prompt};

static COMPONENT_NAME_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-zA-Z_][a-zA-Z0-9_]*$")
        .expect("invariant: component name regex literal is valid")
});

static ACRONYM_BOUNDARY_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"([A-Z]+)([A-Z][a-z])").expect("invariant: acronym boundary regex literal is valid")
});

static CAMEL_BOUNDARY_REGEX: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"([a-z0-9])([A-Z])").expect("invariant: camel boundary regex literal is valid")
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
pub fn run(component_name_arg: Option<String>, dry_run: bool, auto_yes: bool) -> Result<()> {
    run_with_stdout(component_name_arg, dry_run, auto_yes, |msg| {
        logger::stdout(msg);
    })
}

fn run_with_stdout(
    component_name_arg: Option<String>,
    dry_run: bool,
    auto_yes: bool,
    mut emit_stdout: impl FnMut(&str),
) -> Result<()> {
    let config_path = std::path::Path::new(JustUIConfig::CONFIG_FILE_NAME);
    let config = match JustUIConfig::try_load_from_path(config_path) {
        Ok(cfg) => cfg,
        Err(crate::errors::ConfigError::NotFound(_)) => {
            anyhow::bail!(
                "Project not initialized. Please run \"justui init\" in the root directory first."
            );
        }
        Err(err) => {
            return Err(anyhow::Error::new(err)
                .context(format!("loading {}", JustUIConfig::CONFIG_FILE_NAME)));
        }
    };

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
    let (core_import_uri, warning) = resolve_core_import_uri(std::path::Path::new("."));
    if let Some(msg) = warning {
        logger::warning(&msg);
    }
    write_scaffold_files(
        &plan,
        material_target,
        config.dart_target,
        &core_import_uri,
        auto_yes,
        &mut emit_stdout,
    )?;

    logger::success(&format!(
        "Scaffolded custom component \"{}\" successfully.",
        plan.class_name
    ));
    logger::hint(&theme_registration_hint(&plan.snake_name, &plan.class_name));
    Ok(())
}

fn theme_registration_hint(snake_name: &str, class_name: &str) -> String {
    format!(
        "register {snake_name}_theme.dart ({class_name}Theme.defaults) in your theme extensions"
    )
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
    let base_dir_rel = ProjectRelPath::new(&config.components_dir).map_err(|e| {
        anyhow::anyhow!(
            "Invalid target directory \"{}\": {e}",
            config.components_dir
        )
    })?;
    let dir_rel = base_dir_rel.join_segment(&snake_name).map_err(|e| {
        anyhow::anyhow!(
            "Invalid target directory \"{}/{snake_name}\": {e}",
            config.components_dir
        )
    })?;
    let safe_target_dir = safe_join(std::path::Path::new("."), &dir_rel)
        .map_err(|e| anyhow::anyhow!("Unsafe target directory \"{dir_rel}\": {e}"))?;

    for file_name in scaffold_file_names(&snake_name) {
        let file_rel = dir_rel
            .join_segment(&file_name)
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
    if !prompt::is_interactive() {
        logger::hint("pass a component name, e.g. justui create my_card");
        return Err(anyhow::Error::new(crate::errors::CliError::Usage(
            "no component name provided".to_string(),
        )));
    }
    let name = prompt::ask("Enter custom component name", "")?;
    if name.trim().is_empty() {
        anyhow::bail!("Component name cannot be empty.");
    }
    Ok(name)
}

fn resolve_core_import_from_name(raw_name: &str) -> (String, Option<String>) {
    let trimmed = raw_name.trim();
    if trimmed.is_empty() {
        return (
            "package:flutter_app/core/just_ui_core.dart".to_string(),
            Some(
                "pubspec.yaml 'name:' is empty; falling back to 'flutter_app' for core import"
                    .to_string(),
            ),
        );
    }
    if let Err(e) = crate::utils::pubspec_editor::validate_pub_dependency_name(trimmed) {
        return (
            "package:flutter_app/core/just_ui_core.dart".to_string(),
            Some(format!(
                "invalid pubspec.yaml package name: {e}; falling back to 'flutter_app' for core import"
            )),
        );
    }
    (format!("package:{trimmed}/core/just_ui_core.dart"), None)
}

fn resolve_core_import_uri(project_root: &std::path::Path) -> (String, Option<String>) {
    let pubspec_path = project_root.join("pubspec.yaml");
    match crate::utils::pubspec_editor::get_package_name(&pubspec_path) {
        Ok(name) => resolve_core_import_from_name(&name),
        Err(e) => (
            "package:flutter_app/core/just_ui_core.dart".to_string(),
            Some(format!(
                "could not read package name from {}: {e}; falling back to 'flutter_app' for core import",
                pubspec_path.display()
            )),
        ),
    }
}

fn write_scaffold_files(
    plan: &ScaffoldPlan,
    material_target: MaterialTarget,
    dart_target: DartTarget,
    core_import_uri: &str,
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
            generate_widget_template(
                &plan.class_name,
                &plan.snake_name,
                core_import_uri,
                dart_target,
            ),
        ),
    ];

    std::fs::create_dir_all(&plan.safe_target_dir)
        .map_err(|e| anyhow::anyhow!("Failed to scaffold custom component: {e}"))?;

    for (file_name, content) in &files_to_write {
        let file_rel = plan
            .dir_rel
            .join_segment(file_name)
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
                )?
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

fn split_words(input: &str) -> String {
    let step1 = ACRONYM_BOUNDARY_REGEX.replace_all(input, "${1}_${2}");
    CAMEL_BOUNDARY_REGEX
        .replace_all(&step1, "${1}_${2}")
        .replace('-', "_")
}

fn to_snake_case(input: &str) -> String {
    split_words(input).to_lowercase()
}

fn to_pascal_case(input: &str) -> String {
    split_words(input)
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

fn generate_widget_template(
    class_name: &str,
    snake_name: &str,
    core_import_uri: &str,
    dart_target: DartTarget,
) -> String {
    let (default_variant, default_size, outline_variant) = match dart_target {
        DartTarget::Primary => (
            ".default_".to_string(),
            ".md".to_string(),
            ".outline".to_string(),
        ),
        DartTarget::Standard => (
            format!("{class_name}Variant.default_"),
            format!("{class_name}Size.md"),
            format!("{class_name}Variant.outline"),
        ),
    };
    format!(
        "import 'package:flutter/widgets.dart';\n\
         import '{core_import_uri}';\n\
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
             this.variant = {default_variant},\n\
             this.size = {default_size},\n\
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
             final baseStyle = variant == {outline_variant} ? widgetTheme.outlineStyle : widgetTheme.defaultStyle;\n\
         \n\
         {body}",
        body = generate_widget_body(class_name, dart_target)
    )
}

fn generate_widget_body(class_name: &str, dart_target: DartTarget) -> String {
    let (size_prefix, outline, radius_all, padding_sym, border_all) = match dart_target {
        DartTarget::Primary => (
            String::new(),
            ".outline".to_string(),
            ".all",
            ".symmetric",
            ".all",
        ),
        DartTarget::Standard => (
            format!("{class_name}Size"),
            format!("{class_name}Variant.outline"),
            "BorderRadius.all",
            "EdgeInsets.symmetric",
            "Border.all",
        ),
    };
    format!(
        "// Resolve sizes\n\
             double paddingH;\n\
             double paddingV;\n\
             BorderRadius defaultRadius;\n\
         \n\
             switch (size) {{\n\
               case {size_prefix}.sm:\n\
                 paddingH = spacing.sm;\n\
                 paddingV = spacing.xs;\n\
                 defaultRadius = {radius_all}(radius.sm);\n\
                 break;\n\
               case {size_prefix}.md:\n\
                 paddingH = spacing.md;\n\
                 paddingV = spacing.sm;\n\
                 defaultRadius = {radius_all}(radius.md);\n\
                 break;\n\
               case {size_prefix}.lg:\n\
                 paddingH = spacing.lg;\n\
                 paddingV = spacing.md;\n\
                 defaultRadius = {radius_all}(radius.lg);\n\
                 break;\n\
             }}\n\
         \n\
             // Colors mapping\n\
             final Color bg = variant == {outline} ? const Color(0x00000000) : colors.canvas;\n\
             final Color border = variant == {outline} ? colors.borderControl : const Color(0x00000000);\n\
         \n\
             // Combine overrides\n\
             final finalBg = style?.backgroundColor ?? baseStyle?.backgroundColor ?? bg;\n\
             final finalPadding = style?.padding ?? baseStyle?.padding ?? {padding_sym}(horizontal: paddingH, vertical: paddingV);\n\
             final finalRadius = style?.borderRadius ?? baseStyle?.borderRadius ?? defaultRadius;\n\
         \n\
             return Container(\n\
               padding: finalPadding,\n\
               decoration: BoxDecoration(\n\
                 color: finalBg,\n\
                 borderRadius: finalRadius,\n\
                 border: border != const Color(0x00000000) ? {border_all}(color: border, width: 1.0) : null,\n\
               ),\n\
               child: child,\n\
             );\n\
           }}\n\
         }}\n"
    )
}

#[cfg(test)]
#[path = "create_tests.rs"]
mod tests;
