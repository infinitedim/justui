---
name: english-writing
description: Write, edit, and review technical English (en-US) for developer documentation, product UI copy, and reference prose. Use for docs clarity, register, orthography, UI microcopy, or JustUI en MDX and translation dictionaries.
---

# English writing

1. Identify the audience, Diataxis mode, deliverable surface, and source of truth.
   Default to clear US English (`en-US`) in the register suited to the task.
2. Preserve actors, objects, conditions, negation, modality, quantities, causality,
   and temporal order. Keep runtime identifiers, literal values, and placeholder
   names and counts exact.
3. Load the references below that apply. In JustUI, inspect the relevant code
   and existing docs (`components/button.mdx` and `landing-translations.ts`)
   before editing.
4. Compare revisions against the source and repo contracts. Report unresolved
   meaning or technical discrepancies with the affected file and line.

| Task                                                  | Load                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| Developer docs, procedures, headings, or API prose    | [Technical docs](references/technical-docs.md)                                   |
| UI labels, errors, status text, or accessible names   | [UI copy](references/ui-copy.md)                                                 |
| Voice, tense, register, cohesion, or L1 calque checks | [Grammar and register](references/grammar-and-register.md)                       |
| Rewrites, bilingual checks, or translationese review  | [Translation review](references/translation-review.md)                           |
| Punctuation, hyphens, numerals, units, or inline code | [Punctuation and numerals](references/punctuation-and-numerals.md)               |
| Any JustUI docs or dictionary task                    | [JustUI profile](references/justui-profile.md)                                   |
| Canonical terms or research citations                 | [Glossary](references/glossary.md) or [Bibliography](references/bibliography.md) |

For worked revisions, read the [docs](examples/docs-before-after.md),
[UI](examples/ui-before-after.md), or [review](examples/review-edge-cases.md)
examples. Keep markdown and UI copy strictly plain ASCII where repo contracts
require it.

For JustUI file changes or snapshot audits, run the
[read-only checker](scripts/check-english-copy.mjs) as described in the
[JustUI profile](references/justui-profile.md) (`--changed`, `--ref HEAD`,
and optional `--strict`). Use editorial judgment for warning-level findings and
`bun run test` in `apps/docs` for canonical verification.
