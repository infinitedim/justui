JustUI copies Flutter source into your application. Read justui.config.yaml and
the local Dart declarations before suggesting a change. The project owns its edits.
Use justui search, justui view and justui add for missing widgets. Ask before
adding a dependency. Import local files instead of installing a JustUI widget
package from pub.dev. Prefer Flutter SDK primitives and existing dependencies.

- Import the theme extensions from package:{package}/core/just_ui_core.dart.
- Inside build, subscribe only to what the widget needs with context.justColors,
  context.justTypo, context.justSpacing, context.justRadius or context.justPresetTokens.
  Avoid context.justTheme in small widgets and Theme.of(context) for JustUI tokens.
- In event callbacks use context.readTheme() to read without subscribing.
- Let JustPresetTokens resolve borders and shadows. Use spacing and radius
  from the theme. Prefer .symmetric(horizontal: spacing.md) and .all(radius.lg)
  where the argument type is known. Follow the project's Dart target.
- Components live in {widgets}. Tokens live in {tokens}. Shared helpers live
  in {shared}. Do not import private helpers as public components.
- Check justui diff before updating copied files. Run justui ai refresh after
  adding, updating, editing or removing components. Use llms-full.txt for
  signatures after justui ai init. Check local code if a reference is stale.
