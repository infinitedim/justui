# JustUI TypeScript profile

Read JustUI's root and area rules first. `apps/docs` is the TypeScript product
workspace. Its `package.json`, `tsconfig.json`, scripts, and CI define the
current versions and checks. The version verified during the December 2026
skill upgrade was TypeScript 6.0.3. Features of an upstream native compiler
do not change what the workspace or its tools currently run.

## TypeScript, Next.js, Bun and Fumadocs

- Keep `moduleResolution: bundler`, alias interpretation, compiler target and
  the existing partition between Next.js and Bun unless the task changes the
  host. Treat `apps/docs/tsconfig.json` as the project's effective contract.
  Check the installed runtime when using platform APIs.
- Trace App Router types to the generated `next-env.d.ts` and `.next` files.
  For rules and types that depend on routes, check `next.config.ts` and the
  generated output. If missing or stale, use the installed framework workflow.
  Local `next typegen` can generate route types without a full build and loads
  the production-phase Next config. Generated declarations belong to the
  framework. Keep their edits at the source of generation.
- Fumadocs collection imports resolve through the project's `collections/*`
  mapping to `.source`. Follow the installed content generator and
  `source.config.ts` when content types or generated indices are missing.
  For component data use `bun run generate:components` as directed by the
  docs rules. Generated component lists come from the registry.
- Use React types that match the loaded platform and version. Reuse component
  prop types and hooks conventions. Check `"use client"` module boundaries and
  serializable props accepted by React when crossing from Server to Client
  Components. Discover installed framework types or version-matched docs for
  changed API signatures.
- Type-checking, ESLint, Vitest and Next build are distinct gates. The Bun
  runtime can run TypeScript by transpilation. A Bun command that executes
  successfully does not establish that the code type-checks.
- A toolchain migration must account for typed ESLint, Next editor tooling,
  Fumadocs MDX, and the Mandarin checker under
  `.agents/skills/formal-mandarin-writing/scripts/`. That checker imports the
  installed compiler for AST operations. Probe its actual API calls before
  substituting a native compiler.

## Repo checks

In `apps/docs`, run the checks named by the applicable area rule.

```sh
bun run lint
bun run type-check
bun run test
bun run build
```

For docs UI changes include `bun run test:e2e`, and for generated component
data include `bun run generate:components -- --check`. Read the real exit
status and prerequisite failures. The [local helper](../scripts/ts_diagnostic.py)
can diagnose `apps/docs/tsconfig.json` from the repo root and supplements the
canonical scripts.

For locale copy and dictionaries, read the locale and encoding tests and use
the localization skill matching the task. For Flutter bridge code and
external inputs, apply the repo security rules and existing typed decoder.

[Next.js TypeScript configuration](https://nextjs.org/docs/app/api-reference/config/typescript)
| [Next.js typegen](https://nextjs.org/docs/app/api-reference/cli/next#next-typegen-options)
| [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
| [React TypeScript guide](https://react.dev/learn/typescript)
| [Bun TypeScript runtime](https://bun.sh/docs/runtime/typescript)
