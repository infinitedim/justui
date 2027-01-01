#![expect(
    clippy::struct_excessive_bools,
    clippy::too_many_lines,
    reason = "legacy: fix when touched"
)]

use anyhow::Context;
use clap::{CommandFactory, Parser, Subcommand};
use std::io::Write;
use std::path::PathBuf;
use std::process::ExitCode;

use justui_cli::{commands, errors, utils};

/// `JustUI` CLI - High-performance Flutter UI scaffolding and copy-paste component tool
#[derive(Parser)]
#[command(
    name = "justui",
    about = "JustUI CLI - High-performance Flutter UI scaffolding and copy-paste component tool",
    version,
    disable_version_flag = true,
    help_template = "\
{before-help}{name} v{version}
{about-with-newline}
{usage-heading} {usage}

{all-args}{after-help}
"
)]
struct Cli {
    /// Skip all interactive confirmation prompts (accept defaults)
    #[arg(short = 'y', long = "yes", global = true)]
    auto_yes: bool,

    /// Specify target working directory for operation
    #[arg(short = 'c', long = "cwd", global = true, value_name = "PATH")]
    cwd: Option<PathBuf>,

    /// Suppress non-essential informational logging output
    #[arg(short = 'q', long = "quiet", global = true)]
    quiet: bool,

    /// Increase logging verbosity (-v for debug, -vv for trace)
    #[arg(short = 'v', long = "verbose", action = clap::ArgAction::Count, global = true)]
    verbose: u8,

    /// Output list, search, info, or AI results in machine-readable JSON format
    #[arg(long = "json", global = true)]
    json: bool,

    /// Disable colored ANSI escape code output
    #[arg(long = "no-color", global = true)]
    no_color: bool,

    /// Explicitly trust a custom component registry URL in non-interactive mode
    #[arg(long = "trust-registry", global = true)]
    trust_registry: bool,

    /// Display CLI version and check for updates
    #[arg(short = 'V', long = "version")]
    version_flag: bool,

    #[command(subcommand)]
    command: Option<Commands>,
}

#[derive(Subcommand)]
enum Commands {
    /// Print CLI version information and update status
    #[command(
        subcommand_help_heading = "Maintenance & Utility",
        after_help = "EXAMPLES:\n  justui version"
    )]
    Version,

    /// Generate local project references and editor rules for AI assistants
    #[command(subcommand, subcommand_help_heading = "Project Setup & Scaffolding")]
    Ai(commands::ai::AiCommand),

    /// Initialize `JustUI` configuration and theme tokens in a Flutter project
    #[command(
        alias = "i",
        subcommand_help_heading = "Project Setup & Scaffolding",
        after_help = "EXAMPLES:\n  justui init\n  justui init --preset neobrutalism -y"
    )]
    Init {
        /// Visual style preset to apply during initialization (default, neobrutalism)
        #[arg(long)]
        preset: Option<commands::init::PresetArg>,
        /// Saved for compatibility; does not affect Ink and Paper theme colors
        #[arg(long = "color-space")]
        color_space: Option<commands::init::ColorSpaceArg>,
        /// Target UI components directory
        #[arg(long = "components-dir")]
        components_dir: Option<String>,
        /// Target design tokens directory
        #[arg(long = "tokens-dir")]
        tokens_dir: Option<String>,
        /// Target Dart constructor syntax override (primary, standard)
        #[arg(long = "dart-target")]
        dart_target: Option<utils::env_resolver::DartTarget>,
        /// Brand seed color (deprecated, use --tint or --tint-hue)
        #[arg(long = "seed", hide_short_help = true, conflicts_with_all = ["tint", "tint_hue"])]
        seed: Option<String>,
        /// Shift neutral warmth only; status colors and contrast stay fixed
        #[arg(long, conflicts_with = "tint_hue")]
        tint: Option<commands::init::TintArg>,
        /// Neutral tint hue in degrees (0-359); status colors and contrast stay fixed
        #[arg(
            long = "tint-hue",
            allow_negative_numbers = true,
            value_parser = clap::value_parser!(u16).range(0..=359)
        )]
        tint_hue: Option<u16>,
        /// Skip bundling and registering the default fonts
        #[arg(long = "no-font")]
        no_font: bool,
        /// Configure dark mode by default
        #[arg(long = "dark")]
        dark: bool,
        /// Enable experimental features (e.g. auto-detect-flutter-version)
        #[arg(
            long = "experimental",
            value_name = "FEATURE",
            help = "Activate an experimental feature by name",
            long_help = "Activate an experimental feature by name.\n\n\
                Available experimental features:\n  \
                auto-detect-flutter-version  Auto-detect Dart SDK version from pubspec.yaml and FVM\n                                       \
                to determine constructor syntax (primary vs standard)"
        )]
        experimental: Option<String>,
    },

    /// Manage and apply visual design style presets (e.g. default, neobrutalism)
    #[command(
        subcommand_help_heading = "Project Setup & Scaffolding",
        after_help = "EXAMPLES:\n  justui preset list\n  justui preset apply neobrutalism\n  justui preset info default"
    )]
    Preset {
        /// Preset action subcommand (list, apply, info)
        #[command(subcommand)]
        subcommand: Option<PresetSubcommands>,

        /// Name of the preset (legacy syntax)
        name: Option<String>,
        /// Apply the specified preset (legacy flag syntax)
        #[arg(long = "apply")]
        apply: bool,
        /// List all available presets (legacy flag syntax)
        #[arg(long = "list")]
        list: bool,
        /// Show details about a specific preset (legacy flag syntax)
        #[arg(long = "info")]
        info: Option<String>,
    },

    /// Copy one or more components from the registry into your project
    #[command(
        alias = "a",
        subcommand_help_heading = "Component Lifecycle",
        after_help = "EXAMPLES:\n  justui add button card\n  justui add button --dry-run"
    )]
    Add {
        /// Names of components to add (e.g. button input card)
        components: Vec<String>,
        /// Preview component addition without writing files to disk
        #[arg(long = "dry-run")]
        dry_run: bool,
        /// Preview component addition with file diffs and no writes
        #[arg(long = "diff", visible_alias = "show-diff")]
        show_diff: bool,
        /// Add all available components
        #[arg(long = "all")]
        all: bool,
        /// Overwrite existing local components without prompting
        #[arg(long = "overwrite")]
        overwrite: bool,
    },

    /// Synchronize local components with upstream registry updates
    #[command(
        alias = "up",
        subcommand_help_heading = "Component Lifecycle",
        after_help = "EXAMPLES:\n  justui update\n  justui update -y"
    )]
    Update,

    /// Scaffold a new custom component in your local project
    #[command(
        subcommand_help_heading = "Component Lifecycle",
        after_help = "EXAMPLES:\n  justui create custom_card"
    )]
    Create {
        /// Name of the new component to scaffold
        component_name: Option<String>,
        /// Preview component creation without writing files
        #[arg(long = "dry-run")]
        dry_run: bool,
    },

    /// Inspect local component modifications vs upstream registry source code
    #[command(
        subcommand_help_heading = "Component Lifecycle",
        after_help = "EXAMPLES:\n  justui diff button\n  justui diff button --verbose"
    )]
    Diff {
        /// Component name to inspect
        component: Option<String>,
        /// Automatically accept diff updates
        #[arg(long = "accept")]
        accept: bool,
    },

    /// List all available components in the `JustUI` registry
    #[command(
        alias = "ls",
        subcommand_help_heading = "Discovery & Inspection",
        after_help = "EXAMPLES:\n  justui list"
    )]
    List {
        /// Filter components by category
        #[arg(long = "category")]
        category: Option<String>,
    },

    /// Search for components in the registry by keyword or category
    #[command(
        subcommand_help_heading = "Discovery & Inspection",
        after_help = "EXAMPLES:\n  justui search button\n  justui search button --category primitive"
    )]
    Search {
        /// Search keyword query
        query: String,
        /// Filter components by category (e.g. primitive, composite)
        #[arg(long = "category")]
        category: Option<String>,
    },

    /// View source code or documentation of a registry component
    #[command(
        subcommand_help_heading = "Discovery & Inspection",
        after_help = "EXAMPLES:\n  justui view button\n  justui view button --file just_button.dart"
    )]
    View {
        /// Component name to view
        component: String,
        /// Specific file within component to inspect
        #[arg(long = "file")]
        file: Option<String>,
        /// Output raw code without formatting
        #[arg(long = "raw")]
        raw: bool,
    },

    /// Display project configuration, installed components, and system status
    #[command(
        subcommand_help_heading = "Discovery & Inspection",
        after_help = "EXAMPLES:\n  justui info"
    )]
    Info {
        /// Optional component name for component specific info
        component: Option<String>,
    },

    /// Check for and upgrade `JustUI` CLI to the latest version
    #[command(
        subcommand_help_heading = "Maintenance & Utility",
        after_help = "EXAMPLES:\n  justui upgrade\n  justui upgrade --check"
    )]
    Upgrade {
        /// Check for available CLI updates without installing
        #[arg(long = "check")]
        check_only: bool,
        /// Force re-installation of the latest release
        #[arg(long = "force")]
        force: bool,
    },

    /// Perform health and environment diagnostics check
    #[command(
        subcommand_help_heading = "Maintenance & Utility",
        after_help = "EXAMPLES:\n  justui doctor"
    )]
    Doctor,

    /// Sign registry index.json using the release keypair (internal utility)
    #[command(hide = true)]
    SignRegistry {
        /// Optional path to registry directory
        #[arg(long)]
        dir: Option<PathBuf>,
    },

    /// Generate a new registry signing seed and its public key (internal utility)
    #[command(name = "generate-registry-key", hide = true)]
    GenerateRegistryKey,
}

use commands::preset::PresetSubcommands;

fn finish_output() -> ExitCode {
    let result = utils::logger::take_stdout_error().map_or_else(|| std::io::stdout().flush(), Err);
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) if e.kind() == std::io::ErrorKind::BrokenPipe => ExitCode::SUCCESS,
        Err(e) => {
            utils::logger::error(&format!("failed to write stdout: {e}"));
            ExitCode::FAILURE
        }
    }
}

#[tokio::main]
async fn main() -> ExitCode {
    let default_panic = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let payload = info.to_string();
        if payload.contains("Broken pipe") || payload.contains("os error 32") {
            return;
        }
        let _ = crossterm::terminal::disable_raw_mode();

        let version = env!("CARGO_PKG_VERSION");
        let issue_url = "https://github.com/infinitedim/justui/issues/new";

        utils::logger::error(&format!(
            "JustUI encountered an unexpected panic (v{version}).\nPlease report this at: {issue_url}"
        ));

        let backtrace = std::env::var("RUST_BACKTRACE").is_ok_and(|v| v == "1" || v == "full");
        if backtrace {
            default_panic(info);
        } else {
            utils::logger::hint("run with RUST_BACKTRACE=1 for a full panic report");
        }
    }));

    let cli = match Cli::try_parse() {
        Ok(cli) => cli,
        Err(error) => {
            let code = u8::try_from(error.exit_code()).unwrap_or(1);
            return match error.print() {
                Ok(()) => ExitCode::from(code),
                Err(err) if err.kind() == std::io::ErrorKind::BrokenPipe => ExitCode::SUCCESS,
                Err(_) => ExitCode::FAILURE,
            };
        }
    };
    utils::logger::init(cli.quiet, cli.verbose, cli.no_color);
    if cli.trust_registry {
        utils::trust_store::set_trust_registry_flag(true);
    }
    let auto_yes = cli.auto_yes;

    if let Some(ref path) = cli.cwd
        && let Err(e) = std::env::set_current_dir(path)
    {
        utils::logger::error(&format!(
            "Failed to change working directory to {}: {}",
            path.display(),
            e
        ));
        return ExitCode::FAILURE;
    }

    if cli.version_flag {
        if cli.json {
            utils::logger::error("--json is not supported for this command");
            utils::logger::hint("supported commands: list, search, info, ai");
            return ExitCode::from(2);
        }
        if let Err(e) = commands::upgrade::run(true, false) {
            let code = errors::exit_code_for_error(&e);
            utils::logger::error(&e.to_string());
            return ExitCode::from(u8::try_from(code).unwrap_or(1));
        }
        return finish_output();
    }

    let Some(command) = cli.command else {
        if cli.json {
            utils::logger::error("--json is not supported for this command");
            utils::logger::hint("supported commands: list, search, info, ai");
            return ExitCode::from(2);
        }
        if let Err(e) = Cli::command().print_help() {
            if e.kind() == std::io::ErrorKind::BrokenPipe {
                return ExitCode::SUCCESS;
            }
            utils::logger::error(&format!("failed to print help: {e}"));
            return ExitCode::FAILURE;
        }
        utils::logger::stdout("");
        return finish_output();
    };

    if cli.json
        && !matches!(
            command,
            Commands::List { .. }
                | Commands::Search { .. }
                | Commands::Info { .. }
                | Commands::Ai(_)
        )
    {
        utils::logger::error("--json is not supported for this command");
        utils::logger::hint("supported commands: list, search, info, ai");
        return ExitCode::from(2);
    }

    let result = match command {
        Commands::Version => commands::upgrade::run(true, false),
        Commands::Ai(command) => commands::ai::run(command, cli.json),
        Commands::Init {
            preset,
            color_space,
            components_dir,
            tokens_dir,
            experimental,
            dart_target,
            seed,
            tint,
            tint_hue,
            no_font,
            dark,
        } => commands::init::run(commands::init::InitArgs {
            preset,
            color_space,
            components_dir,
            tokens_dir,
            auto_yes,
            experimental,
            dart_target,
            seed,
            tint,
            tint_hue,
            no_font,
            dark,
        }),
        Commands::Add {
            components,
            dry_run,
            show_diff,
            all,
            overwrite,
        } => commands::add::run(components, dry_run, show_diff, all, overwrite, auto_yes),
        Commands::List { category } => commands::list::run(category, cli.json),
        Commands::Diff { component, accept } => {
            commands::diff::run(component.as_deref(), cli.verbose > 0, accept, auto_yes)
        }
        Commands::Update => commands::update::run(auto_yes),
        Commands::Upgrade { check_only, force } => commands::upgrade::run(check_only, force),
        Commands::Create {
            component_name,
            dry_run,
        } => commands::create::run(component_name, dry_run, auto_yes),
        Commands::View {
            component,
            file,
            raw,
        } => commands::view::run(&component, file.as_deref(), raw, auto_yes),
        Commands::Search { query, category } => {
            commands::search::run(&query, category.as_deref(), cli.json)
        }
        Commands::Info { component } => commands::info::run(component.as_deref(), cli.json),
        Commands::Preset {
            subcommand,
            name,
            apply,
            list,
            info,
        } => commands::preset::run(subcommand, name, apply, list, info, auto_yes),
        Commands::Doctor => commands::doctor::run(),
        Commands::SignRegistry { dir } => sign_registry_command(dir),
        Commands::GenerateRegistryKey => {
            generate_registry_key_command();
            Ok(())
        }
    };

    if let Some(e) = utils::logger::take_stdout_error() {
        if e.kind() == std::io::ErrorKind::BrokenPipe {
            return ExitCode::SUCCESS;
        }
        utils::logger::error(&format!("failed to write stdout: {e}"));
        return ExitCode::FAILURE;
    }
    if let Err(e) = result {
        if let Some(reported) = e.downcast_ref::<commands::ai::JsonErrorReported>() {
            return ExitCode::from(u8::try_from(reported.0).unwrap_or(1));
        }
        let code = errors::exit_code_for_error(&e);
        utils::logger::error(&e.to_string());
        return ExitCode::from(u8::try_from(code).unwrap_or(1));
    }

    finish_output()
}

fn generate_registry_key_command() {
    let keypair = ed25519_compact::KeyPair::generate();
    let seed = keypair.sk.seed();
    let seed_hex = hex::encode(seed.as_ref());
    let public_key = keypair.pk.as_ref();

    utils::logger::stdout(&format!("JUSTUI_REGISTRY_SIGNING_SEED={seed_hex}"));
    utils::logger::stdout("JUSTUI_REGISTRY_PUBKEY = &[");
    for chunk in public_key.chunks(8) {
        let bytes = chunk
            .iter()
            .map(|byte| format!("0x{byte:02x}"))
            .collect::<Vec<_>>()
            .join(", ");
        utils::logger::stdout(&format!("    {bytes},"));
    }
    utils::logger::stdout("];");
}

fn sign_registry_command(dir: Option<PathBuf>) -> anyhow::Result<()> {
    let env_seed = std::env::var("JUSTUI_REGISTRY_SIGNING_SEED").ok();
    sign_registry_with_seed(dir, env_seed.as_deref())
}

fn sign_registry_with_seed(
    dir: Option<PathBuf>,
    seed_override: Option<&str>,
) -> anyhow::Result<()> {
    let seed_raw = seed_override.context(
        "JUSTUI_REGISTRY_SIGNING_SEED environment variable must be set to sign the registry",
    )?;
    let keypair = utils::crypto::keypair_from_seed_str(seed_raw)?;

    let registry_dir = dir.unwrap_or_else(|| {
        if std::path::Path::new("registry/index.json").exists() {
            PathBuf::from("registry")
        } else if std::path::Path::new("../../registry/index.json").exists() {
            PathBuf::from("../../registry")
        } else {
            PathBuf::from("registry")
        }
    });
    let index_path = registry_dir.join("index.json");
    let sig_path = registry_dir.join("index.json.sig");

    let content =
        std::fs::read(&index_path).with_context(|| format!("Reading {}", index_path.display()))?;
    let sig_hex = utils::crypto::sign_content(&content, &keypair);
    utils::path_guard::atomic_write(&sig_path, format!("{sig_hex}\n"))
        .with_context(|| format!("Writing {}", sig_path.display()))?;

    utils::logger::success(&format!(
        "Signed {} -> {}",
        index_path.display(),
        sig_path.display()
    ));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use clap::CommandFactory;

    #[test]
    fn verify_cli() {
        Cli::command().debug_assert();
    }

    #[test]
    fn sign_registry_requires_seed_and_signs_validly() {
        let temp_dir = tempfile::tempdir().unwrap();
        let reg_dir = temp_dir.path().join("registry");
        std::fs::create_dir_all(&reg_dir).unwrap();
        std::fs::write(reg_dir.join("index.json"), b"{\"components\":[]}").unwrap();

        assert!(sign_registry_with_seed(Some(reg_dir.clone()), None).is_err());

        let test_seed = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
        assert!(sign_registry_with_seed(Some(reg_dir.clone()), Some(test_seed)).is_ok());

        let sig = std::fs::read_to_string(reg_dir.join("index.json.sig")).unwrap();
        let kp = utils::crypto::keypair_from_seed_str(test_seed).unwrap();
        let mut pubkey = [0u8; 32];
        pubkey.copy_from_slice(kp.pk.as_ref());
        assert!(utils::crypto::verify_signature(b"{\"components\":[]}", &sig, &pubkey).is_ok());
    }
}
