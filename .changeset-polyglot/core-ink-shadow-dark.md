---
"just_ui_core": patch
---

Use `JustBrandPalette.inkShadowDark` (`#11100f` at 40% alpha) for dark-mode shadows in `InkShadowScheme` instead of inverted `colors.textPrimary`, matching `JustShadows` and CSS `--ip-ink-shadow` so elevated surfaces cast dark drop shadows instead of bright glows.
