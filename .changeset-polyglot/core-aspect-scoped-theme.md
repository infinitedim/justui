---
"just_ui_core": patch
---

Migrate remaining aspectless `JustThemeProvider.of(context)` and `context.justTheme` calls across core components to aspect-scoped getters (`context.justColors`, `context.justTypo`, `context.justSpacing`, `context.justRadius`, `context.justShadows`, `context.justAnimations`, `context.justPresetTokens`) and `JustThemeProvider.maybeRead(context)` inside imperative overlay builders so widgets only rebuild when the theme aspects they read change.
