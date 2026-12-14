# Deliverable Accounting and Scope

Complete output means delivering 100% of what was requested without silent
omissions, dropped edge cases, or unrequested scope drift. Track every
deliverable explicitly from prompt intake through final verification.

## Deliverable ledger workflow

Before writing code, prose, or structured data, extract a concrete ledger:

1. **Enumerate every requested artifact**: file paths, modules, components,
   docs pages, locale files, or standalone sections.
2. **Enumerate internal contracts per artifact**: exported symbols, public
   methods, enum variants, CLI flags, schema fields, translation keys, or test
   cases.
3. **Lock expected counts**: record exact expected counts (`N` files, `M`
   variants, `K` keys) before building so end-of-response drift cannot drop the
   last items silently.
4. **Verify 1:1 parity at close**: cross-check every ledger item against files
   written on disk or emitted sections, and use `--manifest` in
   `scripts/check_output.mjs` when automating multi-file delivery checks.

## Full files vs targeted edits

Choose the output representation that matches the tool and user request:

| Situation                          | Required approach                                                                  | Failure to avoid                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Creating a new file                | Write the entire file from imports/header to EOF, including error handling & tests | Emitting a skeleton or leaving functions unimplemented         |
| Targeted edit via patch/edit tool  | Edit only the target hunk; leave unrelated code, comments, and formatting intact   | Replacing an entire file with `// existing code ...` comments  |
| Full-file output requested in chat | Emit the complete runnable file from line 1 to the last line                       | Showing only changed hunks with `// ...` for untouched imports |
| Multi-file refactor or migration   | Update every caller, barrel, test, and schema reference listed in scope            | Updating the definition and leaving callers broken or skipped  |

## Preserving invariants during modification

- **Preserve unrelated comments and docstrings**: never strip existing inline
  rationale comments or public documentation unless your edit invalidates them.
- **Preserve failure and cleanup paths**: retain existing validation, error
  propagation, lock release, stream closing, and `dispose()` calls when
  refactoring surrounding logic.
- **No silent field or row drops**: when transforming JSON, YAML, CSV, tables,
  or translation dictionaries, confirm key and row counts before and after
  transformation.

## Scope discipline without bloat

Completeness applies strictly inside the agreed task scope:

- **Complete the requested scope thoroughly**: handle boundary inputs, error
  recovery, cleanup, and matching tests for the requested behavior.
- **Do not expand scope unasked**: do not add speculative features, unrelated
  file reformatting, or unrequested refactors to neighboring modules.
- **Report out-of-scope defects separately**: if you discover bugs or technical
  debt outside the task scope, list the exact file, line, and observation in
  your summary without editing unrelated code.

## Truthfulness when blocked or unverified

Completeness never permits fabricating evidence or hiding gaps:

- **Never fake verification**: only report tests, builds, or lints as passing
  after executing them on the final edited state and observing all cases pass.
- **State exact scope of partial runs**: when tests run with a filter, mock, or
  host limitation, state the exact scope and mark skipped environments as
  `not verified: <check> (<reason>)`.
- **Never mask missing data**: if a required input, field, or external spec is
  unavailable, mark it `UNAVAILABLE` or stop and ask instead of inventing a
  plausible placeholder value.
