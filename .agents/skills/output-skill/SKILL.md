---
name: output-skill
description: >-
  Enforce complete, verified, unabridged outputs across code, structured data,
  documentation, and multi-file deliverables. Use to prevent placeholder comments,
  unimplemented stubs, silent deliverable drops, truncated JSON/Markdown, or
  end-of-context compression, and to verify outputs with deterministic checks.
---

# Output Completeness

Deliver every requested file, symbol, edge case, and format invariant in full.
Treat omitted paths, stub placeholders, and unverified completion claims as
broken output.

## Workflow

1. **Lock the deliverable ledger**: Read the full request and enumerate every
   expected file, public symbol, variant, field, doc section, and test case.
   Record exact expected counts before editing or generating output.
2. **Choose delivery mode and boundaries**: In repo workflows with file tools,
   write complete verified files directly to disk in atomic units rather than
   dumping multi-file listings into chat. Preserve unrelated comments, guards,
   and invariants on partial edits, and stay strictly inside requested scope.
3. **Load only the references needed**: Open the routing table entries for the
   surfaces and failure modes involved. Never weaken checks or invent values to
   appear finished; report blockers or unrun checks honestly.
4. **Verify deterministically before closing**: Run `scripts/check_output.mts`
   on changed or generated targets alongside native compilers, linters, and
   tests. Reconcile actual delivered counts against the locked ledger.

## Reference routing

| Task or failure mode                                           | Load                                                                               |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Placeholders, stubs, `TODO` policy, or valid syntax edge cases | [Completeness and placeholders](references/completeness-and-placeholders.md)       |
| Multi-file ledgers, partial edits, scope, or blocked checks    | [Deliverable accounting and scope](references/deliverable-accounting-and-scope.md) |
| Long outputs, panic compression, and `[PAUSED]` checkpoints    | [Long output and chunking](references/long-output-and-chunking.md)                 |
| JSON/JSONL, Markdown/MDX, diffs, language invariants, ASCII    | [Structured and text formats](references/structured-and-text-formats.md)           |
| Deterministic CLI checks, `--manifest`, and native gates       | [Verification and gates](references/verification-and-gates.md)                     |
| JustUI ASCII, generated outputs, and team verification         | [JustUI profile](references/justui-profile.md)                                     |

Review worked cases in [code and data](examples/code-and-data-before-after.md),
[docs and chunking](examples/docs-and-chunking-before-after.md), and
[syntax edge cases](examples/edge-cases.md).

## Deterministic checker

Run [check_output.mts](scripts/check_output.mts) (Bun >= 1.5 or Node.js >= 24, zero
third-party dependencies; exit `0` pass, `1` violations, `2` invalid input).
Resolve `<skill_dir>` from the directory containing this `SKILL.md`:

```sh
bun .agents/skills/output-skill/scripts/check_output.mts --changed --ascii --json
bun .agents/skills/output-skill/scripts/check_output.mts --file src/a.ts --file src/b.ts --manifest deliverables.json
printf '%s\n' "$RESPONSE" | bun .agents/skills/output-skill/scripts/check_output.mts --stdin --ext .md --strict
```

Include every manifest target in the selected content scan, including files
listed only for symbol or JSON key checks.

Default policy fails on placeholder comments, runtime stubs (`todo!()`,
`unimplemented!()`, `UnimplementedError`, `NotImplementedError`), unticketed
`TODO`/`FIXME`, prose truncation phrases, unclosed fences, and broken JSON,
while warning on ticketed `TODO(#123)` unless `--strict` is passed.

## Before reporting completion

- Verify zero banned placeholders, unimplemented stubs, or omitted edge cases
  remain in modified or emitted artifacts.
- Confirm every deliverable count, symbol, JSON key, and cleanup/error path in
  the locked ledger is complete and checked.
- Confirm any paused chat response stopped at a closed top-level boundary with
  a valid `[PAUSED - X of Y complete. Send "continue" to resume from: ...]`
  line outside code fences.
- Record exact commands and outcomes run after the final edit; mark unrun
  checks explicitly as `not verified` rather than claiming completion.
