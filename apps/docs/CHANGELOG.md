# docs

## 1.1.0

### Minor Changes

- 9857469: Add interactive component playgrounds (React fallbacks, live Flutter Wasm scenes, and Dart code generators) to all 30 remaining component documentation pages across English, Indonesian, and Simplified Chinese.
- 8ed2e2b: Add Simplified Chinese (`cn`) localization across the docs portal, landing page, Flutter bridge strings, and all 47 MDX documentation pages.
- 358ff34: Complete localized docs content across English, Indonesian, and Simplified Chinese: add `justui add` install sections to 23 component pages and theming sections to 9 component pages, add `radius`, `motion`, and `breakpoints` token pages, expand `shadows` and `introduction`, and wrap the `presets` comparison table so it fits cleanly at `1280px`.
- 1539065: Enable Fumadocs inline code syntax highlighting (`{:dart}`) via `rehypeCodeOptions.inline` and tag Dart classes, types, schemes, and method calls across all Tokens docs pages in `en`, `id`, and `cn`.
- f3efcb0: Rebuild landing `CutSequence` into the interactive Landing v3 6-part deal runner with autoplay fly clone animation, `"Cut another part"` re-dealing, file tree selection, and tokenized Dart usage snippets.
- 02b9357: Rebuild landing InstallSteps vertical timeline and What You Get 2-chapter sticky stage, mount PartsIndex (`#parts`) on landing pages, and link footer component groups to runner anchors.
- 78e761b: Compare the two landing page runners by editing shared settings and tracing each numbered part across both presets.
- bb151d6: Add localized quick links and keyboard hints to the search dialog, and add a live filter input with category jump links to the `/docs/components` catalog page.
- ba99c9f: Add six localized guides (`presets`, `forms-and-validation`, `troubleshooting`, `testing`, `changelog`, and `contributing`) across English, Indonesian, and Simplified Chinese, verified against `packages/core`, `packages/tokens`, and `packages/cli`.
- 830a106: Improve the Colors, Shadows, and Breakpoints guides with paired light and dark color examples, clearer shadow tier guidance, and an interactive breakpoint width simulator.
- ddff4cb: Add interactive previews, click-to-copy tokens, preset comparisons, and responsive layouts across Colors, Typography, Spacing, Radius, and Shadows docs in all three locales.
- 788b1f8: Add interactive Motion duration tracks, cubic-bezier and spring curves, responsive Motion Profiles table, and proportional Breakpoints ruler across all three locales, plus end-to-end coverage for all seven Tokens pages.
- 344d043: Act on the docs-site UI audit: the CLI simulator now replays the real `justui` output (generated from registry/index.json and the CLI sources, checked against recorded transcripts), the stage renders the same mocks as the catalog, all 33 mocks and the catalog card use --just-* tokens instead of hardcoded neobrutalism branches, the Theme Studio shows real components and real token names, infinite animations are gone (WCAG 2.2.2), lime is no longer used as text, the 404 page gets the navbar, footer and locale, and the legacy bento grid and other dead components are removed.
- 02bea55: Reorganize the Guides section into four sidebar categories with open navigation, add `isGuide` layout polish, register Fumadocs `Steps` and `Accordions` primitives, add interactive `PresetCompare`, `TintPreview`, `TouchTargetOverlay`, and `FormValidationDemo` previews, fix verified rendering and accuracy bugs across `en`, `id`, and `cn`, and add Playwright E2E coverage for all 12 guide pages.
- 7e872b3: Document Ink and Paper color roles, tint and font setup, and the migration from seed colors in English, Indonesian, and Simplified Chinese. The colors reference displays the generated light and dark swatches and their lowest measured contrast across the declared role pairings.
- 8cb3a6e: New Ink and Paper landing and 404. The landing shows every part on a runner in your preset, cuts part 07 into the files it writes, and compares the two presets side by side. A new components page at `/docs/components` lists all 33 parts, each linking to its docs with a copyable `justui add` command; the 404 finds the parts closest to the path you asked for. The theme toggle turns the page like paper, the components catalog and the Theme Studio are removed (catalog URLs redirect to the components page and the part docs, Studio URLs to the landing), and docs pages gain search.
- e28e6fb: Graduate the remaining 5 components (`tabs`, `bottom-nav`, `sidebar`, `scroll-area`, `time-picker`) to live Flutter Wasm scenes (33/33 live coverage) with EN/ID localization, Ink and Paper theme overrides, and updated component documentation.
- 9103e03: Switch `select`, `dialog`, `sheet`, `toast`, and `tooltip` components on `/docs/components` to live Flutter Wasm scenes, update stage heights, and document the new inline surface APIs in EN and ID docs.
- 27434d7: Enable live Flutter Wasm scenes for `slider` and `resizable` on the components catalog and document the new accessibility and localization props in EN and ID.
- b0efca5: Try Button, Input, and Dialog in reusable playgrounds with live Flutter previews, preset switching, reset controls, and generated Dart code.
- 03e89ba: Improve the docs search dialog with a scrim overlay, search icon, clear and close buttons, loading and error states, scope filter chips (`All`, `Components`, `Guides`, `Tokens`), raw JSX cleanup from the search index, compact API table result rows, grouped quick links with validated recent searches, recovery links on empty results, and a contextual `justui add <slug>` copy shortcut in the footer.
- 9c26060: feat(docs): render live Flutter components through the showcase bridge
  
  - The 404 page now shows real `packages/core` components, built by `apps/showcase` (Flutter web, Wasm, multi-view) and mounted over their React parts. 19 of the 33 parts render live; the other 14 stay React until core or the Flutter web engine fixes the gaps listed in `apps/showcase/lib/scenes/scene_registry.dart`. Browsers without Blink + WasmGC, no JavaScript and a missing bundle keep the React parts.
  - Tab enters each live part at its first control, and parts with no control are not Tab stops.
  - The components page shows all 33 parts on six runners (Actions, Inputs, Navigation, Overlays, Display, Layout), live in the visitor's preset. Each label copies `justui add <part>`, and an arrow opens the part's docs.
  - Live parts follow the visitor's preset, theme (including the page curl) and locale, keep keyboard order and let the page scroll on touch screens.
  - The CSP allows `worker-src 'self' blob:` for multi-threaded skwasm.
  - Vercel builds the bundle (`scripts/vercel-build.sh`, cached by input hash) and CI gets a `showcase-web` job with golden tests and a size budget.
- 38a855d: Add pure-TypeScript typo-tolerant documentation search across English, Indonesian, and Simplified Chinese with Damerau-Levenshtein matching, identifier splitting, bilingual aliases, Chinese HTML entity decoding at indexing time, backward-compatible `?format=v2` and `?strict=1` API parameters, safe underlined `<mark>` highlights meeting WCAG 2.2 AAA contrast, and correction/suggestion banners.

### Patch Changes

- 66f7ca7: Eliminate all 13 placeholder errors per locale in `components/{button,dialog,sheet,tabs,toast}.mdx` so `tools/analyze_mdx_snippets.dart` runs with an empty allowlist (`0` hits), sync `theming.mdx`, `cli-setup.mdx`, `quick-start.mdx`, `guides/contributing.mdx`, and `guides/troubleshooting.mdx` across `en`, `id`, and `cn`.
- 7513ecb: Animate the `AdvancedControls` disclosure in component playgrounds (200ms height, opacity, vertical shift, and chevron rotation) with mid-transition reversal and `prefers-reduced-motion` support.
- 2b80e3b: Use the full `interaction` preview height (`min-h-86`) in the `breadcrumb` playground so the collapsed dropdown renders completely unclipped.
- 41bac9a: Document AI setup, refreshing local component references, and resolving file conflicts in the CLI guide.
- 792838d: Share disclosure animation helpers across `AdvancedControls` and `CopyCode` so `View code` / `Hide code` animates smoothly with `prefers-reduced-motion` support.
- 0f7e0eb: Enforce global canonical path uniqueness in the Flutter bundle budget check, remove unused GitHub origins from `connect-src` CSP, restrict `immutable` Flutter asset caching to content-hashed paths, harden font fetch options, fix the Neobrutalism slider thumb and stage height, and align `quick-start` Step 3 and `slider` track border documentation.
- d110dc7: Start the copy-paste guide with the commands to install Button and Input. Add headings to the Ink and Paper migration steps and use one label for related guides in Simplified Chinese.
- e7dafba: Improve contrast and keyboard focus in the documentation and search dialog, and label the GitHub link. Match the landing and 404 page scrollbars to the Ink and Paper design.
  
  Announce Two Runners feedback, including repeated saves, in a single polite live region.
- 8bc32be: Redesign docs landing and 404 navigation chrome with the Landing v3 language dropdown menu and 3-column footer with synced install command.
- cb6f29e: Preserve the current query string and hash fragment when switching locales on the landing, 404, and documentation pages, and eliminate the initial-load tablet sidebar layout shift (`768px <= width < 1024px`) on documentation routes.
- c0a90ea: Align Simplified Chinese documentation with the English inline code examples and terminology across component guides and design tokens.
- 7d559fd: Update component documentation Dart snippets to import their CLI-installed widget files from `package:your_app/widgets/<slug>/` instead of relying solely on `just_ui_core.dart`, remove unused `just_ui_core.dart` imports, and enforce widget imports in snippet validators.
- 3143999: Align duration copy buttons in the Motion token preview and prevent overlap with duration track bars by widening the token column and isolating preview styles with `not-prose`.
- eb5380a: Audit and synchronize non-component EN and ID MDX docs pages against `packages/cli`, `packages/tokens`, and `packages/core` (fixing `justui.config.yaml` schema, CLI flags and `justui doctor` docs, `JustSeparator.responsive` orientation, neobrutalism colors and shadow offsets, `fromSeed` binary search iterations, and local path leaks), and add regression checks to the MDX snippet validators.
- 4c8a620: Clarify the installation and quick-start sequence with checks for generated files and the first running button example in every documentation locale.
- 07db5e7: Align the playground ChoiceField height with TextField and SelectField at 44px, replace the native select dropdown with a themed WAI-ARIA combobox, and add the sliding ink pill animation from the landing page to ChoiceField transitions.
- 365ec73: Add non-selectable line numbers to the playground Dart code panel.
- e573c7e: Improve the docs demo carousel touch targets, and add support for synchronized runner controls and warning toasts.
- 26d6827: Hide native browser scrollbars inside the `scroll-area` playground React fallback so only the custom indicator renders.
- 9a63faa: Restore the visible keyboard focus outline on the documentation search input.
- 7197dbe: Keep the active search result visible when navigating long lists with the arrow keys.
- d766df3: feat(docs): lock security headers and CSP, add security.txt, and rate-limit search route
  
  - Add RFC 9116 `security.txt` at `apps/docs/public/.well-known/security.txt`.
  - Add Vitest security headers, CSP baseline, and security.txt expiration guard tests.
  - Add query length limit (400 characters) and in-memory rate limiter with Retry-After header to `/api/search`.
- 3c4421b: Fix the Shadows guide preview so dark mode hydrates without a server and client text mismatch.
- 5dd2999: Update shadow token docs across `en`, `id`, and `cn` to document `JustBrandPalette.inkShadowDark` (`#11100f` at 40% alpha) for dark-mode `InkShadowScheme`.
- 34f3354: Improve documentation navigation with a vertical section list and a moving hover highlight, expand reading space on smaller screens, and place component installation instructions and existing interactive previews earlier in each guide.
- d748bc7: Add a sliding hover and focus-visible row highlight animation (`180ms ease-out`, respecting `prefers-reduced-motion`) to sidebar page list items, and hide the resting background highlight on both the four top section links and page list items when not hovered or focused.
- 3078d48: Synchronize Indonesian documentation examples with the English snippets, restore
  the Button playground and installation guidance in Indonesian, improve keyboard
  and touch access to the language menu, and recognize Chinese locale prefixes in
  component lookup.
- 12b726d: feat(docs): overhaul typescript strictness, type assertions, and quality pipeline
  
  - Add strict TypeScript flags (noUncheckedIndexedAccess, noFallthroughCasesInSwitch, verbatimModuleSyntax).
  - Upgrade ESLint to recommended-type-checked without type assertions or non-null assertions in production code.
  - Add src/lib/env.ts with Zod schema validation and src/lib/result.ts Result type.
  - Add bundle size budget check script and CI integration.
  - Migrate Indonesian documentation copy from Anda to kamu.
  - Add Playwright accessibility audit suite and visual snapshot configurations.
  - Add MDX Dart snippet validation tool and test suite.
- f38b5be: Use oxblood, bottle, and cognac for syntax highlighting in docs code blocks and interactive examples. Code surfaces continue to use Ink and Paper.
- 6ecd548: Restore the Fumadocs token mapping so its page background and interactive colors follow the generated Ink and Paper palette.
- a22c2d8: Fix Get Started documentation across `en`, `id`, and `cn` (complete `JustThemeProvider` + `material_ui` `MaterialApp` snippet, Flutter `>= 3.47.0` minimum alongside `3.50+` snippet framing, `install.sh`/`install.ps1` `PATH` and `JUSTUI_OFFLINE=1` notes, `justui add` `--diff`/`--overwrite`/`-y` behavior, `my_project` and `cn` anchor parity), align the dark default `shadowColor` token and swatch contrast, and add real `dart analyze` + stricter import/CLI/i18n checks.
- d0a9455: Upgrade the docs showcase Flutter Wasm bridge to Flutter 3.50.0 / Dart 3.14.0 (`--web-content-hash`, `--no-deprecated-js-interop`), enforce strict canonical budget matching, split `immutable` vs `must-revalidate` `Cache-Control` headers for `/flutter/*`, and align the bridge Wasm feature probes with Flutter 3.50's 4 `supportsDart2Wasm` checks.
- 10f7521: Try a Flutter button before installation, copy the command for your platform, and follow Quick Start through the first tap. The CLI guide now links common tasks to command options, and the theming guide includes a spacing preview.
- 29e6d43: fix(docs): serve release asset installers in install route handlers
  
  - Point `/install.sh` and `/install.ps1` route handlers to the published GitHub release assets on `releases/latest/download/`.
- 68dda7a: Fix pre-existing API drift in EN and ID component MDX snippets (`JustAvatarShape.rounded`, `JustCarouselAutoScroll`, `JustFormInput(variant: .password)`, escaped dollar sign in `radio-group`, `JustSeparator.responsive` and `textSecondary`, `JustSkeleton.text`, `JustTable` typography bold override, and `JustTooltip.preferredPosition`).
- d6c1e4c: docs(docs): migrate MDX Dart snippets to widgets.dart, material_ui, and Dart 3.14 idioms
  
  - Replace legacy `package:flutter/material.dart` imports across EN and ID docs snippets with `package:flutter/widgets.dart` or `package:material_ui/material_ui.dart` (`show` where only icons/colors/divider are needed).
  - Adopt Dart 3.10+ dot shorthands, explicit `.0` double literals, `MediaQuery.sizeOf(context)`, and `JustSpacing.insets(h:, v:)` in guide and token snippets.
  - Add a Flutter < 3.50 `material.dart` note in EN and ID `installation.mdx`.
- e6c62f9: Reduce unnecessary Flutter preview mounts during scrolling and avoid prefetching component documentation while browsing the catalog, leaving more bandwidth for live previews.
- c91b144: Redesign documentation navbar: introduce token-driven LogoMark glyph, version badge, clustered left navigation, Search icon trigger, tactile theme switch with sun/moon icons and smooth view transitions, and structured utility control groups.
- 790cb76: Validate the docs site URL before building metadata and install commands. Keep React previews available when Flutter fails to mount, and show copy confirmation in the Button playground only after the clipboard write succeeds.
- dbfdac4: Refine the Button, Input, and Dialog playgrounds with consistent Ink and Paper preset controls, compact component-specific previews, accessible configuration fields, and collapsible Dart code with an always-available copy action.
- 6bb9db8: Replace react-icons dependency with local GitHubMark atom.
- b90c48d: fix(docs): show the runner-kit part states again
  
  A Tailwind class cleanup had dropped classes from the React parts on the
  landing, the 404 and the components page. Checked checkboxes show their
  check mark again, checked radios their dot, the active tab its underline
  and the current bottom-nav item its indicator. Restored with them: the
  progress track, the scroll-area thumb, the switch track and thumb colors,
  the selected backgrounds before hydration, the input placeholder colors
  and the neobrutalism corners and surfaces.
- 4b3d797: Speed up live Flutter showcase loading and repeat visits on the docs site: serve `canvaskit/` from a content-hashed immutable path (`canvaskit/<hash8>/`) to avoid Worker double-fetches and repeat revalidation, add low-priority near-viewport Wasm preloading (`preloadEngine`), switch `PreviewStage` width detection to `useLayoutEffect`, and drop unused `IBMPlexMono-Medium.ttf` from the showcase bundle (`-57.5 KiB` brotli).
- d2bfaab: docs(docs): sync MDX code snippets with JustUI types and add validation guards
  
  - Update `quick-start.mdx` to use `JustThemeMode.system` on `JustThemeProvider.initialThemeMode`.
  - Update `date-range-picker.mdx` to use `JustDateTimeRange`, `JustDateRangePreset.resolve`, and widget imports.
  - Update `time-picker.mdx` to use `JustTimeOfDay`, widget imports, and `.inline` default variant.
  - Add snippet and API props validation guards in Vitest and `tools/validate_mdx_snippets.dart`.
- 1c9382e: Align Theme Studio color resolver with Flutter theme engine, use exact WCAG contrast ratios, and support seed and dark flags in CLI exports (#39, #40).
- 790cb76: Bring the 404 runner in line with the design handoff, and give suggested components enough room to display interactive previews such as the full date picker.
- 790cb76: Match the Two Runners handoff with full-width settings cards, compact elbow leaders, and a round slider thumb in both presets.
