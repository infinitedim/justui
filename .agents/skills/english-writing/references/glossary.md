# Terminology decisions

Treat these entries as starting points. Confirm nearest usages in code or docs,
keep runtime identifiers exact, and preserve published product names.

| Term | Preferred English usage | Boundary or verified repo evidence |
| --- | --- | --- |
| `JustUI` | `JustUI` in prose and labels | Keep `justui` lowercase only in CLI commands, flags, and file paths (`apps/docs/src/lib/site-translations.ts`). |
| `Part 404` / `part` | `Part 404`; lowercase `part` | Use `Part 404` for the 404 headline and `part` for one item on a runner (`apps/docs/src/lib/not-found-translations.ts`). |
| `runner` | Lowercase `runner` | Live preset tray holding parts on landing, 404, and components pages (`apps/docs/src/lib/kit-translations.ts`). |
| `preset` (`Default` / `Neobrutalism`) | `Default`, `Neobrutalism` in prose | Keep `default` and `neobrutalism` lowercase for CLI flags, config, and code values (`apps/docs/src/lib/presets.ts`). |
| `Widget` vs. `widget` | `Widget` (type); `widget` (prose) | Code-font `Widget` for the Dart class or parameter type (`apps/docs/content/docs/en/components/button.mdx`). |
| `Skeleton` / `JustSkeleton` | `Skeleton` (title) / `JustSkeleton` | Use lowercase `skeleton` for the generic loading placeholder (`apps/docs/content/docs/en/components/skeleton.mdx`). |
| `Overlay` / `Overlays` | `Overlays` (group) / `overlay` (prose) | Capitalize for the runner group (`apps/docs/src/lib/components-page-translations.ts`); preserve `JustBadge.overlay` (`apps/docs/content/docs/en/components/badge.mdx`) and lowercase `overlay` for floating dialog or toast layers (`apps/docs/content/docs/en/components/dialog.mdx`, `apps/docs/content/docs/en/components/toast.mdx`). |
| Pluralizing Dart classes | `JustAvatar widgets` / `JustAvatar objects` | Do not append `-s` directly to a class token like `[JustAvatar]s` (`packages/core/lib/src/components/avatar/just_avatar_group.dart`). |
| `your_app` | `your_app` verbatim | Placeholder package name in Dart snippet imports; readers swap it for their `pubspec.yaml` name (`apps/docs/content/docs/en/installation.mdx`, `quick-start.mdx`). |
| US spelling vs. `Colors.grey` | `color`, `gray` in prose | Always use US spelling in prose (`apps/docs/content/docs/en/guides/accessibility.mdx`), while keeping Flutter SDK identifiers such as `Colors.grey` verbatim (`apps/docs/content/docs/en/components/skeleton.mdx`). |

Paths in the table are relative to the repository root. Use the
[JustUI profile](justui-profile.md) for locale and encoding rules.
