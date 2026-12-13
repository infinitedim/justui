# UI copy examples

| Surface | Draft | Revision | Why |
| --- | --- | --- | --- |
| Mixed contractions (`not-found-translations.ts`) | `This page is not part of JustUI.` + `Part 404 isn't on this runner.` | `This page isn't part of JustUI.` + `Part 404 isn't on this runner.` | Keeps contraction usage consistent across the same screen dictionary (or keeps both uncontracted). |
| Split sentence (`not-found-translations.ts`) | `thisPage: 'This page'` + `pathTail: " isn't in the registry..."` | `missingPath: "{path} isn't in the registry. Closest parts are on the runner above."` | Avoids fragile fragment concatenation so word order adapts cleanly across locales. |
| Brand capitalization (`site-translations.ts`) | `homeLabel: 'justui home'` | `homeLabel: 'JustUI home'` | Capitalizes `JustUI` in prose and accessible labels while reserving lowercase `justui` for CLI commands. |
| Actionable error (`kit-translations.ts` / forms) | `Invalid ID` | `Use lowercase letters, numbers, and underscores.` | Names the exact required format so users can recover instead of guessing from a generic error. |
| Pluralization and serial comma (`landing-translations.ts`, `components-page-translations.ts`) | `'{count} parts'` (for `0` or `1`); `'Each one works: click, drag or type.'` | `'0 parts'`, `'1 part'`, `'2 parts'`; `'Each one works: select, drag, or type.'` | Follows Unicode CLDR cardinal rules (`1` is singular; `0` and `>= 2` are plural), adds the serial comma, and uses input-neutral verbs. |

Preserve existing `{name}` placeholder names and counts in translation files
until the calling TypeScript contract is updated alongside the dictionary.
