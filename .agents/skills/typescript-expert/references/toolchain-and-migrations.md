# Toolchain and migrations

Use this reference for compiler version changes, TSConfig defaults, workspace
references, and incremental JS adoption.

## Select the installed toolchain

Check the workspace manifest, lockfile, executable version, effective config,
and CI scripts. Compare compiler, JS runtime, standard library declarations,
checker integrations, and emitted target separately. A runtime and its
`@types` package can have different supported API versions. Verify the API
against the target runtime before relying on a declaration.

Keep `tsc`, transpilers, typed lint, type tests, and framework build checks
separate. Select the installed compiler from the appropriate workspace.
Use the canonical project script when it exists, and investigate a failure
from that script with the same compiler and config.

## TypeScript 6 and native TypeScript 7

The dates below are a release history snapshot. Resolve packages and
capabilities locally for the task at hand.

| Release                  | What changes the workflow                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 6.0, March 23, 2026      | JavaScript compiler and legacy programmatic API. Defaults include `strict: true`, `module: esnext`, `types: []`, `noUncheckedSideEffectImports: true`, a floating target (ES2025 at launch), and `rootDir` at the config directory for project builds. |
| 7.0, July 8, 2026        | Stable Go compiler distributed as `typescript` with `tsc`. The release lacks the legacy JS API. Microsoft documents side-by-side TypeScript 6 via `@typescript/typescript6` for consumers of the older API.                                            |
| 7.1 RC, December 4, 2026 | Prerelease snapshot introducing different API entry points such as `typescript/sync` and `typescript/async` and content mappers for embedded languages. Check the target package and integration before relying on these features.                     |

On a 5.x to 6.x migration, audit implicit globals, configured emit roots, and
the effective target. Check `baseUrl`, `node/node10` and `classic` resolution,
legacy emit, and import assertion syntax against the release table. A
TypeScript 6 diagnostic for command-line file arguments near a config
(TS5112) calls for `tsc -p` when intending a project check. Use
`--ignoreConfig` only for a deliberate isolated file check with explicit
options. TypeScript 6's `--stableTypeOrdering` is for migration diagnosis
and carries a checker cost.

For native migration, treat a passing `tsc` as one datapoint. Verify editor
and embedded-language support, typed lint, compiler API consumers, and
output/consumer compatibility separately. Keep registry channels, executable
names, and support statements versioned. Use a minimal consumer fixture and
record the before/after diagnostics before changing defaults or dependencies.

## Workspaces and JavaScript adoption

- Configure by package role and build ownership. Use shared base configs for
  common policy, then choose `include`, host and types at each boundary.
  Adopt project references when multiple real TS projects benefit from
  separate declaration outputs and build order. Use the existing build graph.
- For JavaScript, start with a bounded set of files and existing build
  settings. Use JSDoc and `// @ts-check`, or scoped `allowJs` plus `checkJs`,
  when the migration can be staged. Compare entry points and runtime
  behavior as files move to TypeScript. Adopt stricter options a project at a
  time after checking the effect on consumers.
- Pick tool changes using build graph, supported rules, runtime and editor
  needs, and measured impact. Retain the package manager, lockfile and
  framework conventions unless the migration itself calls for changing them.

[TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)
| [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
| [TypeScript 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/)
| [Project references](https://www.typescriptlang.org/docs/handbook/project-references.html)
| [Migrating from JavaScript](https://www.typescriptlang.org/docs/handbook/migrating-from-javascript.html)
