# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are Flutter engineers looking for a production-ready, copy-paste UI kit. They visit the site to evaluate components, inspect live behavior, copy `justui` CLI commands, and check API references and theming guides while integrating components into their own Flutter applications.

No separate non-engineer or enterprise buyer audience is confirmed.

## Product Purpose

`apps/docs` is the public documentation and evaluation site for JustUI, a shadcn-style Flutter UI component library distributed as source code via the `justui` Rust CLI. It exists to help Flutter engineers discover components, verify how each part behaves interactively across light/dark modes and presets, install source files into their projects, and configure tokens, presets, and themes.

Success means an engineer can move from discovering a component or pattern to copying a verified CLI command and integrating it with predictable APIs and accessibility behavior.

## Positioning

JustUI distributes Flutter component source code directly into the consumer's repository via a Rust CLI (`justui`) rather than as a locked third-party pub package. The library core (`packages/core`) and tokens (`packages/tokens`) depend only on the Flutter SDK with zero third-party pub dependencies.

On the web docs site, live component demos run the real Flutter components through a WebAssembly multi-view bridge (`apps/showcase`) with server-rendered React fallbacks rather than mocked screenshots or HTML-only replicas.

## Operating Context

- Engineers evaluate and copy components from `https://justui-dev.vercel.app` (overridable via `NEXT_PUBLIC_SITE_URL`), with source code and issue tracking on `https://github.com/infinitedim/justui`.
- Primary site routes: `/[lang]` (landing), `/[lang]/docs/components` (index of all 33 public components grouped across 6 interactive runners), `/[lang]/docs/[[...slug]]` (Fumadocs MDX documentation pages), `/api/search` (docs search), `/install.sh` and `/install.ps1` (CLI installers), and localized 404 fallback.
- Documentation is localized in three languages: English (`en`), Indonesian (`id`), and Simplified Chinese (`cn` / `zh-Hans`).
- Engineers work with the `justui` CLI (`init`, `add`, `diff`, `update`, `preset`, `create`, `doctor`, `upgrade`) backed by `registry/index.json` (currently `0.16.0`).
- Typical evaluation checks behavior across 4 combinations: `default` light, `default` dark, `neobrutalism` light, and `neobrutalism` dark.

## Capabilities and Constraints

- Registry scope (`registry/index.json`, `0.16.0`): 33 public components and 5 internal `_shared_*` primitives (`_shared_pressable`, `_shared_focus_indicator`, `_shared_progress_spinner`, `_shared_overlay_transition`, `_shared_tooltip_overlay`).
- Source-code ownership: consumers always install component source via the `justui` CLI; `registry/` is generated from `packages/core` and never hand-edited.
- Zero third-party pub dependencies in `packages/core` and `packages/tokens`, aside from Flutter 3.50's decoupled `material_ui` package (`^1.11.0`): `packages/core/pubspec.yaml` declares it in `dependencies` (used by `theme_data_material.dart`, 27 `just_*_theme.dart` files for `ThemeExtension`, and 12 component files for `Icons`), and `packages/tokens/pubspec.yaml` lists it in `dev_dependencies` only (used in 4 test files, none in `lib/`).
- Single source of truth for docs component lists, slugs, categories, files, and dependencies: `registry/index.json` via generated data (`apps/docs/src/lib/components.generated.ts`).
- Strict ASCII purity across `apps/docs/src`, `apps/docs/content`, and `apps/docs/test` (enforced by automated tests, excluding localized UTF-8 copy in `cn` content and translation dictionaries).
- Strict Content Security Policy in `apps/docs/next.config.ts` (production disables `unsafe-eval`; `worker-src` allows `blob:` solely for multi-threaded Flutter `skwasm`).
- Undecided / unconfirmed product facts:
  - No confirmed pricing model, hosted cloud offering, or enterprise SLA.
  - No confirmed public analytics, adoption targets, or SLA commitments for the docs site.
  - Live-mode browser editing (`.impeccable/live/config.json`) is not configured yet because enabling it requires explicit consent to add a dev-only `localhost:8400` allowance in `apps/docs/next.config.ts`.

## Brand Commitments

- Name: JustUI.
- Unified identity across web docs and Flutter components: Ink and Paper.
- Voice and copy discipline: plain ASCII, technical, direct, no filler hype terms (avoid terms like "seamless", "unlock", "supercharge", "next-level", "effortless", "beautifully crafted"), and no emoji as icons or bullets.
- Localization commitment: keep `en`, `id`, and `cn` documentation and UI copy synchronized.
- Preset commitment: component demos and user-facing UI work consistently in both `default` and `neobrutalism` presets, in light and dark themes.

## Evidence on Hand

- Live Flutter components rendered via `apps/showcase` Wasm multi-view bridge (`apps/docs/src/app/[lang]/docs/components/` and MDX live-part embeds).
- Verified package sources in this monorepo: `registry/index.json` (`0.16.0`), `packages/core/pubspec.yaml` (`0.16.0`), `packages/tokens/pubspec.yaml` (`0.15.0`), `packages/cli/Cargo.toml` (`0.16.0`).
- Presets defined in `packages/core/lib/src/theme/preset_default.dart`, `preset_neobrutalism.dart`, and `preset_tokens.dart`.
- Localized documentation and guides under `apps/docs/content/docs/{en,id,cn}/`.
- Project links defined in `apps/docs/src/lib/site.ts`: repository, `CHANGELOG.md`, issues, and `LICENSE` on GitHub.
- Automated verification suites: Vitest unit tests, Playwright visual snapshots and accessibility checks (`@axe-core/playwright`), Flutter bridge tests, and bundle budget checks.
- Absences (do not fabricate):
  - No customer testimonials, user quotes, logos, or case studies.
  - No press mentions or third-party awards.
  - No published user-count, download-count, or adoption metrics.
  - No comparative performance benchmarks against other Flutter UI kits.

## Product Principles

1. Source ownership over lock-in: every documented pattern maps to inspectable source installed by the `justui` CLI with zero third-party dependencies in core and tokens.
2. Live parity over static claims: show real Flutter components in the browser alongside SSR fallbacks so engineers evaluate actual behavior across presets and themes.
3. Single source of truth: component metadata, token contracts, and CLI commands stay generated or verified against repository sources instead of duplicated by hand.
4. Direct technical clarity: write plain, concrete guidance across `en`, `id`, and `cn` without marketing filler.
5. Accessible by default: preserve keyboard usability, visible focus, reduced-motion handling, and verified contrast across every preset and theme combination.

## Accessibility & Inclusion

- Target standard: WCAG 2.2 AAA for text contrast (7:1 across text roles and surfaces) and AA for UI boundaries, icons, and focus rings (3:1).
- Full keyboard traversal, visible focus rings, logical tab order, no keyboard traps, and WAI-ARIA Authoring Practices patterns for interactive widgets (native elements first).
- Target sizes of at least 24x24 CSS px everywhere (44x44 for primary actions on touch layouts).
- Responsive layout down to 360px wide with no horizontal page scroll (verified at 360, 768, and 1280px).
- Information must never rely on color alone; status indicators pair color with distinct icon shapes and text.
- Honor `prefers-reduced-motion` on web and `animations.resolve(context)` in Flutter.
- Documentation supports English (`en`), Indonesian (`id`), and Simplified Chinese (`cn`).
