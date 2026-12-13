# React and Modern Web UI, UX, and Accessibility

Portable execution guide for semantic HTML, React 19 / Next.js App Router
rendering, CSS focus/motion/responsiveness, and automated Playwright + axe-core
verification. Pair with `cognition-and-hierarchy.md`,
`typography-and-contrast.md`, `interaction-and-forms.md`, and
`accessibility-and-motion.md` for empirical thresholds.

---

## 1. Native HTML Semantics First

Use native elements before ARIA roles. Native elements provide keyboard
activation, form submission, disabled states, and accessibility tree roles
for free without custom event plumbing.

| Need                        | Use Native HTML                                              | Avoid                                                   |
| --------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| In-page action              | `<button type="button">` (or `submit`)                       | `<div onClick>`, `<span role="button">`, `<a href="#">` |
| Route/URL navigation        | `<a href="/path">`                                           | `<button>` calling `router.push` when a link fits       |
| Modal dialog                | `<dialog>` + `.showModal()`                                  | Custom `div` portal without focus trap or `inert`       |
| Light-dismiss menu/tooltip  | `popover="auto"` + `popoverTarget` (`popovertarget` in HTML) | Global `document` click listeners on arbitrary `div`s   |
| Background dimming          | `inert` attribute on background shells                       | `aria-hidden="true"` alone (leaves controls tabbable)   |
| Form field label            | `<label htmlFor={id}>`                                       | Placeholder-only inputs, clickable `<div>` labels       |
| Grouped controls            | `<fieldset>` + `<legend>`                                    | Unrelated `<div>` wrappers around radio/checkbox groups |
| Live status vs urgent error | `role="status"` (`aria-live="polite"`) vs `role="alert"`     | Focusing status text or abusing `assertive` for toasts  |

### Native Modal & Popover Rules

- Call `dialogRef.current?.showModal()` for modals. Browser top-layer placement
  provides `::backdrop`, blocks background interaction via automatic `inert`ness,
  closes on `Escape` (`cancel` event), and restores focus to the invoker on
  `close()`. Never add `tabIndex` to `<dialog>` itself; place focus on the first
  interactive control or explicit close/heading target inside.
- Use `popover="auto"` for non-modal popovers (dropdown panels, filter sheets,
  date overlays) that dismiss on outside click or `Escape` while keeping focus
  management simple.
- When rendering a custom non-`<dialog>` drawer or modal, set `inert` on sibling
  landmarks (header, main, footer) while open and restore focus to the trigger
  element on close.

### Form Wiring, Errors & Summaries

- Bind each input to its label (`htmlFor`), hint, and error via `aria-describedby`
  and `aria-invalid={Boolean(error) || undefined}`.
- Choose validation timing by flow:
  - Multi-step or screen-reader-strict flows: validate on submit/step, render an
    Error Summary at the top (`tabIndex={-1}`, focused programmatically on
    failure) with jump links to each invalid field, and repeat the inline error
    beside each control.
  - Dense single-screen settings: validate on post-edit `onBlur` (never on first
    focus or mid-keystroke) and clear the error immediately once valid.
- Never disable submit buttons silently without clear inline explanation when
  users need feedback on why submission cannot proceed.

---

## 2. React 19 and Next.js App Router Patterns

### Deterministic IDs with `useId()`

- Always use React `useId()` to generate matching `htmlFor`, `aria-describedby`,
  `aria-labelledby`, and `<datalist>` IDs across SSR and client hydration:

```tsx
"use client";

import { useId } from "react";

interface TextFieldProps {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
}

export function TextField({
  label,
  name,
  hint,
  error,
  defaultValue,
}: TextFieldProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      {hint ? <p id={hintId}>{hint}</p> : null}
      <input
        id={inputId}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {error ? (
        <p id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
```

- Never generate random or incrementing IDs during render (causes hydration
  mismatch). Never use `useId()` for React list `key` props or inside `async`
  Server Components.

### Server Components & Leaf `'use client'` Islands

- Default to Server Components for layouts, prose, tables, and static shells.
- Place `'use client'` only on the smallest leaf island that truly requires
  state, effects, refs, or browser DOM event listeners (`PopoverTrigger`,
  `SearchModal`, `ThemeToggle`). Keep large static children passed through as
  React `children` slots so they stay server-rendered.
- Keep `ref` accesses (`ref.current`) out of render logic; read/write refs only
  in event handlers or effects, and pass `ref` directly as a prop in React 19.
- Prefer uncontrolled native `<form>` semantics (`FormData`, `defaultValue`,
  `defaultChecked`, `useActionState`, `useFormStatus`) over mirroring every
  field in `useState` + `useEffect`. Sync effects only with external systems,
  never to derive state from props.

### `<Suspense>`, Latency & Zero-CLS Loading

- Wrap streaming or async boundaries in `<Suspense fallback={<Skeleton />}>`.
- Pair skeleton fallbacks with exact target geometry (fixed height, aspect
  ratio, or line count) so resolved content causes zero Cumulative Layout Shift
  (`CLS = 0`).
- Use `startTransition` or `useDeferredValue` on filter/search updates so React
  avoids flashing `<Suspense>` fallbacks during fast transitions (`< 300 ms`
  perceived ready threshold). For manual async spinners/indicators on short
  operations, delay appearance by `300-400 ms` to avoid visual flicker; show
  determinate progress when an operation can exceed `1-10 s`.

---

## 3. CSS Mechanics, Focus, Logical Layout & Media Queries

### Focus Rings & Sticky Header Clearance

- Never write `outline: none` or `outline: 0` without a visible high-contrast
  replacement (`>= 3:1` against adjacent colors, `>= 2px` thickness).
- Style keyboard focus using `:focus-visible`:

```css
:where(a, button, input, select, textarea, summary, [tabindex]):focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

/* Clear sticky headers (WCAG 2.4.11 Focus Not Obscured) */
html {
  scroll-padding-top: 5rem;
}

[id] {
  scroll-margin-top: 5rem;
}
```

### Logical Properties, Safe Areas & Zoom Resilience

- Use CSS logical properties (`margin-inline`, `padding-block`, `padding-inline`,
  `inset-inline-start`, `border-inline-end`, `text-align: start`) instead of
  physical `left`/`right` so RTL and LTR layouts stay symmetric.
- Keep touch bars and edge-to-edge mobile UI clear of hardware notches and home
  indicators with `env(safe-area-inset-top|right|bottom|left)` and padding:
  `padding-bottom: max(1rem, env(safe-area-inset-bottom));`.
- Keep prose containers readable (`50-75 ch`, max `80 ch`), never lock font
  sizes to `px` alone when user zoom/font-size preferences apply, and ensure
  zero horizontal overflow from `320-360 px` viewport width and `200%+` browser
  text zoom (maintaining `>= 13 ch` minimum column floor).

### Accessibility Media Queries

Support all three user-preference media features cleanly:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

@media (prefers-contrast: more) {
  :root {
    --border-width: 2px;
  }
}

@media (forced-colors: active) {
  .card,
  .button {
    border: 1px solid ButtonText;
    forced-color-adjust: auto;
  }
  :focus-visible {
    outline: 2px solid Highlight;
  }
}
```

- Under `prefers-reduced-motion: reduce`, replace spatial translation, radial
  zoom, and parallax with instant state switches or brief opacity dissolves;
  never suppress feedback that confirms user actions.
- Under `forced-colors: active`, rely on real `border` / `outline` rather than
  `box-shadow` or background-only tint differences (Windows High Contrast strips
  box-shadows and background fills).

### Scroll & Rendering Performance

- Animate `transform` and `opacity` only; avoid animating layout properties
  (`width`, `height`, `top`, `left`, `margin`) to prevent jank and CLS.
- Avoid `backdrop-filter: blur(...)` over fast-scrolling lists or large stacked
  surfaces on low-end mobile GPUs; reserve explicit width/height or
  `aspect-ratio` on `<img>`, video, and embed hosts.

---

## 4. Automated Verification (Playwright + axe-core)

Automated DOM scanners catch roughly 30-57% of WCAG defects; combine ARIA
snapshots, `axe-core`, real keyboard navigation, and viewport/media emulation.

### Role-First Locators & ARIA Snapshots

Query by accessible role and label first (`getByRole`, `getByLabel`, `getByText`),
reserving `getByTestId` as a last resort. Assert structure with
`toMatchAriaSnapshot`:

```ts
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("dialog keyboard flow, ARIA snapshot, and WCAG 2.2 AA check", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/settings");

  const trigger = page.getByRole("button", { name: "Delete project" });
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Delete project" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toMatchAriaSnapshot(`
    - dialog "Delete project":
      - heading "Delete project" [level=2]
      - button "Cancel"
      - button "Confirm delete"
  `);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  const axeResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axeResults.violations).toEqual([]);
});
```

### Required Web E2E Coverage Matrix

- **Viewports**: check `360`, `768`, and `1280` widths; verify
  `document.documentElement.scrollWidth <= window.innerWidth` (no horizontal
  page overflow).
- **Media emulation**: run checks in both `light` and `dark` color schemes plus
  `reducedMotion: 'reduce'`.
- **Keyboard paths**: test `Tab` / `Shift+Tab` reachability, `Enter` / `Space`
  activation, `Escape` dismissal, `Arrow` navigation in tabs/menus/radiogroups,
  and focus return to the invoking trigger.
- **Runtime cleanliness**: assert zero console errors, zero uncaught page errors,
  and zero failed network or CSP-blocked requests during interaction.
