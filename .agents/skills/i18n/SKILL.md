---
name: i18n
description: Plan and review internationalization and localization. Use to keep JustUI English, Indonesian, and Simplified Chinese docs or UI copy synchronized, review translations in either direction, or check locale files, formatting, and RTL behavior.
metadata:
  risk: safe
  source: community
  date_added: "2026-02-27"
---

# Internationalization and localization

Use [Translation sync](references/translation-sync.md) for shared decisions
about meaning, source revisions, and equivalence across JustUI locales.

| JustUI locale                             | Writing skill                                        |
| ----------------------------------------- | ---------------------------------------------------- |
| `en` (English)                            | [english-writing](../english-writing/SKILL.md)       |
| `id` (Indonesian)                         | [indonesian-writing](../indonesian-writing/SKILL.md) |
| `cn` (Simplified Chinese, HTML `zh-Hans`) | [mandarin-writing](../mandarin-writing/SKILL.md)     |

1. Identify the source, location, and context. Use the source specified
   for the task. Otherwise, use the approved draft that introduced the
   change. For existing JustUI copy with neither, start from `en`. Verify
   technical claims against the code.
2. Note the meaning that must travel with the text. Preserve who acts,
   what happens, when it applies, and whether it is required, optional,
   or forbidden. Keep literal identifiers and placeholder counts exact.
3. Write each target directly from the same source and use its writing
   skill for natural phrasing. Compare the actual target against the
   source. Use independent back-translation to investigate risky wording.
4. Run the relevant child checker and docs tests for file contracts.
   Resolve meaning changes before marking a locale synchronized. Report
   conflicts and unclear source text with their location.

Use [Round-trip review examples](examples/round-trip-review.md) for
worked cases in all six directions. Use [General i18n](references/general-i18n.md)
for locale resources, date and number formatting, fallback, and RTL.
