# Interaction Ergonomics, Latency, Navigation, and Forms

Empirical rules for pointing dynamics, touch target tiers, mobile grip zones,
choice architecture, perceptual latency budgets, and form validation/recovery.

## 1. Fitts's Law and Cursor vs Touch Edge Asymmetry

ISO 9241-9 operationalizes movement throughput as `TP = IDe / MT` (bits/s) with
effective index of difficulty `IDe = log2(De / We + 1)` and `We = 4.133 * SDx`
(PMC3152824). In UI layout (`ID = log2(D / W + 1)`):

- **Enlarge `W`, shorten `D`**: Pair icons with clickable text labels inside
  one shared hit container to widen `W` and reduce movement time (Budiu 2022).
- **Cursor vs Touch Edge Rule (`Budiu 2022`, citing Avrahami)**:
  - **Mouse / trackpad**: Screen edges and corners act as infinite targets (`W`
    bounded by screen wall); edge-docked menus and corners are fast.
  - **Touchscreens**: Screen edges are **NOT infinite**; touch targets flush
    to the bezel take **longer** and cause misses because fingers overshoot the
    glass edge/case lip. Always apply safe-area padding (`SafeArea` / CSS
    `env(safe-area-inset-*)` plus inner inset margin) around touch actions.

## 2. Target Size and Spacing Tiers

Never conflate the legal accessibility floor with primary touch ergonomics:

| Tier                      | Size / Spacing Rule                                                              | Standard / Evidence                                                            | When It Applies                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Target size (AA)          | `>= 24 x 24 CSS px` or an applicable exception                                    | WCAG 2.2 SC 2.5.8 (AA)                                                         | Web pointer targets. Exceptions cover spacing, equivalent targets, inline targets, user-agent control, and essential presentation. |
| Primary touch rule        | `>= 44 x 44 CSS px` (`44 pt` Cupertino / `48 x 48 dp` Material)                  | WCAG 2.2 SC 2.5.5 (AAA), Apple HIG / Flutter Cupertino, Material Design        | All primary buttons, form controls, navigation tabs, and touch-capable layouts.                                                    |
| Physical & motor-impaired | `>= 10 mm` (`1 cm`) floor; `15-20 mm` typical; `25-30 mm` for motor disabilities | Harley (2019); PMC8093950 (`9.2-9.6 mm`); Chen et al. (2013); Yu et al. (2022) | Physical device sizing, kiosk/accessibility-critical modes, older adults.                                                          |

Check that the clickable area can contain a `24 x 24` CSS px square aligned to
the page axes. For the spacing exception, center a circle with a diameter of
`24` CSS px on the bounding box of each undersized target. Each circle must
avoid intersecting other targets and other undersized targets' circles.
See [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

### Active Hit Area Beats Dead Spacing

- Chen et al. (2013, `N = 53`: `38` motor-disabled, `15` non-disabled, `10-30 mm`
  targets, `1 vs 3 mm` gaps): increasing size `10 -> 30 mm` reduced misses
  **`84%`** (`p < 0.001`) and errors **`59%`** (`p = 0.002`). Non-disabled
  accuracy plateaued around `15-20 mm`, whereas motor-disabled users kept
  improving up to **`30 mm`** (`40%` fewer misses `20 -> 25 mm`, `30%` fewer
  `25 -> 30 mm`).
- **Spacing nuance (`Chen 2013`; `Sesto et al. 2012`, `N = 52`)**: `1 mm` vs
  `3 mm` inter-button gaps did NOT reduce misses (`3 mm` showed a marginal
  `+22%` miss increase, `p = 0.067`); target size, not `1 vs 3 mm` gap, drove
  touch force and impulse (`17%` peak force change, `-28%` impulse; gross motor
  group showed `98%-167%` higher impulses and `60%-129%` longer dwell times).
- **Operational rule**: Expand the clickable/tappable hit area into available
  padding (keeping adjacent targets `>= 44-48 px` wide) instead of shrinking
  buttons to leave dead padding gaps. Never place destructive actions flush
  next to primary submit buttons without clear separation.

## 3. Mobile Grip Zones and Dynamic Posture

- Hoober (2013, `N = 1,333` observations, `780` touching): **`49%`** hold
  one-handed, **`36%`** cradled, **`15%`** two-handed, and posture shifts
  dynamically across tasks.
- Xiong & Muraki (2016, `N = 20` older adults, mean `65.5` yrs): `3.0 mm`
  targets and upper-left thumb reach under one-handed right-thumb posture caused
  rapid fatigue, elevated muscle EMG, and slower tapping.
- **Rules**: Place frequent primary navigation and confirmation controls in
  lower-to-middle thumb-accessible zones with `SafeArea` insets; support both
  left and right thumb reach; never force portrait orientation lock (breaks
  foldables, tablets, and multi-window layouts).

## 4. Choice Overload and Menu Hierarchy

"Fewer choices are always better" is false outside specific boundary
conditions:

- **Choice overload moderators (`Misuraca et al. 2024`)**: Overload occurs
  when **option complexity**, **task difficulty**, **preference uncertainty**,
  or **effort-minimization** are high. Mitigate by grouping options into
  meaningful chunks (`3-5`), sequencing smaller sets before larger sets,
  supporting attribute-based comparison, showing options simultaneously, and
  removing artificial time pressure.
- **Breadth vs depth (`Whitenton 2013`; `Vidal et al. 2022`)**:
  - Under tight time/attention budgets, users prefer **breadth** (shallowly
    sampling many options) over deep navigation (Vidal et al. 2022).
  - **Flat chunked menus** beat deep click-trees when categories are distinct
    and users recognize their target; if a flat list exceeds `~30` items, add
    visual chunking/headings (Whitenton 2013).
  - Use **deep hierarchies** only for unfamiliar domains where intermediate
    pages educate the user, paired with breadcrumbs and direct search shortcuts.

## 5. Perceptual Latency Budgets and Loading States

| Latency Window        | Cognitive / Perceptual Threshold                        | UI Pattern Rule                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<= 0.1 s` (`100 ms`) | Instantaneous direct manipulation (Nielsen 1993)        | Render immediate response; zero spinner or skeleton.                                                                                                                                                        |
| `< 0.4 s` (`400 ms`)  | Doherty Threshold (Laws of UX / Doherty & Thadani 1982) | Target pace ceiling for interactive feedback/filtering to maintain flow.                                                                                                                                    |
| `0.4 s - 1.0 s`       | Uninterrupted flow of thought (`1.0 s`, Nielsen 1993)   | Avoid spinners `< 1 s` (Sherwin 2014) and suppress skeletons `< 300 ms` to avoid flash (Tankala 2023/2026).                                                                                                 |
| `1.0 s - 10.0 s`      | Sustained wait; user notices delay                      | Full-page loads: **layout-faithful skeleton screen** matching final geometry (Tankala). Short processes: **looped spinner** (`2-10 s`, Sherwin). Never show empty grey boxes with zero structural fidelity. |
| `> 10.0 s`            | Attention limit (Nielsen 1993)                          | Require **determinate percent-done progress bar** + step/ETA label (Myers 1985: moving bars extend wait tolerance `3x`, cited in Sherwin 2014) + cancel/parallel freedom.                                   |

### Empty States (Kaplan 2021)

- Never render `"No records"` while data is still fetching (`loading` vs `empty`
  must be distinct state enums).
- A true empty state explains _why_ it is empty, teaches through context, and
  offers one clear primary starter action.

## 6. Form Architecture, Validation Modes, and Recovery

**Hard prohibition**: Never trigger validation errors **on initial focus** or
**mid-keystroke** before the user finishes entering the value (except live
helpful meters like password strength or explicit character-count budgets).

### Selecting a Validation Timing Mode

| Mode                                                         | Trigger Timing                                                                              | Best Fit                                                                                             | Required Safeguards                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Step / Submit + Error Summary (`GOV.UK`)                     | On step transition or form submission                                                       | Multi-step, transactional, legal/checkout, or strict screen-reader stability flows.                  | Render top Error Summary (`"There is a problem"`) receiving programmatic focus; link each summary item to its field with verbatim inline error text; prefix `<title>` with `"Error: "`; preserve entered values; set `novalidate` to suppress erratic native browser bubbles; label optional fields `(optional)` instead of mandatory `*`. |
| Dirty `onblur` + Live Clear (`Baymard 2024` / `NN/g Krause`) | After a dirty field loses focus (`onblur`), then clears immediately once valid while typing | Dense single-screen settings, inline editors, or format-sensitive inputs (email, postal code, card). | Track `touched`/`dirty` so tabbing past an untouched optional field does not shout; clear errors instantaneously once valid; optionally show positive validation for complex fields; pair inline error text with icon + color.                                                                                                             |

Baymard (2024) found `31%` of sites omit inline validation, `4%` break it via
premature alerts, and `32%` fail to validate fields altogether.

### Form Field Hygiene and Destructive Action Recovery

- **Labels & spacing**: Place visible persistent labels above inputs (never use
  `placeholder` as a label); keep the label tightly paired to its input and
  separate distinct fields by `12px-24px` for clear Gestalt proximity.
- **Actionable errors**: Link inline messages via `aria-describedby` / Flutter
  `Semantics`, state both the broken rule and exact fix (`Enter a 5-digit ZIP
code` instead of `Invalid input`), and never rely on red borders alone.
- **Undo over Confirmation (`Nielsen 2018/2026`)**:
  - Prefer non-blocking **Undo** (`Archive`, `Remove item`, `Dismiss`) for
    reversible operations.
  - Reserve **modal confirmation dialogs** strictly for **irreversible or
    high-consequence actions** (deleting account/data, charging money).
  - Label buttons with specific action verbs (`Delete project` / `Keep project`),
    never generic `Yes/No` or `OK/Cancel`, and never pre-focus the destructive
    confirm button.
