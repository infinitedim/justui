# Structured and Text Formats

Completeness rules differ by artifact format. A complete file must satisfy
both syntactic validity for its format and domain-level fullness (all required
fields, error paths, lifecycle hooks, and balanced structures).

## Format completeness matrix

| Format / Language    | Syntactic validity invariant                            | Required completeness checks                                                              |
| -------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| JSON / JSONL         | Strict `JSON.parse` success per file or line            | No comments, no trailing commas, no `"..."` stub values, all schema keys present          |
| YAML / TOML          | Valid indentation, balanced quotes, valid tables/arrays | No `# ...` omitted blocks, preserve existing keys unless explicitly removing them         |
| Markdown / MDX       | Balanced ` ``` ` / `~~~` fences, matching JSX/MDX tags  | Runnable non-stub code snippets, uniform table columns, no `\| ... \|` or `- ...` rows    |
| Diff / Unified patch | Valid `@@` hunk headers and line prefixes               | Exact context and full hunk bodies; never summarize hunks with prose or `...`             |
| Rust                 | Compiles cleanly under target edition and MSRV          | Exhaustive `match`, `Result` propagation, flush/cleanup, no `todo!()`/`unimplemented!()`  |
| Dart / Flutter       | Clean `dart analyze` under `analysis_options.yaml`      | All overrides implemented, `dispose()` and `mounted` guards, no `UnimplementedError`      |
| TypeScript / JS      | Strict `tsc` pass without `any` escape hatches          | Boundary validation (`zod`/allowlist), `try/finally` cleanup, full branch/error coverage  |
| Python               | Clean syntax / AST parse and strict type annotations    | Explicit exception handling (no silent `except: pass`), no `NotImplementedError` stubs    |
| Shell / SQL          | Valid shell (`bash -n`) or SQL statement termination    | Strict error modes (`set -euo pipefail`), complete DDL/queries without `-- ...` omissions |

## JSON and machine-readable artifacts

- **Never emit JSON with comments or ellipsis**: `// ...`, `/* ... */`, and
  trailing `, ...` invalidate strict JSON parsers.
- **Avoid truncated payloads**: verify opening and closing braces/brackets
  match and parse the final artifact with `JSON.parse` or `scripts/check_output.mjs`.
- **Keep schema fields explicit**: when a field has no value, emit explicit
  `null` or the schema-defined status enum (`"UNAVAILABLE"`, `"SKIP"`) rather
  than dropping required keys.

## Markdown, MDX, and documentation tables

- **Balanced fences**: every opening triple-backtick or tilde fence must have a
  matching closing fence of at least the same length and character before EOF or
  a `[PAUSED ...]` marker.
- **Complete examples inside docs**: fenced code blocks in documentation teach
  copy-pasteable behavior; write runnable examples with real imports/values
  rather than `// ...` omissions.
- **Complete tables and translations**: keep column counts identical across all
  rows, preserve `{placeholder}` names and counts across translated dictionaries,
  and never end lists or tables with `- ...` or `| ... |`.

## Encoding and hidden character safety

- **Reject invisible and bidi controls**: never emit zero-width spaces or
  joiners (`U+200B..U+200D`), bidi overrides/isolates (`U+202A..U+202E`,
  `U+2066..U+2069`), or displaced byte-order marks (`U+FEFF` after offset 0).
- **Plain ASCII enforcement (`--ascii`)**: when targeting plain-ASCII repos
  or English technical surfaces, use `-` or `--` instead of em/en dashes,
  straight `'` and `"` instead of curly quotes, and plain ASCII text instead of
  emoji.
