# Verification and Gates

Output completeness is proven with deterministic checks and compiler or test
runs, not by eyeballing a response. Run `scripts/check_output.mts` alongside
the target ecosystem's native toolchain before reporting completion.

## Deterministic checker (`scripts/check_output.mts`)

Requires Bun >= 1.5 or Node.js >= 24 and uses Node standard library modules only (zero
third-party dependencies). Resolve `<skill_dir>` from the directory holding
`SKILL.md`.

### Input modes (select exactly one)

| Flag                         | Target inspected                                                        | Typical use case                               |
| ---------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------- |
| `--file <path>` (repeatable) | Explicit regular files                                                  | Checking newly written or edited files         |
| `--dir <path>`               | Recursive directory scan (skips `.git`, `node_modules`, `target`, etc.) | Auditing a package, docs folder, or skill tree |
| `--stdin [--ext <ext>]`      | Piped text stream (defaults to `.md` heuristics when `--ext` omitted)   | Auditing a chat output or generated snippet    |
| `--changed [--root <dir>]`   | Git staged, unstaged, and untracked files against `HEAD`                | Pre-commit completeness gate in a git repo     |
| `--ref <commit> [--root]`    | Tracked git tree snapshot at `<commit>` via `git ls-tree`               | Auditing an immutable commit or release branch |

### Policy modifiers and output flags

- `--manifest <spec.json>` requires every target declared in a JSON spec to
  be included in the selected content scan.
- `--strict`: promote `WARN` findings (such as ticketed `TODO(#123)`) to `FAIL`.
- `--ascii`: require 7-bit printable ASCII (`0x20..0x7E`, `\t`, `\n`, `\r`) in
  every scanned file (hidden bidi/zero-width Unicode is always rejected).
- `--json`: write machine-readable report (`schemaVersion: 1`) to stdout.
- `--help`: print usage and exit `0` without reading files.

### Common invocations

```sh
bun .agents/skills/output-skill/scripts/check_output.mts --changed --ascii --json
bun .agents/skills/output-skill/scripts/check_output.mts --file src/a.ts --file src/b.ts --manifest deliverables.json
printf '%s\n' "$RESPONSE" | bun .agents/skills/output-skill/scripts/check_output.mts --stdin --ext .md --strict
```

### Exit codes and JSON schema

| Exit code | Meaning                                                                           |
| --------- | --------------------------------------------------------------------------------- |
| `0`       | All checks passed (or only `WARN` findings when `--strict` is not set)            |
| `1`       | One or more `FAIL` findings (or `WARN` under `--strict`), or unmet manifest item  |
| `2`       | Invalid CLI flags, unsafe path/symlink, missing/oversized file, or malformed JSON |

JSON reports emit `schemaVersion: 1`, `status` (`PASS` | `WARN` | `FAIL`),
`strict`, `ascii`, `summary` (`filesScanned`, `errors`, `warnings`),
`findings[]` (`severity`, `rule`, `file`, `line`, `column`, `message`,
`excerpt`), and `manifest` (nullable deliverable report).

## Manifest specification (`--manifest`)

Supply a UTF-8 JSON file (at most 1 MiB) describing expected deliverables:

```json
{
  "schemaVersion": 1,
  "baseDir": ".",
  "expectedFiles": ["src/service.ts", "test/service.test.ts"],
  "expectedSymbols": {
    "src/service.ts": ["export class AuthService", "async verifyToken("]
  },
  "expectedJsonKeys": {
    "config/schema.json": ["version", "targets"]
  }
}
```

- `baseDir` uses `.` or a relative subpath below the directory containing
  the manifest file. Working-tree scans require this directory to exist
  without symlinks in the path from the manifest.
- `expectedFiles` requires every path to resolve inside `baseDir` as a non-empty
  regular file without symlinks (`manifest-missing-file`, `manifest-empty-file`).
- `expectedSymbols` requires every listed literal substring to appear in the target
  file (`manifest-missing-symbol`).
- `expectedJsonKeys` requires the target JSON to parse and define every named top-level
  key (`manifest-missing-json-key`, `manifest-invalid-json`).

Every path in any of the three lists must be content-scanned. A file that
exists outside the selected inputs, or is skipped by the selected input
mode, produces `manifest-unscanned-file` and exit `1`. Symbol and JSON key
checks use the same text as the content scan.

With `--ref`, place the manifest inside the Git worktree for the selected
repository. The manifest is read from disk. Its worktree-relative directory
and `baseDir` locate the deliverables in the selected commit. Deliverables
must be regular blobs from that commit. Both Git modes reject invalid UTF-8
paths when checking a manifest. With `--stdin`, a manifest with named targets
exits `2`.

## Reconciling with native toolchain checks

`check_output.mts` verifies textual, structural, and manifest completeness, not
type safety or runtime correctness. Always pair it with:

1. Compiler and static analyzer checks (`cargo clippy`, `dart analyze`, `tsc`).
2. Unit and integration tests exercising edge cases and failure paths.
3. Exact command output recorded in the final response without extrapolating.
