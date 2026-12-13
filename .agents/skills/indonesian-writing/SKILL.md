---
name: indonesian-writing
description: Write, translate, edit, and review technical Indonesian (id) for developer documentation and product UI. Use for Indonesian spelling, register, terminology, translation fidelity, or JustUI id MDX and dictionaries.
---

# Indonesian writing

Use [i18n](../i18n/SKILL.md) for shared localization workflows.

1. Identify the audience, surface, and source of truth. Use clear standard
   Indonesian for developer docs and concise, consistent Indonesian for UI.
2. Preserve actors, conditions, negation, modality, quantities, and sequence.
   Keep identifiers, commands, literal values, and placeholder counts exact.
3. Load the references that apply. For JustUI, read the affected code, the
   Indonesian content, and its English counterpart before revising.
4. Compare the result against the source and repo contracts. Report any
   unresolved difference in meaning or behavior with its location.

| Task                                          | Load                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| Guides, tutorials, or API prose               | [Technical docs](references/technical-docs.md)                                 |
| Labels, statuses, errors, or accessible names | [UI copy](references/ui-copy.md)                                               |
| Standard forms, voice, or choice of address   | [Grammar and register](references/grammar-and-register.md)                     |
| Bilingual review, rewrites, or translationese | [Translation review](references/translation-review.md)                         |
| Punctuation, numbers, units, or formatting    | [Punctuation and numerals](references/punctuation-and-numerals.md)             |
| Any JustUI docs or dictionary task            | [JustUI profile](references/justui-profile.md)                                 |
| Terms and language evidence                   | [Glossary](references/glossary.md), [Bibliography](references/bibliography.md) |

For worked revisions, read the [docs](examples/docs-before-after.md),
[UI](examples/ui-before-after.md), or [review](examples/review-edge-cases.md)
examples.

For JustUI copy changes, use the [read-only checker](scripts/check-indonesian-copy.mjs)
in `--changed` mode. Use `--ref HEAD` for a snapshot audit or `--strict` to
promote warnings. The [JustUI profile](references/justui-profile.md) explains
the checker and the canonical docs tests.
