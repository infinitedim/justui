---
name: typescript-expert
description: >-
  Diagnose and implement TypeScript and checked JavaScript changes using the
  project's actual compiler and runtime. Use for type design, generics,
  narrowing, validation boundaries, compiler diagnostics, ESM/CJS resolution,
  declaration emit, workspace builds, performance, and TypeScript upgrades.
  Includes the JustUI Next.js, React, Bun, Fumadocs, and Vitest profile.
---

# TypeScript Expert

## Workflow

1. Identify the failing or requested behavior, its smallest owning project,
   its consumers, and whether the evidence must come from the compiler,
   editor, bundler, runtime, or more than one of them.
2. Read the owning package manifest, relevant lockfile entries, tsconfig chain,
   package scripts, and framework config. Confirm the installed compiler version independently
   of the runtime and declaration packages. Use the effective config when
   defaults, inheritance, or solution references matter.
3. Use local definitions, the workspace language service when available, and
   versioned upstream docs for APIs and flags. Use a connected docs tool such
   as Context7 when it exposes the resolved version. If the integration is
   unavailable, use installed declarations and official docs.
4. Preserve configured strictness, runtime behavior, public types, and package
   boundaries while addressing the smallest verified cause. Validate data from
   external boundaries at runtime. Keep type erasure, emitted modules,
   package resolution, and runtime support explicit.
5. Run the project's own checks. Add compile-time tests when behavior depends
   on inference or assignability, and runtime tests when it depends on real
   values. Record compiler, host, command, and result.

## Reference routing

| Task                                                                                 | Read                                                                     |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Inference, variance, narrowing, generics, optional values, or public type design     | [Types and inference](references/types-and-inference.md)                 |
| External inputs, schema transformations, runtime errors, or server/client boundaries | [Runtime boundaries](references/runtime-boundaries.md)                   |
| Resolver errors, ESM/CJS, package exports, or declaration emit                       | [Modules and declarations](references/modules-and-declarations.md)       |
| Compiler migration, JS adoption, workspace or project references                     | [Toolchain and migrations](references/toolchain-and-migrations.md)       |
| Config discovery, slow type checking, editor latency, or trace selection             | [Diagnostics and performance](references/diagnostics-and-performance.md) |
| Type tests, runtime verification, or consumer compatibility                          | [Verification](references/verification.md)                               |
| Work under JustUI `apps/docs`                                                        | [JustUI profile](references/justui-profile.md)                           |

Use the [cheatsheet](references/typescript-cheatsheet.md) to look up supported
patterns, the [utility examples](references/utility-types.ts) to inspect
concrete contracts, and the [strict config example](references/tsconfig-strict.json)
to compare a bundler app's settings with its own configuration.

## Local diagnostics

Use [ts_diagnostic.py](scripts/ts_diagnostic.py) when you need a stand-alone
report alongside the project scripts. Resolve the script path from this skill
directory and pass the target config if the working directory is ambiguous.
For example, from the JustUI root:

```sh
python3 .agents/skills/typescript-expert/scripts/ts_diagnostic.py --project apps/docs/tsconfig.json --mode check
```

Use `--mode config` for inherited options or `--mode perf` for compiler timings.
The helper uses the project's installed compiler. For a solution or package
build, use the explicit graph build defined by the repository. For browser or
Node behavior, run the applicable runtime or bundler check.

## Evidence to report

- Effective compiler and target runtime, along with relevant configuration.
- The actual mechanism, such as type widening, lost narrowing, incompatible
  export conditions, a missing project edge, or a failed runtime parser.
- The check that proves each contract and any case the environment could not verify.
