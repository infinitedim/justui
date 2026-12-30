# JustUI CLI

A fast, interactive Rust CLI for the [JustUI](https://justui-dev.vercel.app) Flutter component library. Copy components from the registry into your project, resolve dependencies, check for updates, and manage your setup — all from the terminal.

---

## Installation

**Via install script:**

```bash
# macOS / Linux
curl -fsSL https://justui-dev.vercel.app/install.sh | sh

# Windows (PowerShell)
irm https://justui-dev.vercel.app/install.ps1 | iex
```

> **Security Note:** All binaries downloaded via our install scripts are cryptographically verified against published SHA-256 checksums before installation.

**From source (zero-trust):**

```bash
git clone https://github.com/infinitedim/justui.git
cd justui/packages/cli
cargo install --path .
```

Verify the install:

```bash
justui --version
```

---

## Commands

### `justui init`

Initialize JustUI in a Flutter project. Run this from your project root.

```bash
justui init
justui init --preset neobrutalism
justui init --preset default
```

Prompts for components directory, tokens directory, and brand color. Generates `justui.config.yaml` and bootstraps `lib/core/theme/just_theme.dart`.

**Config file generated:**

```yaml
components_dir: lib/widgets
tokens_dir: lib/tokens
shared_dir: lib/widgets/shared
registry_url: https://raw.githubusercontent.com/infinitedim/justui/v<version>/registry
```

---

### `justui add`

Copy one or more components and their dependencies into your project.

```bash
# Add specific components
justui add button
justui add button input card

# Interactive fuzzy multi-select (no args)
justui add

# Preview without writing files
justui add button --dry-run

# Preview changes, including diffs, without writing files
justui add button --diff

# Skip all confirmation prompts
justui add button -y
```

For a custom registry, `--dry-run` and `--diff` (also `--show-diff`) use
existing trust or ask for confirmation for that invocation. Pass
`--trust-registry` or set `JUSTUI_TRUST_REGISTRY=1` to authorize a
non-interactive preview. Previews leave the trust store untouched.

The CLI will:

- Recursively resolve and install all registry dependencies
- Verify file integrity with SHA-256 checksums
- Prompt for conflict resolution if local files have been modified (overwrite / skip / show diff)
- Inject any required pub.dev packages into `pubspec.yaml`
- Display a structured summary on completion

**Output structure:**

```
lib/
  widgets/
    shared/           # Internal shared utilities (_shared_pressable, etc.)
    button/           # Named subfolder per component
      just_button.dart
      just_button_style.dart
      just_button_theme.dart
      just_button_variants.dart
```

---

### `justui list`

List all available components in the registry.

```bash
justui list
```

---

### `justui search`

Search the registry by name, description, or category.

```bash
justui search button
justui search input --category primitives
justui search button --json
```

The JSON response has `version: 1` and a `components` array. Each item has
string fields `name`, `description`, `version`, and `category`. Exact
output order follows the search order, with name matches before other
matches. An empty search result returns an empty array.

---

### `justui info`

Show CLI version, active config, and registry connection status.

```bash
justui info
justui info button --json
justui info --json
```

`info <component> --json` returns `version: 1` and a `component` object
with the same fields as a search result. A missing component exits with code

1. Network and integrity errors use codes 3 and 4.

`info --json` returns `version: 1` and these fields:

| Field         | Shape                                                                 |
| ------------- | --------------------------------------------------------------------- |
| `cli_version` | Installed CLI version.                                                |
| `config`      | `file`, `status`, `components_dir`, `tokens_dir`, `shared_dir`.       |
| `project`     | `file`, `status`, `name`.                                             |
| `registry`    | `status` (`ok` or `unreachable`), `index_version`, `component_count`. |

File statuses are `found`, `not_found`, and `read_error`. Unavailable
values are `null`. An unreachable registry still returns a diagnostics
document and exits successfully. JSON output goes to stdout and diagnostic
messages go to stderr.

---

### `justui view`

Print a component's source code to the terminal.

```bash
justui view button
justui view button --file just_button_style.dart
```

---

### `justui diff`

Compare your local component files against the current registry versions.

```bash
justui diff button

# Verbose line-by-line output
justui diff button --verbose
```

Status indicators:

- ✔ **Up to date** — file matches registry
- ⚠ **Modified locally** — you've edited the file since install
- ℹ **Update available** — registry has a newer version
- ⚠ **Conflict** — both local and registry have changed
- ⚠ **Missing** — file was deleted locally

---

### `justui update`

Check all installed components for registry updates and apply them interactively.

```bash
justui update

# Auto-apply all updates without prompts
justui update -y
```

---

### `justui create`

Scaffold a new custom component following JustUI's 4-file bundle convention.

```bash
justui create my_component
```

Generates under your configured `components_dir`:

```
my_component/
├── my_component.dart           # Widget implementation
├── my_component_style.dart     # Per-instance style overrides
├── my_component_variants.dart  # Size/variant enums
└── my_component_theme.dart     # ThemeExtension for global overrides
```

---

## Global Flags

| Flag    | Short | Description                                    |
| ------- | ----- | ---------------------------------------------- |
| `--yes` | `-y`  | Skip all confirmation prompts and use defaults |

---

## Config File Reference

`justui.config.yaml` is created by `justui init` at your project root.

```yaml
# Directory where components are copied
components_dir: lib/widgets

# Directory where internal shared utilities are placed
shared_dir: lib/widgets/shared

# Directory for token files (colors, spacing, typography)
tokens_dir: lib/tokens

# Registry URL (change to self-host your own registry)
registry_url: https://raw.githubusercontent.com/infinitedim/justui/v<version>/registry
```

---

## Development

```bash
cd packages/cli

# Build
cargo build

# Build release binary
cargo build --release

# Run tests
cargo test

# Lint
cargo clippy --all-targets -- -D warnings

# Install locally for testing
cargo install --path .
```

---

## Architecture Notes

- Component target directory is determined by the `internal` field in `index.json`. Internal shared utilities (`"internal": true`) go to `shared_dir`. All other components get a named subfolder under `components_dir`.
- Import paths in copied files are rewritten automatically by `utils/import_rewriter.rs` to match the target project structure.
- File integrity is tracked via SHA-256 checksums stored in `index.json`. The `diff` command uses a metadata header embedded in copied files to detect local modifications vs registry changes.
