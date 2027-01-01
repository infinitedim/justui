# Completeness and Placeholders

Treat every omitted branch, placeholder comment, and stub body as a broken
deliverable. Completeness requires implementing every requested behavior,
error path, cleanup step, and boundary check while distinguishing real
omissions from valid language syntax.

## Failure taxonomy and policy

| Category                  | Examples                                                                                                         | Default | With `--strict` |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------- | --------------- |
| Omission comments         | `// ...`, `/* ... */`, `# ...`, `-- ...`, `<!-- ... -->`, `// rest of code`, `// implement here`                 | `FAIL`  | `FAIL`          |
| Pattern-skip comments     | `// similar to above`, `// continue pattern`, `// add more as needed`, `// remaining unchanged`, `// existing`   | `FAIL`  | `FAIL`          |
| Unimplemented stubs       | `todo!()`, `unimplemented!()`, `UnimplementedError`, `NotImplementedError`, `throw new Error('Not implemented')` | `FAIL`  | `FAIL`          |
| Bare Python stub ellipsis | Standalone `...` statement in a `.py` implementation file                                                        | `FAIL`  | `FAIL`          |
| Bare deferred markers     | `TODO`, `FIXME`, `TBD`, `XXX` without a tracked issue or ticket key                                              | `FAIL`  | `FAIL`          |
| Ticketed deferred markers | `TODO(#123)`, `TODO(CORE-42)`, `FIXME(AUTH-19)` referencing a tracked issue                                      | `WARN`  | `FAIL`          |
| Prose truncation phrases  | `for brevity`, `omitted for brevity`, `left as an exercise`, `let me know if you want me to continue`            | `FAIL`  | `FAIL`          |
| Table or list ellipsis    | `\| ... \|`, `- ...`, `* ...`, `1. ...` as placeholder rows or items                                             | `FAIL`  | `FAIL`          |

## Why placeholder comments fail in production

- **Silent data or logic loss**: replacing unchanged sections with `// ...` or
  `// existing code` destroys imports, error guards, and invariants when a user
  or tool applies the full file.
- **Hidden unimplemented paths**: `todo!()`, `unimplemented!()`, and
  `UnimplementedError` compile cleanly while crashing at runtime on edge cases,
  alternate enum variants, or failure recovery paths.
- **Asymmetric quality decay**: completing the first two variants or handlers
  and summarizing the rest (`similarly for the remaining`) leaves callers with
  broken contracts and mismatched signatures.

## Valid language syntax vs placeholders

Never confuse valid language constructs with omission placeholders:

| Construct                        | Language         | Treatment | Boundary rule                                                                    |
| -------------------------------- | ---------------- | --------- | -------------------------------------------------------------------------------- |
| Spread and rest (`...args`)      | JS, TS, Dart     | Valid     | Attached to an identifier, expression, or collection element (`{ ...a }`)        |
| Ranges and struct update (`..`)  | Rust             | Valid     | Double-dot operator (`0..n`, `0..=n`, `..Default::default()`, `..rest`)          |
| Type stub ellipsis (`...`)       | Python `.pyi`    | Valid     | Permitted inside `.pyi` stub files, `@overload`, `Protocol`, or slice indexing   |
| Variadic parameters (`*args`)    | Python, C, Shell | Valid     | Signature syntax, not omitted body statements                                    |
| Quoted literals and inline code  | Docs, tests      | Valid     | Literal tokens inside strings (`"..."`), regexes, or inline backticks            |
| `pass` in exception/marker types | Python           | Context   | Valid in empty custom exceptions; avoid empty `pass` stubs in business functions |

## Handling deferred work cleanly

1. **Finish the scoped behavior now**: if the requested task requires a feature,
   error branch, or test, implement it completely instead of leaving `TODO`.
2. **Preserve pre-existing tracked markers**: when editing an existing file for
   an unrelated change, do not invent new `TODO` items; keep pre-existing
   ticketed markers (`TODO(#123)`) intact and report unrelated debt separately.
3. **Require an explicit ticket for unavoidable follow-ups**: only leave a
   deferred marker when the work is explicitly out of scope and tracked under a
   verified issue ID (`TODO(#123)` or `TODO(PROJ-42)`). Never invent fake issue
   numbers.
4. **Never stub out blocked checks**: if an API key, SDK, or permission is
   missing, stop and report the exact blocker rather than filling the file with
   `unimplemented!()` or `throw UnimplementedError()`.
