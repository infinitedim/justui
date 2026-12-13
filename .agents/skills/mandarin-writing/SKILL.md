---
name: mandarin-writing
description: Write, translate, and review formal Simplified Chinese (zh-Hans) for developer documentation, product UI copy, and formal prose. Use for Mandarin register edits, translation fidelity, CJK typography, or JustUI cn MDX and dictionaries.
---

# Mandarin writing

Use [i18n](../i18n/SKILL.md) for shared localization workflows.

1. Identify the audience, target locale, deliverable, and source of truth.
   Default to modern Simplified Chinese and use the register suited to the task.
2. Preserve actors, objects, conditions, negation, modality, quantities, scope,
   causality, and temporal order. Preserve runtime identifiers, literal values,
   and placeholder names and counts.
3. Load the references below that apply. In JustUI, check actual repo conventions
   and the English source for the affected content before editing.
4. Compare the result with its source. Report unresolved meaning or technical
   discrepancies with the affected location.

| Task                                                       | Load                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Developer docs, tutorials, or API descriptions             | [Technical docs](references/technical-docs.md)                                   |
| UI labels, statuses, errors, or accessible names           | [UI copy](references/ui-copy.md)                                                 |
| Formal prose or register decisions                         | [Grammar and register](references/grammar-and-register.md)                       |
| Translation, bilingual review, or suspected translationese | [Translation review](references/translation-review.md)                           |
| New prose, numbers, punctuation, or typography review      | [Punctuation and numerals](references/punctuation-and-numerals.md)               |
| Any JustUI localization task                               | [JustUI profile](references/justui-profile.md)                                   |
| Shared terminology or a linguistic claim needing a source  | [Glossary](references/glossary.md) or [Bibliography](references/bibliography.md) |

For a decision that needs a worked example, use the matching
[docs](examples/docs-before-after.md), [UI](examples/ui-before-after.md), or
[review](examples/review-edge-cases.md) examples. The examples and references use
HTML entities for Han characters in Markdown source. Decode them when writing
plain prose or copy in a UTF-8 locale. Use the appropriate encoding at the
destination.

For JustUI file changes or snapshot audits, use the
[read-only checker](scripts/check-justui-copy.mjs) as described in the
[JustUI profile](references/justui-profile.md). Use editorial judgment for
style findings and the canonical tests for repo-wide verification.
