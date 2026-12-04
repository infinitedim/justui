---
trigger: always_on
description: "How to plan, scope, test, commit and report any task in the JustUI repo."
---

# Workflow

## Planning

Every task starts with a plan. `orchestration.md` sets its depth (tier),
whether it runs solo or as a team, and how it is reviewed. Use the plan
template in the `justui-team` skill for Tier 1 and Tier 2.
Write the plan in the language of the user's request: Bahasa Indonesia when
the user writes in Bahasa Indonesia, and English when the user writes in English.

This is the one approval list; other files point here. Stop for approval
before editing when the plan is Tier 2, or the task:
- touches more than 3 files, or
- touches any red-zone path listed in `security.md`, or
- changes a public component API, the registry format, a config schema, CSP
  or headers, a tool version, a lockfile, or
- adds, removes or upgrades a dependency, or
- deletes or moves files.

Otherwise show the plan and continue. Build every Tier 1 and Tier 2 plan with
the `sequentialthinking` tool (`mcp.md`).

## Scope

- Do the task you were given. Nothing else.
- Allowed extras: lint fixes, typos and dead imports inside files you already
  edit for the task. List them in the summary.
- Anything else you notice (bugs, smells, outdated docs, wrong rules): report
  it under "Things you noticed", do not fix it.
- Do not reformat files you did not otherwise change.

## Ambiguity

When creating a plan and any question or hard-to-undo decision comes up
(public component API, registry or config schema, tool or SDK versions, CSP and
headers, deleting or moving files, anything in `security.md` red zones), run
interactive `grill-me` (`grilling` skill / `ask_question`, one question at a
time with a recommended answer) before finalizing the plan. Never add an open
questions section to a plan. For everything else, choose the most reasonable
reading, do it, and write the assumption in the summary.

## Tests

- Bug fix: write a test that reproduces the bug and fails first. Run it and
  show the failure. Then fix. Then show it passes. This applies to every area
  (Dart widget tests, Rust tests, Vitest, Playwright).
- New behavior gets tests in the same change.
- New docs page or new component demo: add or update a Playwright visual
  snapshot test for it (see `docs-web.md`).
- A failing test may only be skipped, deleted or have its expectation changed
  if you show the test itself is wrong. Explain why in the summary.
- Never mark a check as passed if you did not run it. If a check cannot run
  (missing SDK, no display, no network), write `not verified: <check>
  (<reason>)`.

## Verification

Run the commands from the Definition of done table in `AGENTS.md` for every
area you touched. Paste the command and the relevant result. For UI work, also
do the visual check in `design.md`.

## Git

- Commit locally after each step that builds and passes its checks. Coder
  subagents never commit; the orchestrator commits their units
  (`orchestration.md`, Commits).
- Conventional Commits: `type(scope): subject`, imperative, lowercase subject,
  no trailing period. Types: feat, fix, refactor, perf, test, docs, style,
  chore, ci, build. Scopes: core, tokens, cli, docs, showcase,
  sandbox, registry, tools, ci, rules.
- One logical change per commit. Do not mix refactors with behavior changes.
- Never push. Never force-push. Never amend or rebase commits that already
  exist on the remote.
- Never commit: audit or security reports, ad-hoc screenshots, `.env*`
  files, scratch files, build output (including `apps/docs/public/flutter/`).
  Playwright visual baselines next to their spec and Flutter golden PNGs next
  to the showcase golden tests are allowed.

## Changesets

User-facing changes need a changeset in the same commit series:
- `docs` package: `.changeset/<short-name>.md`
- `just_ui_core`, `just_ui_tokens`, `justui_cli`:
  `.changeset-polyglot/<short-name>.md`

```markdown
---
"just_ui_core": minor
---

One or two sentences describing the change for users.
```

Use `patch` for fixes, `minor` for new features or new components, `major` only
with approval.

## Single source of truth

- The component list, slugs, categories, files and dependencies come from
  `registry/index.json`. In the docs, use the generated data
  (`apps/docs/src/lib/components.generated.ts`) and regenerate it with
  `bun run generate:components`. Never type a component list by hand.
- When a fact already lives in code (versions, default paths, token values),
  read it from there or generate it. Do not copy it into a second place.

## Code shape (all languages)

- New files stay under 400 lines, new functions and methods under 60 lines.
  Existing large files are split only when you change them substantially.
- No swallowed errors. An empty `catch`/`catch (_)` or ignored `Result` is
  allowed only for an intentional fallback, with a comment saying what the
  fallback is and why it is safe.
- Comments explain why, not what. No narration, no duplicated doc comments.

## Rules maintenance

Do not edit `AGENTS.md`, `GEMINI.md` or anything in `.agents/rules/`,
`.agents/skills/` or `.agents/agents/`. If a rule is wrong, outdated or conflicts with the code,
add a "Proposed rule changes" section to your summary with the exact patch.

## Summary

End every task with the 5-part summary from `AGENTS.md` section 7.
