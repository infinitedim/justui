# JustUI English

Start in the repository root. `apps/docs/src/lib/constants/i18n.ts` defines `en` as the
default locale and HTML language tag. Developer docs live under
`apps/docs/content/docs/en/`. Product UI copy lives in
`apps/docs/src/lib/constants/*-translations.ts` (`site-translations.ts`,
`landing-translations.ts`, `not-found-translations.ts`,
`components-page-translations.ts`, `kit-translations.ts`), with `{name}`
placeholders interpolated by `apps/docs/src/lib/helpers/format-message.ts`.

- **ASCII contract (`apps/docs/test/ascii-purity.test.ts`)**: All files under
  `content/docs/en/**/*.mdx`, `src/**/*.ts`, `src/**/*.tsx`, `src/**/*.css`,
  and `test/**/*.ts(x)` must contain zero bytes above `0x7F` (127). The paths
  `src/lib/constants/[a-z-]+-translations.ts` allow
  UTF-8 for `cn`, yet still ban `DISALLOWED_UNICODE` (`U+2013`, `U+2014`,
  `U+2018`-`U+201F`, `U+2026`, zero-width chars, bidi controls, `U+FEFF`).
  Write all English copy in plain ASCII using `-` or `to` for ranges, straight
  quotes (`"` and `'`), `...`, and `x`.
- **House voice and dialect**: Use US English (`en-US`) in prose (`color`,
  `gray`, `behavior`, `customize`, `initialize`). Follow the concise, present-
  tense benchmark in `apps/docs/content/docs/en/components/button.mdx` and
  `apps/docs/src/lib/constants/landing-translations.ts`. Cut marketing filler (`premium`,
  `seamlessly`, `simply`, `easily`, `please note`), `Let's`, `is designed to`,
  and timeless `will` or hypothetical `would`.
- **Headings and MDX contracts**: Omit duplicate `# Title` H1 headings right
  after frontmatter `title:` because Fumadocs renders `page.data.title` in
  `<DocsTitle>` (matching `button.mdx`, `guides/*`, and `tokens/*`). Write
  headings in sentence case without trailing `:`, using base imperative verbs
  for steps (`Set up`, `Add`). Keep `Tabs.items` matching `Tab.value` inside
  each tab group, and preserve frontmatter keys, routes, and fenced commands.
- **Contractions and interaction verbs**: Use uncontracted prose (`does not`,
  `cannot`) in docs and API specifications. Common two-word contractions
  (`don't`, `isn't`) are allowed in UI, landing, and 404 copy
  (`apps/docs/src/lib/constants/not-found-translations.ts`) if consistent across the
  same screen dictionary; never mix `is not` and `isn't` in one screen. Use
  input-neutral verbs (`Select`, `Choose`, `Open`, `Clear`) across Flutter and
  web docs; reserve `Tap` for touch-specific gestures and avoid `Click` for
  Flutter controls.
- **Identifiers and error copy**: Preserve Dart, Rust, and CLI identifiers
  verbatim (`Colors.grey`, `JustButton`, `justui add`), plus `{name}`
  placeholder names and counts. Use sentence case with actionable recovery in
  Dart assertions and Rust CLI errors (`packages/cli/src/commands/add.rs`).

## Checks

From the repository root, run the checker mode suited to the task:

```sh
bun .agents/skills/english-writing/scripts/check-english-copy.mts --changed
bun .agents/skills/english-writing/scripts/check-english-copy.mts --ref HEAD
bun .agents/skills/english-writing/scripts/check-english-copy.mts --changed --strict
```

`--changed` checks staged, unstaged, deleted, and untracked files against the
enforced contracts. `--ref` inspects a tracked git snapshot (such as `HEAD`).
`--strict` promotes editorial warnings to failures. Exit `0` indicates pass
or warnings (unless `--strict`), `1` indicates a required failure or
unavailable coverage, and `2` indicates invalid arguments. Run `bun run test`
from `apps/docs` for canonical verification of `test/ascii-purity.test.ts` and
the full docs test suite.
