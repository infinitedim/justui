# JustUI Simplified Chinese

Start in the repo root. `apps/docs/src/lib/constants/i18n.ts` defines `cn` as the route
and content slug and `zh-Hans` as the HTML language tag. Read the English
counterpart in `apps/docs/content/docs/en/` and the target in `cn/`. Source UI
copy lives in the existing translation dictionaries and layout translation
overrides.

- Apply `apps/docs/test/ascii-purity.test.ts` to encoding decisions. Plain
  Mandarin punctuation such as U+3002, U+3001, U+FF0C, and U+FF1A fits copy in
  the allowed UTF-8 paths. Use straight quotes and `...` where appropriate.
  Read the canonical test for exceptions and disallowed source characters.
- Preserve fenced commands and Dart snippets, component names, and formatting
  that has runtime meaning. Keep frontmatter keys and verify page and link
  routes. For MDX tabs, the localized labels in `Tabs.items` must match the
  corresponding `Tab.value` within their own group. Check literal template
  fields against `apps/docs/src/lib/helpers/format-message.ts`.
- Use genuine docs or product wording as evidence for shared terms. Preserve
  user-visible names such as `Part 404` when they identify the same thing.

## Checks

From the repository root, run the mode appropriate to the task.

```sh
bun .agents/skills/mandarin-writing/scripts/check-justui-copy.mts --changed
bun .agents/skills/mandarin-writing/scripts/check-justui-copy.mts --ref HEAD
```

`--changed` reviews relevant staged, unstaged, deleted, and untracked copy
against its current locale peers. `--ref` reads the selected tracked snapshot.
Both read the relevant charset and placeholder contracts from their respective
source trees and use the locally installed parsers. Exit `0` covers passed
checks and editorial warnings, `1` indicates a required failure or unavailable
coverage, and `2` indicates an invalid invocation. The checker does not edit
files. Run `bun run test` from `apps/docs` for canonical verification of the
current checkout and check changed pages with the applicable repo checks.
