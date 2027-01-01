# JustUI Design Profile and Verification Gates

Project-specific profile for JustUI across `apps/docs`, `apps/showcase`,
`packages/core`, `packages/tokens`, and `apps/sandbox`.

**Authority order (`code > rules > profile`)**: `.agents/rules/design.md`,
`.agents/rules/flutter.md`, `.agents/rules/docs-web.md`, and `AGENTS.md` always
remain authoritative. If anything here conflicts with those rule files or source
code, follow the rule file and source code.

---

## 1. Surface Detection, Dials, and Evolve vs Overhaul

### Step 1: Write the Design Read First

Before touching UI code, write one line naming the target surface, mode, and
dials:

> Reading this as: <surface> for <audience>, mode <evolve|overhaul>,
> dials <variance>/<motion>/<density>.

| Surface              | Repo Path                                                                                             | Design Identity                                                             | Primary Job                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Landing              | `apps/docs/src/app/[lang]/page.tsx`                                                                   | Ink and Paper (`--ip-*`)                                                    | Explain JustUI in 10 seconds and route to CLI                      |
| Components catalog   | `apps/docs/src/app/[lang]/docs/components/page.tsx`                                                   | Ink and Paper (`--ip-*`)                                                    | Scan, filter, and compare components via `components.generated.ts` |
| Docs pages           | `apps/docs/src/app/[lang]/docs/(fumadocs)/[[...slug]]/page.tsx`, `apps/docs/content/docs/{en,id,cn}/` | Docs (`--just-*`); embedded demo stages use scoped Ink and Paper (`--ip-*`) | Read APIs, copy CLI/Dart snippets, inspect live demos              |
| 404 page             | `apps/docs/src/app/not-found.tsx`                                                                     | Ink and Paper (`--ip-*`)                                                    | Recover invalid component paths cleanly                            |
| Core Flutter widgets | `packages/core/lib/src/components/<name>/`                                                            | Library defaults (`JustThemeData` / `JustColorScheme`)                      | Ship accessible, theme-driven source-copied components             |
| Showcase bridge      | `apps/showcase/lib/`                                                                                  | Ink and Paper (`ink_paper_tokens.dart`) over `packages/core`                | Render live Flutter Wasm components inside docs stages             |
| CLI sandbox          | `apps/sandbox/`                                                                                       | Generated CLI output only                                                   | Never hand-edit `lib/{core,tokens,widgets}`                        |

**Audience**: Flutter engineers evaluating a shadcn-style source-copied widget
library. They verify code accuracy, distrust marketing fluff, and inspect
spacing, focus states, and real APIs.

### Step 2: Dials (1 to 10)

- **Variance** (`1` strict symmetry .. `10` asymmetric editorial), **Motion**
  (`1` static .. `10` expressive), **Density** (`1` airy .. `10` packed).
- Contrast is **not** a tunable dial below WCAG 2.2 AA (`4.5:1` text, `3:1`
  large text and UI boundaries; see `JustThemeData.applyHighContrastOverrides()`
  for high-contrast OS mode).

| Surface             | Variance                   | Motion                        | Density             | Rule Constraint                                                                                 |
| ------------------- | -------------------------- | ----------------------------- | ------------------- | ----------------------------------------------------------------------------------------------- |
| Landing             | 7                          | 6                             | 4                   | Expressive motion allowed (`<= 600 ms`, transform/opacity; plus documented curl/cut exceptions) |
| Catalog             | 4                          | 3                             | 6                   | Functional motion only (`<= 200 ms`)                                                            |
| Docs page           | 3                          | 2                             | 5                   | Functional motion only (`<= 200 ms`); prose `60-80 ch`                                          |
| Flutter core widget | Follows sibling components | `animations.resolve(context)` | `JustSpacingScheme` | Never copy docs-site `--just-*` or `--ip-*` identity into library defaults                      |

### Step 3: Mode (`evolve` vs `overhaul`) and Anti-Slop

- **Evolve (default)**: preserve route slugs, locale structure (`en`, `id`, `cn`),
  navigation labels, copy voice, CLI flags, component public APIs, and locked
  tokens. Improve in order and stop when done:
  1. typography hierarchy, 2. spacing/rhythm, 3. color within locked tokens,
  2. interaction states, 5. section recomposition, 6. replacing unfixable blocks.
- **Overhaul**: only when explicitly requested; replaces layout structure while
  keeping content and locked tokens unless token edits are separately approved.
- **Hard bans (`design.md`)**: no purple/violet/blue gradients, gradient text,
  glow/neon effects, decorative glassmorphism/backdrop-blur, emoji icons/bullets,
  centered hero + floating pill + two buttons default, 3-equal-card icon rows,
  cards inside cards, placeholder/lorem copy, or marketing filler ("seamless",
  "unlock", "supercharge", "next-level", "effortless", "beautifully crafted").
- **Docs copy & i18n (`docs-web.md`)**: `src/`, `content/`, and `test/` must be
  100% plain ASCII; update `en`, `id` (casual-professional "kamu", English
  technical terms), and `cn` per `docs-web.md` rules without hardcoding UI copy.

---

## 2. Locked Token Identities and 4 Preset/Theme Combos

Every UI surface on `apps/docs` and `apps/showcase` must look intentional across
4 valid combinations: **default light**, **default dark**, **neobrutalism
light**, and **neobrutalism dark**.

### A. Docs Identity (`--just-*` in `apps/docs/src/app/globals.css`)

- **Fonts**: `IBM Plex Sans` (`400/500/600/700`) for UI/text; `IBM Plex Mono`
  (`400/500`) for code, terminal output, token names, and tabular numbers.
- **Accent**: `--just-accent: #a3e635`, `-light: #bef264`, `-dark: #84cc16`,
  `-deep: #65a30d`, `-muted: rgba(163, 230, 53, 0.12)`. Accent as text on light
  must use `--just-accent-text: #4d7c0f` (never raw `#a3e635`); dark uses `#a3e635`.
- **Radii & Spacing**: 4px grid; `--just-radius-xs..2xl` (`2, 4, 6, 12, 16, 24`
  in default; `0px` in neobrutalism except pills/circles).

| Token (`globals.css`)   | Default Light (`.preset-default`) | Default Dark (`.dark .preset-default`) | Neobrutalism Light (`.theme-neobrutalism`) | Neobrutalism Dark (`.dark .theme-neobrutalism`) |
| ----------------------- | --------------------------------- | -------------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| `--just-background`     | `#f8fafc`                         | `#18181b`                              | `#fff8e7`                                  | `#1a1a1a`                                       |
| `--just-card-bg`        | `#ffffff`                         | `#27272a`                              | `#ffffff`                                  | `#262626`                                       |
| `--just-text-primary`   | `#18181b`                         | `#f8fafc`                              | `#000000`                                  | `#ffffff`                                       |
| `--just-text-secondary` | `#4f4f4f`                         | `#bdbdbd`                              | `#222222`                                  | `#cccccc`                                       |
| `--just-text-muted`     | `#6b6b6b`                         | `#9a9a9f`                              | `#555555`                                  | `#a8a8a8`                                       |
| `--just-border`         | `#e0e0e0`                         | `#333333`                              | `#000000`                                  | `#ffffff`                                       |
| `--just-border-width`   | `1px`                             | `1px`                                  | `2.5px`                                    | `2.5px`                                         |
| `--just-accent-text`    | `#4d7c0f`                         | `#a3e635`                              | `#000000`                                  | `#a3e635`                                       |

### B. Ink and Paper Identity (`--ip-*` in `apps/docs/src/app/globals.css`)

- **Fonts**: `Plus Jakarta Sans` (`400/500/600/700`) for all UI text, labels,
  and metadata; `IBM Plex Mono` (`400/500`) only for commands, code, paths, token
  names, and keys.
- **Color discipline**: zero accent color. Semantic status colors (`--ip-error`,
  `--ip-success`, `--ip-warning`) appear only for validation, destructive
  actions, and alert/toast icons and titles.
- **Preset scoping**: `.preset-default` / `.theme-neobrutalism` via
  `presetScopeClass()` (`apps/docs/src/lib/presets.ts`) apply only to stage
  regions rendering component parts, never on `<html>` or `<body>`.
- **Verified palette (`globals.css` & `apps/showcase/lib/theme/ink_paper_tokens.dart`)**:
  - Light (`.ink-paper`): `--ip-canvas: #fbfaf8`, `--ip-surface: #ffffff`,
    `--ip-sunken: #f3f1ef`, `--ip-text-primary: #11100f`,
    `--ip-text-secondary: #42413f`, `--ip-text-tertiary: #51504d`,
    `--ip-border-subtle: #e1dfdd`, `--ip-border-control: #81807d`,
    `--ip-inverse: #11100f`, `--ip-on-inverse: #fbfaf8`.
  - Dark (`.dark .ink-paper`, `.ink-paper-invert`): `--ip-canvas: #0d0c0a`,
    `--ip-surface: #151412`, `--ip-raised: #1d1c1a`, `--ip-sunken: #090807`,
    `--ip-text-primary: #f1f0ee`, `--ip-text-secondary: #c4c2c0`,
    `--ip-text-tertiary: #aeaca9`, `--ip-border-subtle: #2b2a28`,
    `--ip-border-control: #767472`, `--ip-inverse: #f1f0ee`,
    `--ip-on-inverse: #0d0c0a`.

### C. Core Library Defaults (`packages/tokens`, `packages/core`)

- Keep library defaults distinct from docs chrome: `JustTypo.fontFamily` is
  `'Inter'` (`monoFontFamily = 'JetBrains Mono'`), `JustColorSemanticLight` /
  `JustColorSemanticDark` map Slate/Blue scales from `JustColorPalette`, and
  `JustColors.neobrutalismLight()` (`#FFF8E7`, `#000000`) /
  `JustColors.neobrutalismDark()` (`#1A1A1A`, `#FFFFFF`) plus
  `JustThemeData.fromSeed(...)` serve user apps.
- Never add third-party pub dependencies to `packages/core` or
  `packages/tokens`. Never export component files from
  `packages/core/lib/just_ui_core.dart`, and never edit or remove
  `// CLI:REGISTER_EXTENSIONS` in
  `packages/core/lib/src/theme/theme_data_material.dart`.

---

## 3. Neobrutalism and Flutter Core Mechanics

Follow `.agents/rules/flutter.md` whenever editing `packages/core` or `apps/showcase`:

- **4-file component layout**: `packages/core/lib/src/components/<name>/` with
  `just_<name>.dart`, `just_<name>_style.dart`, `just_<name>_variants.dart`,
  `just_<name>_theme.dart` (optional private `_<name>_<part>.dart`).
- **Preset routing via `JustPresetTokens`**: route style differences through
  `DefaultPresetTokens` / `NeobrutalismPresetTokens` in
  `packages/core/lib/src/theme/preset_tokens.dart` (`context.justPresetTokens`).
  Do not add new `context.justPreset == .neobrutalism` branches in components.
- **Neobrutalism geometry & borders**:
  - `borderWidth = 2.5` on containers and controls (`emphasizedBorderWidth = 3.0`
    only for emphasized elements like active sidebar accent and selected table
    row).
  - Borders always use `colors.textPrimary` (`#000000` light / `#FFFFFF` dark)
    in every state; never tint borders to primary or accent colors.
  - Corners are crisp (`BorderRadius.zero`), except `isPill: true` / `isCircle: true`
    which resolve to `BorderRadius.all(radius.full)`.
  - Flutter paints borders inside the box: in tight containers (switch thumb,
    checkbox mark), subtract `2 * borderWidth` from inner dimensions and offset
    by `borderWidth`.
- **Press & shadow sync**:
  - In Flutter, `NeobrutalismPresetTokens.buildPressEffect` translates by
    `Offset(4.0, 4.0)` (matching `JustThemeData.shadowOffset`) while
    `resolveShadow(..., isPressed: true)` collapses shadows to `const <BoxShadow>[]`,
    both animated with `animations.instant` (`40ms` linear in
    `JustMotionProfile.neobrutalism`).
  - On web (`globals.css`), `.just-press` applies `translate(4px, 4px)` and
    `box-shadow: none` with `0ms` transition under `.theme-neobrutalism`.
- **Aspect-scoped theme reads**:
  - In `build()`, read only required aspects: `context.justColors`,
    `context.justTypo`, `context.justSpacing`, `context.justRadius`,
    `context.justShadows`, `context.justMotion` (`animations.resolve(context)`),
    `context.justPresetTokens`. Avoid `context.justTheme` in small widgets and
    never add raw `JustThemeProvider.of(context)` calls without an `aspect`.
  - Inside tap/gesture callbacks, call `context.readTheme()`.
- **Dart 3.14+ syntax & focus**:
  - Use `class const JustWidget({...})`, dot shorthands (`.all(radius.lg)`,
    `.symmetric(...)`, `.w600`), `color.withValues(alpha: x)` (never
    `withOpacity`), `import 'package:flutter/material.dart' show Theme;`, and
    `FocusIndicator` (`_shared_focus_indicator.dart`) for consistent focus rings.

---

## 4. Contrast Helpers and Verification Gates

### Contrast Calculation (`packages/tokens` and `ui_ux_check.py`)

Never guess or state an uncomputed contrast ratio.

- **In Dart / Flutter** (`packages/tokens/lib/src/colors/colors_accessibility.dart`):
  `extension JustColorAccessibility on Color` provides:
  - `double contrastRatioWith(Color other)` (uses `Color.computeLuminance()`,
    returns `1.0` to `21.0`).
  - `bool isAccessibleWith(Color other, {bool isLargeText = false})` (`>= 4.5`
    normal text, `>= 3.0` large text `18pt/24px` or bold `14pt/18.67px`; doc
    note cites WCAG 2.0 contrast calculation).
- **In CLI preflight checks**, run `.agents/skills/ui-ux-expert/scripts/ui_ux_check.py`
  (`contrast`, `target`, `prose`, `audit`, `--json`) to measure contrast and
  target dimensions and flag prose readability heuristics. Verify spacing
  exceptions and text-spacing overrides in the browser.

### Docs Site Visual & Functional Gate (`apps/docs`)

1. Open the page with **Playwright MCP** across all 4 combinations (`default` /
   `neobrutalism` x `light` / `dark`) at `360`, `768`, and `1280` px widths
   (zero horizontal overflow). Save temporary shots to `.agents/tmp/screenshots/`
   (never commit them).
2. Inspect `browser_snapshot` (roles, accessible names, tab order), keyboard
   paths (`Tab`, `Enter`, `Space`, `Escape`), `browser_emulate_media`
   (`colorScheme: 'dark'`, `reducedMotion: 'reduce'`), zero
   `browser_console_messages` errors, and zero failed/CSP-violating
   `browser_network_requests`.
3. Add or update Playwright e2e / visual snapshots in `apps/docs/e2e/`
   (`accessibility.spec.ts` with `@axe-core/playwright`; `visual-snapshots.spec.ts`
   with `maxDiffPixelRatio: 0.01`, masked live Flutter hosts + blocked
   `/flutter/**` fallback run).
4. Run repo checks in `apps/docs`: `bun run lint`, `bun run type-check`,
   `bun run test` (includes `test/ascii-purity.test.ts`), `bun run build`,
   `bun run generate:components -- --check`, `bun run budget:check`.

### Flutter Showcase & Core Gates (`packages/core`, `apps/showcase`, `apps/sandbox`)

1. **Core & Tokens**: `melos exec --flutter -- "flutter analyze ."`,
   `melos exec --flutter --dir-exists="test" -- "flutter test"`,
   `melos exec --no-flutter --dir-exists="test" -- "dart test"`,
   `dart format --set-exit-if-changed .`, and
   `dart run tools/generate_checksums.dart --dry-run` (regenerate `registry/`
   and `apps/sandbox` when core changes; never hand-edit either).
2. **Showcase Bridge (`apps/showcase`)**: one `MaterialApp(title: null)` per
   view, `SemanticsBinding.instance.ensureSemantics()`, fixed `320 x 344` host
   box (`280 x 328` scene bounds via `test/scenes/stage_heights_test.dart`),
   clean `get_runtime_errors` via Dart MCP in all 4 preset/theme combos, golden
   tests under Linux `.fvmrc` Flutter, plus `bun run flutter:build` and
   `bun run flutter:budget` in `apps/docs`.
