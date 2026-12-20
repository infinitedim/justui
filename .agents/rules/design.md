---
trigger: model_decision
description: "Apply to any UI, visual, layout, motion, copy or accessibility work, in the docs site or in Flutter components."
---

# Design

Load the `ui-ux-expert` skill and its `references/justui-profile.md` for the process (design read, checklists).
This file holds the constraints.

## Unified identity: Ink and Paper

Both the docs site (`apps/docs`) and the Flutter library (`packages/tokens`,
`packages/core`) share one monochrome visual identity: Ink and Paper
(`prd/02-design-spec.md`), authored solely in
`packages/tokens/design/ink_and_paper.tokens.json` and generated into Dart,
CSS (`apps/docs/src/app/tokens.generated.css`), and TS
(`apps/docs/src/lib/tokens.generated.ts`).

- Type: Plus Jakarta Sans (400/500/600/700) for all UI, prose, labels, and
  metadata (`PlusJakartaSans` in Flutter). IBM Plex Mono (400/500) only for
  code, commands, terminal output, file paths, token/role names, and keys
  (`IBMPlexMono` in Flutter). Never load `IBM Plex Sans`.
- Colors (semantic roles): `canvas`, `surface`, `raised`, `sunken`, `hoverFill`,
  `selection`, `scrim`, `textPrimary`, `textSecondary`, `textTertiary`,
  `textDisabled`, `onInverse`, `borderSubtle`, `borderControl`, `focusRing`,
  `inverse`, `inverseHover`, `inversePressed`, `error`, `errorHover`,
  `errorTint`, `success`, `successTint`, `warning`, `warningTint`.
- Primary and selection: no accent color; primary actions and compact selected
  states use inversion (`inverse` / `onInverse`), or Rule A (`surface` fill,
  2.5px ink border, 4px ink shadow) under neobrutalism.
- Status colors: `error`, `success`, and `warning` appear only in validation
  messages, error borders, destructive actions, and alert/toast icons and
  titles, always paired with a distinct icon shape and text. Syntax
  highlighting (`justui-shiki-theme.ts` and `--just-syn-*`) reuses `error`
  (oxblood), `success` (bottle), and `warning` (cognac). `info` has no
  hue (uses `textPrimary`).
- Radius: `--just-radius-xs..2xl` (2, 4, 6, 12, 16, 24).
- Shadows: `xs`/`sm` flat and `md`..`xxl` single ink layer in default; solid
  ink offset shadows in neobrutalism.
- Spacing: 4px grid.

You may not add a new color, font, radius or shadow style. If a design needs
one, stop and propose it (value, token name, where it is used, why existing
tokens do not work). Raw numbers for layout and sizing are allowed. Raw color
values are authored only in `packages/tokens/design/ink_and_paper.tokens.json`.

## Presets

On the Ink and Paper pages, presets apply only to stage regions that
render demo parts; the page chrome is the same in every preset.

Every UI must look intentional in 4 combinations: default light, default
dark, neobrutalism light, neobrutalism dark.
Neobrutalism on the web mirrors Flutter: border width from
`--just-border-width`, borders in the primary text color, solid shadows, and a
press transform equal to the shadow offset.

## Anti-slop (never do these)

- Purple, violet or blue gradients; gradient text; glow and neon effects.
- Glassmorphism or backdrop blur used as decoration.
- Emoji as icons or bullets.
- Centered hero + floating pill badge + two buttons as the default layout.
- Rows of 3 equal cards with icon, title and one line of text.
- Cards inside cards. Every element in a rounded box with a shadow.
- The same radius and the same spacing everywhere with no rhythm.
- Low-contrast gray text on gray to look "subtle".
- Fake product shots made of gray div rectangles.
- Lorem ipsum or placeholder names in shipped UI.
- Filler copy: "seamless", "unlock", "supercharge", "next-level",
  "effortless", "beautifully crafted".

Intentional exceptions: the live component demos (the runner kit) are
product features, not decoration. Keep them; make them accurate.

## Layout and type

- Default to left-aligned content. Center only short, single-purpose blocks.
- Clear hierarchy through size and weight, not through more colors.
- At most 3 font sizes and 2 weights in one component; a page may use more.
- Line length for prose 60-80 characters.
- Use space to group; use borders only where grouping by space is not enough.
- Match the heading and button casing already used in the same section.

## Motion

- Landing page: expressive motion is allowed (entrance, stagger, interactive
  hero), using transform and opacity only, up to about 600ms.
- Landing exceptions (owner decision): the theme-switch page curl (WebGL,
  1250ms, falls back to a strip bend or a 220ms crossfade under reduced
  motion) and the 280vh sticky cut sequence (native scroll, finished layout
  at rest, not pinned under reduced motion). Landing motion may also use
  clip-path, filter and a pill's left/width.
- Docs pages: functional motion only, 200ms or less.
- Always honor `prefers-reduced-motion` (web) and `animations.resolve(context)`
  (Flutter). Reduced motion removes movement, not feedback.
- No scroll-jacking, no parallax on text, no animation that delays reading.

## Accessibility (WCAG 2.2 AAA text / AA controls)

- Text contrast 7:1 across all text roles and surfaces (WCAG 2.2 AAA 1.4.6);
  UI boundaries, icons, and focus rings 3:1 (focus ring 2px default, 2.5px
  neobrutalism, 3px high contrast). Compute ratios with
  the tokens helpers or a script; never state a number you did not compute.
- Full keyboard use, visible focus on every interactive element, logical tab
  order, no keyboard traps.
- Follow the WAI-ARIA Authoring Practices pattern for tabs, dialogs, menus,
  comboboxes, sliders and toggles. Native elements first.
- Target size: at least 24x24 CSS px everywhere; 44x44 for primary actions on
  touch layouts.
- Layout works from 360px wide with no horizontal page scroll; check 360,
  768 and 1280.
- Information never depends on color alone.

## Visual verification

- New page, new section or new component: open it with the Playwright MCP
  tools, capture the 4
  preset/theme combinations at 360, 768 and 1280 widths, review them against
  this file and the `ui-ux-expert` checklist, fix what fails, and say what
  you checked in the summary. Also add the Playwright visual snapshot test
  (see `docs-web.md`).
- Small changes (spacing, a color token swap, copy): confirm the change uses
  tokens and does not break the other preset. No full capture needed.
- Flutter components: run the component's scene in the `apps/showcase`
  harness with the dart MCP tools and check both presets in light and dark,
  with no runtime errors.
- Bridge scenes (`apps/showcase`): check them in the showcase harness and in
  their goldens, in the 4 combinations, and on the docs page that hosts
  them.
