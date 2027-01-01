---
"just_ui_tokens": patch
"justui_cli": patch
---

Align remaining workspace `pubspec.yaml` files (`root`, `apps/sandbox`, `apps/showcase`) and MDX snippet analyzer with `flutter: ">=3.47.0"`, fix stale Halley comments in `oklch_engine.dart` and the em dash in `packages/tokens/pubspec.yaml`, add a Flutter `< 3.47.0` compatibility warning and updated checks in `justui doctor`, remove the no-op `--category` flag from `justui create`, fix `justui search` help text, allow `justui preset apply` with zero installed components, align `JUSTUI_OFFLINE` handling in `registry.rs`, support typed `const <ThemeExtension<dynamic>>[` in `sanitize_theme_data_material`, replace hardcoded ANSI escapes and Indonesian text in `add.rs`, and validate Windows PE AMD64 headers with integrity exit code `4` in `upgrade.rs`.
