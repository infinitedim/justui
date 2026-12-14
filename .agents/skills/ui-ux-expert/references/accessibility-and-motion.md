# Accessibility (WCAG 2.2, WAI-ARIA APG) and Vestibular Motion Safety

Normative WCAG 2.2 AA/AAA criteria beyond 2.1, WAI-ARIA 1.2 / APG widget
contracts, focus delegation, and VIMS motion-safety rules.

## 1. Core WCAG 2.2 Success Criteria Beyond 2.1

WCAG 2.2 removes `4.1.1 Parsing` (obsolete) and adds/strengthens operational
requirements for focus visibility, pointer mechanics, authentication, and
reflow. See [typography-and-contrast.md](./typography-and-contrast.md) for
`1.4.3` and `1.4.6` text contrast math.

| Criterion                                   | Level | Normative Rule                                                                                                                                                                                                | Common Violation & Prevention                                                                                                                                     |
| ------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1.4.10 Reflow`                             | AA    | No 2D scrolling or info/function loss at `320 CSS px` width (vertical scroll) or `256 CSS px` height (horizontal scroll), except essential 2D regions (tables, diagrams, maps, persistent toolbars).          | Fixed-width sidebars or overflow-hidden cards at 400% desktop zoom (`1280 / 4 = 320 px`). Use responsive wrapping and logical CSS/adaptive layouts.               |
| `1.4.11 Non-text Contrast`                  | AA    | `>= 3.0:1` against adjacent colors for visual cues needed to identify a control or state, and graphics needed to understand content.                                                                           | A faint border is the sole cue identifying a text input.                                                                                                         |
| `1.4.12 Text Spacing`                       | AA    | Preserve content and functionality under simultaneous user overrides of line height `>= 1.5x`, paragraph spacing `>= 2x`, letter spacing `>= 0.12x`, and word spacing `>= 0.16x`.                               | Fixed-height controls clip text after the user applies overrides.                                                                                                 |
| `1.4.13 Content on Hover or Focus`          | AA    | Hover/focus popovers and tooltips must be **Dismissible** (e.g., `Escape` without moving pointer/focus), **Hoverable** (pointer can enter popover), and **Persistent** until dismissed or focus/hover leaves. | Tooltips that vanish when pointer moves from trigger onto tooltip, or cannot be dismissed with `Escape`.                                                          |
| `2.4.11 Focus Not Obscured (Minimum)`       | AA    | Focused UI element is NOT **entirely hidden** by author-created content (sticky headers, floating bars, cookie banners). User-opened movable overlays pass if revealable without moving focus.                | Sticky `position: fixed` header covering focused inputs during `Tab` navigation; add `scroll-margin-top` / `scroll-padding-top`.                                  |
| `2.4.12 Focus Not Obscured (Enhanced)`      | AAA   | **No part** of a focused element is obscured by author-created content.                                                                                                                                       | Partial clipping under floating action buttons or sticky footers.                                                                                                 |
| `2.4.13 Focus Appearance`                   | AAA   | Focus indicator encloses an area `>= 2 CSS px` thick perimeter of unfocused component (excluding shadow/glow) AND achieves `>= 3.0:1` contrast change between focused and unfocused states.                   | Relying on subtle box-shadow or `< 2 px` outline with low luminance delta.                                                                                        |
| `2.5.7 Dragging Movements`                  | AA    | Any drag gesture (sliders, kanban reorder, drawers, map pan) must offer a **single-pointer non-dragging alternative** (unless essential or UA-controlled).                                                    | Drag-only carousels or sortable lists lacking tap arrows, +/- buttons, or click menus.                                                                            |
| `2.5.8 Target Size (Minimum)`               | AA    | Pointer target `>= 24 x 24 CSS px` OR centered `24 CSS px` diameter circle does not intersect any other target or undersized target's circle (Equivalent, Inline text, UA, Essential exempt).                 | Dense `16x16` icon buttons stacked touching each other. Pair with `44x44` / `48x48` primary touch rule in [interaction-and-forms.md](./interaction-and-forms.md). |
| `2.5.5 Target Size (Enhanced)`              | AAA   | Pointer target `>= 44 x 44 CSS px` (no spacing-circle exception).                                                                                                                                             | Small unpadded toolbar triggers on touch-capable layouts.                                                                                                         |
| `3.2.6 Consistent Help`                     | A     | Repeated help mechanisms appear in the same relative order across pages.                                                                                                                                      | Shifting support/FAQ links across views.                                                                                                                          |
| `3.3.7 Redundant Entry`                     | A     | Info previously entered in the same process is auto-populated or selectable (unless essential, security check, or stale invalid data).                                                                        | Re-asking shipping address or email in step 3 after entry in step 1.                                                                                              |
| `3.3.8 Accessible Authentication (Minimum)` | AA    | No cognitive function test (memorized password, math/text puzzle) unless an alternative method, helper mechanism (password manager / paste allowed), object recognition, or personal non-text content exists. | Blocking `onpaste` in password/OTP inputs (`3.3.9` AAA also removes object/personal exceptions).                                                                  |
| `2.3.3 Animation from Interactions`         | AAA   | Non-essential motion triggered by interaction can be disabled unless essential.                                                                                                                               | Uncontrolled parallax or scroll-linked motion ignoring `prefers-reduced-motion`.                                                                                  |

## 2. WAI-ARIA APG Widget and Keyboard Contracts

Use native semantic elements (`<button>`, `<a>`, `<dialog>`, `<input>`) first.
Apply WAI-ARIA 1.2 / APG contracts only where native controls do not cover the
widget pattern:

| Pattern               | Required Roles & Attributes                                                                                                                                            | Keyboard & Focus Contract                                                                                                                                                                                                           | Common Failure Mode                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Dialog (Modal)        | `role="dialog"`, `aria-modal="true"` (only when background is blocked/inert), `aria-labelledby` or `aria-label`.                                                       | Move focus inside on open; trap `Tab`/`Shift+Tab` inside; `Escape` closes; **return focus to invoking trigger** on close.                                                                                                           | Leaving background tabbable (`aria-modal` without `inert`) or dropping focus to `<body>` on close.                                                                   |
| Dialog (Non-modal)    | `role="dialog"` (omit `aria-modal="true"`), `aria-labelledby` or `aria-label`.                                                                                         | Background remains interactive (`Tab` / `F6` moves between regions); `Escape` closes when focus is inside.                                                                                                                          | Trapping keyboard users inside a persistent non-modal drawer/inspector.                                                                                              |
| Tabs                  | `role="tablist"` -> `role="tab"` (`aria-selected`, `aria-controls`) + `role="tabpanel"` (`aria-labelledby`; `tabindex="0"` only if panel has no focusable child).      | `ArrowLeft`/`ArrowRight` switch horizontal tabs (`ArrowUp`/`ArrowDown` ONLY if `aria-orientation="vertical"`); `Tab` enters active `tabpanel`. Auto-activate on focus only at zero latency; otherwise activate via `Space`/`Enter`. | Capturing `ArrowUp`/`ArrowDown` on horizontal tabs and breaking vertical page scroll.                                                                                |
| Menu / Menubar        | Trigger: `aria-haspopup="menu"` (or `"true"`), `aria-expanded`. Menu: `role="menu"`/`menubar` -> `menuitem`, `menuitemcheckbox`, `menuitemradio`.                      | `ArrowUp`/`ArrowDown` cycle items; disabled items stay focusable via `aria-disabled="true"`; `Tab` exits/closes all menus; `Escape` closes and restores trigger focus.                                                              | Removing disabled menu items from arrow navigation or trapping `Tab` inside a menu.                                                                                  |
| Combobox / Listbox    | `role="combobox"`, `aria-controls`, `aria-expanded`, `aria-haspopup` (`listbox`/`grid`/`tree`/`dialog`) + popup `role="listbox"` -> `role="option"` (`aria-selected`). | DOM focus stays on combobox while `aria-activedescendant` tracks active option; standalone listbox supports `Arrow`, `Home`/`End`, typeahead, and `aria-multiselectable`.                                                           | Moving DOM focus out of text input on `ArrowDown`, breaking continued typing.                                                                                        |
| Slider                | `role="slider"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, optional `aria-valuetext`.                                                                         | `ArrowRight`/`ArrowUp` increment, `ArrowLeft`/`ArrowDown` decrement, `Home`/`End` min/max, `PageUp`/`PageDown` large step.                                                                                                          | Missing single-pointer step buttons (`WCAG 2.5.7`) or missing `aria-valuetext` on non-numeric values.                                                                |
| Switch                | `role="switch"` + `aria-checked="true                                                                                                                                  | false"` (or native checkbox styled as switch).                                                                                                                                                                                      | `Space` toggles (optional `Enter`).                                                                                                                                  | Misusing `aria-pressed` instead of `aria-checked` on `role="switch"`. |
| Accordion             | Heading (`h2`/`h3`) wraps `<button>` (`role="button"`) with `aria-expanded` and `aria-controls`. Button must be the **sole element inside the heading**.               | `Tab` moves across headers; `Space`/`Enter` toggles panel.                                                                                                                                                                          | Placing extra badge/delete buttons inside the heading element alongside the accordion trigger.                                                                       |
| Alert, Status & Toast | `role="alert"` (implicit `assertive`); `role="status"` (`aria-live="polite"`, `aria-atomic="true"`).                                                                   | `role="alert"` must **never steal focus**; alerts present in initial DOM before page load are not announced. Toasts use `role="status"` unless critical interruption, never trap focus, and do not auto-hide critical errors.       | Rendering empty alert text on mount vs injecting into a pre-mounted live region, or auto-expiring actionable errors before users read/fix them (`1.4.13` / `2.2.1`). |

### Roving `tabindex` vs `aria-activedescendant`

- **`roving tabindex`** (`tabindex="0"` on active item, `"-1"` on inactive
  peers): Calling `.focus()` moves real DOM focus and causes the browser to
  scroll the active item into view automatically. Use for tabs, toolbars,
  menus, and radio groups.
- **`aria-activedescendant`**: Keeps DOM focus on the parent control (such as a
  searchable combobox input) so typing continues seamlessly. Requires the
  author to draw an explicit active visual focus indicator AND call
  `scrollIntoView({ block: 'nearest' })` manually for off-screen options.

## 3. Vestibular and VIMS Motion Safety

W3C WCAG 2.2 SC `2.3.3`, Technique `C39`, and Technique `SCR40` establish that
scroll-linked parallax and unrequested interaction-triggered translations cause
vestibular symptoms (dizziness, nausea, migraine). Empirical VIMS (visually
induced motion sickness) research isolates the exact physical triggers:

| Trigger Mechanism       | Empirical Finding                                                                                                                                               | Safe Design Rule                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High-RMS oscillation    | Chen et al. (2016, `N = 25`): RMS velocity, not frequency alone, drives VIMS.                                                                                   | Avoid continuous oscillating/bouncing loops and fast large-viewport sweeps.                                                                                       |
| Radial zoom / scaling   | Diels et al. (2007): radial expansion/zoom paired with eccentric gaze elevates VIMS.                                                                            | Avoid full-screen zoom transitions, zooming modals, and scaling backgrounds.                                                                                      |
| Peripheral optical flow | Yip & Saunders (2023): peripheral motion markedly increases cybersickness.                                                                                      | Keep motion localized inside small component bounds; never animate peripheral chrome or scrolling textures.                                                       |
| Gain / latency mismatch | Garzorz & MacNeilage (2019); Bos et al. (2010); Keshavarz et al. (2015); Cheng & Gu (2018): visual-vestibular gain and latency mismatches drive vertigo/nausea. | Never hijack native scroll velocity (no scroll-jacking, no decoupled parallax layers). Keep functional UI transitions `<= 200 ms` (`transform` + `opacity` only). |

### Reduced-Motion Contract (`C39` / `SCR40`)

When `@media (prefers-reduced-motion: reduce)` (web CSS/JS `matchMedia`) or
`MediaQuery.disableAnimationsOf(context)` (Flutter) is active:

- **Remove movement, preserve feedback**: Swap spatial translations, slides,
  radial scaling, and parallax for a short opacity/state dissolve or crisp
  immediate state change so users still receive confirmation and focus cues.
- Disable auto-advancing carousels, shimmer sweeps across huge surfaces, and
  spring overshoot physics.

## 4. Accessibility and Motion Pre-Flight Check

1. Native controls first (`<button>`, `<a href>`, `<label>`): no faux clickable
   containers lacking role, focusability, and keyboard activation; meaningful
   images/icon buttons have accessible names, decorative graphics are hidden,
   and document `lang` is set.
2. Reflow passes cleanly at `320 CSS px` width with zero horizontal page scroll
   (`1.4.10`) and survives `1.4.12` text-spacing overrides without clipping.
3. Focus indicator is visible on every interactive control (`>= 3:1`, not
   obscured by sticky bars `2.4.11`), and Tab order matches visual reading flow.
4. Custom dialogs, tabs, menus, comboboxes, switches, and accordions satisfy
   APG roles, keys, and focus-return rules; drag gestures have tap alternatives
   (`2.5.7`).
5. Paste works in auth fields (`3.3.8`), entered data carries forward (`3.3.7`),
   and reduced motion replaces spatial transforms with opacity/state transitions.
