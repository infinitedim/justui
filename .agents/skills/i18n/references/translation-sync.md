# Synchronizing JustUI translations

## Set the source and scope

Use one source revision for the text under review. When the task specifies a
source, use that text in its original locale. Otherwise use the approved draft
that introduced the change, in any locale. For existing JustUI docs and UI
dictionaries without a specified source or approved draft, start with the
English peer. Review technical claims against the implementation or public
API. Treat a conflict between the source and observable behavior as
`Needs clarification` and show the conflicting evidence.

| Surface       | How to align peers                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| MDX           | Match the path relative to the locale folder and identify the corresponding section by purpose and position. Read the surrounding steps and code. |
| UI dictionary | Match the dictionary and full key path. Read its call site, current UI state, and the values used to fill placeholders.                           |
| New text      | Record the approved draft and intended placement. Use that context to resolve terms with multiple meanings.                                       |

For an approved meaning change, review both peers and update those authorized
by the task. Report any peer that still needs the change. For a wording-only
edit, compare the revision with the current meaning and keep the other peers
as they are when they already convey it.

## Capture the meaning before drafting

Keep a short note for the unit that could drift. Include only fields relevant
to the text. Use the note in the review or handoff, with the source still
available as evidence.

| Field         | Record                                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Source        | Locale, path and section or key, and commit or approved draft                                                               |
| Context       | Audience, screen or step, and what the reader can do or observe                                                             |
| Meaning       | Actor, action and object, polarity, permission or obligation, conditions and exceptions, scope, sequence, and quantities    |
| Invariants    | Product names, code identifiers, commands, route targets, configuration values, and placeholder names and occurrence counts |
| Clarification | Any ambiguity that could change what the reader does or expects                                                             |

Translate each target directly from that source and note. A target can use
its own word order, punctuation, and idiom. Use the language skill and the
product glossary for the target. Check existing copy for terms with a
surface-specific meaning, such as a button label versus a status.

## Review the target and the reverse direction

1. Compare the target itself with the source and note. Check that the same
   actions and outcomes follow under the same conditions. Watch for a
   sufficient condition being rewritten as a necessary condition, an option
   becoming a requirement, or a warning losing its negation.
2. For a risky passage, give a separate reviewer the target text, the
   requested source locale, and the context of use. Hold back the original
   phrasing and the expected meaning note until the reviewer has produced
   the reverse translation. If only a self-review is available, record that
   limitation with the result.
3. Compare the reverse translation with the original meaning. Investigate a
   discrepancy in the actual target before deciding where to revise it.
   Use direct review to catch issues the reverse phrasing can smooth over,
   including the wrong UI sense, an awkward register, or dropped detail.
   [Behr on limitations of back-translation](https://doi.org/10.1080/13645579.2016.1252188)
4. Record one semantic status per affected target. Include the source and
   target locations, the claim at issue, and a correction or question when
   applicable. Report file contract failures separately.

| Status                | When to use it                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Equivalent`          | The target conveys the same meaning in context. Natural paraphrases are acceptable.                                           |
| `Meaning shift`       | The target adds, drops, or changes a condition, claim, actor, quantity, or obligation. Fix that part and review it again.     |
| `Needs clarification` | Context or code does not settle a material ambiguity. Ask for the intended meaning and mark the affected translation pending. |

## Verify file contracts

Run the checkers for the affected locales from the repository root. The
English and Indonesian checkers support `--strict` for editorial warnings.
Use `--ref HEAD` in any checker to inspect the tracked snapshot, or choose
`--changed` for the working changes.

```sh
bun .agents/skills/english-writing/scripts/check-english-copy.mts --changed
bun .agents/skills/indonesian-writing/scripts/check-indonesian-copy.mts --changed
bun .agents/skills/mandarin-writing/scripts/check-justui-copy.mts --changed
```

These checkers cover structural signals such as encoding, dictionary keys,
placeholder counts, and MDX syntax. Compare the findings with the source
revision to identify existing drift. Resolve the semantic review separately
and run `bun run test` from `apps/docs` for the canonical docs checks.
Preserve the locale-specific encoding rules in the child profiles.

To check one dictionary, use its repository-relative path. The default reads
the worktree, including an unchanged or untracked dictionary. Add `--ref` to
read the tracked dictionary and contract files from a Git commit.

```sh
bun .agents/skills/i18n/scripts/check-dictionary.mts --file apps/docs/src/lib/constants/not-found-translations.ts
bun .agents/skills/i18n/scripts/check-dictionary.mts --file apps/docs/src/lib/constants/not-found-translations.ts --ref HEAD
```

The focused check accepts `apps/docs/src/lib/constants/*-translations.ts` dictionary
paths using lowercase letters and hyphens, including the layout overrides in
`layout-translations.ts`. It can also read the legacy dictionary locations in
Git snapshots. It applies the three child dictionary checks for keys,
field shapes, placeholder counts, encoding, and supported editorial signals
to the selected dictionary. It uses TypeScript from the installed docs
dependencies and accepts regular files up to 8 MiB, including the two
contract files. Contract failures and unavailable inputs exit with status

1. Warnings preserve status 0 and invalid arguments exit with status 2.

See [worked cases in all six directions](../examples/round-trip-review.md).
