# Verification

Use this reference for regression fixtures and for choosing the checks that
prove a TypeScript change works.

## Match the evidence to the promise

| Change                                | Minimum evidence for the relevant claim                                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| App-level signature or implementation | Canonical project type-check and the closest behavioral regression test.                                                            |
| Public inference or constraints       | One valid consumer, one invalid consumer, and an assertion on the type the valid call or property exposes.                          |
| Parser or transport boundary          | Runtime tests checking accepted and rejected payloads, plus compatibility fixtures where older data is supported.                   |
| Package exports or declarations       | Inspect published artifacts, then compile and run consumers through supported export conditions.                                    |
| Build or platform settings            | Check with the actual framework, runtime, and project graph. Confirm that feature flags and generated types match the normal build. |
| Checker performance                   | Comparable repeated measurements with the compiler version, configuration, workload and cache state recorded.                       |

For negative type tests, prefer a one-purpose `@ts-expect-error` with a
specific reason. A directive verifies that some diagnostic occurs on its
line. To verify a particular code, run the case independently and inspect
the compiler diagnostic. Keep positive inference assertions separate from
negative statements so an unrelated error cannot satisfy the intent.

```ts
function readTheme(): "light" | "dark" {
  return "light";
}

type Assert<T extends true> = T;
type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type ResultIsTheme = Assert<
  Equal<ReturnType<typeof readTheme>, "light" | "dark">
>;

// @ts-expect-error The public result type excludes numeric themes.
const numericTheme: ReturnType<typeof readTheme> = 0;
```

Runtime test runs can transpile without type-checking. For Vitest type tests,
ensure the chosen config or CLI mode includes type testing and discovers the
type-test files. A local `tsc --project` fixture is another option. Use the
same strictness settings as the relevant production contract, and test public
library declarations from the consumer context when possible.

## Check the skill changes

From the workspace root, these package checks use tools already installed in
JustUI. The fixture uses the local SDK, so record its version when reporting
results.

```sh
python3 -B -m unittest discover -s .agents/skills/typescript-expert/test -p 'test_*.py'
node apps/docs/node_modules/typescript/bin/tsc --project .agents/skills/typescript-expert/test/tsconfig.json
git diff --check
```

Record actual command outcomes and the config/version used. Discovery of the
skill proves registration. Compiler fixtures prove the examples on the
reported compiler. A cross-model evaluation needs its own recorded run.

[Directive behavior](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-9.html#-ts-expect-error-comments)
| [Vitest type testing](https://vitest.dev/guide/testing-types)
