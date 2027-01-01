---
"justui_cli": minor
---

Upgrade `justui search` with separator/case normalization, multi-token matching, alias support, relevance ranking, bounded fuzzy typo tolerance, dynamic column widths, and empty-result suggestions. Harden CLI safety, reliability, and consistency across config loading (`try_from_yaml` / `try_load_from_path`, quoted YAML output), registry validation (cycle, duplicate, checksum, path, and signature error handling), trust prompts (`search`, `info`, `list`, `doctor`, and TUI install), `pubDependencies` confirmation (`update` and `list` TUI), path and atomic write guards, self-upgrade and install scripts, Dart/YAML/import/theme rewriters, `add`/`update`/`diff` idempotency and backup behavior, `list` non-TTY output, `init`/`create`/`preset`/`view`/`ai` edge cases, typed error exit codes, and `--json` handling.
