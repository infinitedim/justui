# Diagnostics and performance

Use this reference for compiler errors, project membership, slow checks,
editor latency, and evidence for performance changes.

## Pick a diagnostic that answers the question

| Question                                                       | Tool or evidence                                                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which compiler, flags and root files are in play?              | Local version plus `tsc --project CONFIG --showConfig`. Include the working directory and the canonical script.                                    |
| Why is a file part of the program?                             | `--explainFiles`, then check includes, references, imports, and ambient types.                                                                     |
| Why does an import resolve to this file?                       | Trace the specific import with `--traceResolution`, then compare the runtime or bundler resolution.                                                |
| Is the checker slow, or is time spent loading/using the graph? | `--extendedDiagnostics` on repeatable runs. Compare file counts and parse/check/emit time alongside wall time.                                     |
| Which relation or file dominates checking?                     | Use a small repro, then a local `--generateTrace` recording where supported. Compare across the same compiler and workload.                        |
| Is the editor slow while CI is fast?                           | Record editor language server and project versions. Inspect project attachment and editor-only plugins. CLI timings do not measure editor latency. |

## Use the installed compiler

The [local helper](../scripts/ts_diagnostic.py) inspects one project config at
a time. Run these commands from the workspace where this skill is installed.
Use the corresponding absolute script path if it is installed elsewhere.

```sh
python3 .agents/skills/typescript-expert/scripts/ts_diagnostic.py --project path/to/tsconfig.json --mode config
python3 .agents/skills/typescript-expert/scripts/ts_diagnostic.py --project path/to/tsconfig.json --mode check
python3 .agents/skills/typescript-expert/scripts/ts_diagnostic.py --project path/to/tsconfig.json --mode perf
```

`config` reports effective config evidence, `check` runs a no-emit type check,
and `perf` adds extended compiler diagnostics. A solution config that lists
references but owns no source files needs a concrete leaf project for the
helper. Verify the full solution using the repository's graph command when
the task requires it. Helper exit `0` confirms the selected mode completed.
Exit `1` reports compiler diagnostics. Exit `2` reports unusable input,
configuration or tooling. Use the real status, never an empty stdout
assumption. Treat missing metrics on an unsupported compiler as unavailable.

## Benchmark the same workload

1. Capture compiler version, project, flags including cache mode, runtime,
   file counts, and machine or CI runner. Separate cold checks from warm
   incremental runs. Keep generated files and graph membership comparable.
2. Repeat measurements and compare medians or ranges. Separate checker
   results from lint, runtime tests and bundler performance.
3. Change one likely cause and re-check. Examples include widening a narrow
   hotspot contract, naming a repeated expensive type, reducing redundant
   project membership, or adopting already-appropriate project boundaries.
4. Keep traces and raw resolution output in ignored local storage. They can
   contain project paths and source-related metadata. Share measured totals
   and sanitized relevant evidence.

Treat `skipLibCheck`, stricter compiler flags, and graph changes as separate
policy or architecture decisions. A constant recursion depth or union size
does not predict check time across codebases.

[Compiler CLI options](https://www.typescriptlang.org/docs/handbook/compiler-options.html)
| [TypeScript performance guidance](https://github.com/microsoft/TypeScript/wiki/Performance)
| [TypeScript performance tracing](https://github.com/microsoft/TypeScript/wiki/Performance-Tracing)
