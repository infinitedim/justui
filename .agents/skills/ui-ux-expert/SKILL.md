---
name: ui-ux-expert
description: Evidence-based UI/UX architecture, visual hierarchy, typography, contrast, interaction physics, accessibility (WCAG 2.2 AA and WAI-ARIA), and reduced-motion guidance across React/Modern Web, Flutter, and JustUI surfaces.
---

# UI/UX Expert

Design and build readable, ergonomic, accessible interfaces grounded in empirical human-factors research. Repo rules and shipped code override generic skill guidance (`code > rules > skill`).

## Workflow

1. **Identify surface & posture**: Determine target platform (`React / Modern Web`, `Flutter`, or a `JustUI` surface) and primary grip/viewport posture. In JustUI repos, read `.agents/rules/design.md` and [justui-profile.md](references/justui-profile.md) before touching tokens or layouts.
2. **Design from human-factors limits**. Cap unchunked groups at `3-5` items and support progressive disclosure for novices while keeping expert shortcuts. Aim for `50-75` characters per line in continuous Latin prose. Meet WCAG 2.2 AA contrast and aim for `44x44` CSS px touch targets (`48x48` dp on Material). WCAG 2.2 SC 2.5.8 uses a `24x24` CSS px size floor and defines exceptions.
3. **Implement with native platform parity**: Use native HTML/ARIA widgets, logical CSS, and React SSR-safe `useId()` on Web; use `Semantics`, `MergeSemantics`, `Focus`/`onKeyEvent`, `WidgetState`, `TextScaler`, and aspect `MediaQuery.*Of` on Flutter alongside `flutter-expert`.
4. **Verify objectively**: Run `scripts/ui_ux_check.py` for contrast, target sizes, and line measure; verify Web ARIA snapshots, `@axe-core/playwright`, viewports (`360`/`768`/`1280`), dark mode, and reduced motion; verify Flutter `meetsGuideline` and `SemanticsBinding.instance.ensureSemantics()` on Web.

## References

Load only the references needed for the task:

| Domain                 | Reference                                                             | Use When                                                                                   |
| ---------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Cognition & Layout     | [cognition-and-hierarchy.md](references/cognition-and-hierarchy.md)   | Working-memory limits, cognitive load, scanning patterns, Gestalt grouping                 |
| Type & Contrast        | [typography-and-contrast.md](references/typography-and-contrast.md)   | Line length, spacing, stroke weights, WCAG 2.2 contrast math, polarity, CVD                |
| Interaction & Forms    | [interaction-and-forms.md](references/interaction-and-forms.md)       | Fitts's Law, target tiers, grip zones, choice overload, latency, form validation           |
| Accessibility & Motion | [accessibility-and-motion.md](references/accessibility-and-motion.md) | WCAG 2.2 criteria, WAI-ARIA APG roles/keyboard contracts, vestibular safety                |
| React & Modern Web     | [react-and-web.md](references/react-and-web.md)                       | Semantic HTML, `<dialog>`/`popover`/`inert`, React 19 `useId`/`Suspense`, Playwright + axe |
| Flutter UI & A11y      | [flutter-ui-and-a11y.md](references/flutter-ui-and-a11y.md)           | `Semantics`, `liveRegion`, `FocusTraversalGroup`, `TextScaler`, `meetsGuideline`           |
| JustUI Profile         | [justui-profile.md](references/justui-profile.md)                     | Ink and Paper vs Docs vs Core tokens, Neobrutalism rules, showcase/docs gates              |
| Primary Sources        | [bibliography.md](references/bibliography.md)                         | Verified citations, dates, and Stage 1-4 provenance limits                                 |

## Deterministic Checker

Use `scripts/ui_ux_check.py` (Python stdlib, `--json`). Exit `0` means the selected checks passed, `1` means at least one check did not pass, and `2` means invalid input.

```bash
python3 -B .agents/skills/ui-ux-expert/scripts/ui_ux_check.py contrast --fg '#18181b' --bg '#f8fafc' --json
python3 -B .agents/skills/ui-ux-expert/scripts/ui_ux_check.py target --width 44 --height 44 --platform web --json
python3 -B .agents/skills/ui-ux-expert/scripts/ui_ux_check.py prose --chars 65 --line-height 1.5 --json
python3 -B .agents/skills/ui-ux-expert/scripts/ui_ux_check.py audit --file audit-spec.json --json
```

`target --mode aa` checks both dimensions of an axis-aligned rectangular hit
area against the `24` CSS px floor. For other shapes, verify that a square of
that size fits inside the clickable area before using its dimensions.
`--spacing` records a scalar gap for review. An undersized target returns
exit `1`. Check neighboring target geometry or another applicable exception
before deciding conformance. See [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

`prose` checks readability heuristics for line length and authored spacing.
Verify that text and controls remain usable with all four user-spacing
overrides applied together in the browser. See [WCAG 2.2 SC 1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html).

## Pre-Output Gates

- Confirm `4.5:1` for normal text and `3:1` for large text. Check `3:1` against adjacent colors for visual cues needed to identify controls or states and for meaningful graphics. Pair color with another cue and avoid saturated red body text on dark surfaces. See [WCAG 2.2 SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- Confirm primary touch targets meet `44x44` CSS px or `48x48` dp on Material and respect safe area or edge insets. Inspect readable line lengths and reflow at `320` CSS px.
- **Motion & keyboard parity**: Spatial transforms swap to opacity/state dissolve under reduced motion; keyboard traversal and modal focus restore work with zero traps; form validation follows `GOV.UK` or dirty `onblur` + live clear.
- **Verified evidence**: All `ui_ux_check.py` checks, platform accessibility checks, and screenshot/runtime inspections pass with zero console/network/overflow errors before claiming completion.
