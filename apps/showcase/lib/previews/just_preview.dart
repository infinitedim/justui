import 'package:flutter/widgets.dart';
import 'package:flutter/widget_previews.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:material_ui/material_ui.dart' show Material, Theme, ThemeData;

import '../scenes/scene.dart';
import '../scenes/scene_registry.dart';
import '../scenes/strings.dart';
import '../theme/ink_paper_extensions.dart';
import '../theme/ink_paper_theme.dart';

/// Preview theme provider applying a showcase [JustThemePreset] and [InkPaperMode].
final class JustPreviewThemeData extends PreviewThemeData {
  /// The JustUI preset to preview.
  final JustThemePreset preset;

  /// The Ink and Paper brightness mode to preview.
  final InkPaperMode mode;

  /// Creates a [JustPreviewThemeData] for [preset] and [mode].
  const JustPreviewThemeData({required this.preset, required this.mode});

  @override
  Widget apply(BuildContext context, Widget child) {
    final JustThemeData justTheme = InkPaperTheme.build(preset, mode);
    final ThemeData materialTheme = justTheme.toThemeData(
      additionalExtensions: inkPaperExtensions(
        preset,
        InkPaperTheme.roles(mode),
      ),
    );
    return JustThemeProvider(
      lightTheme: justTheme,
      darkTheme: justTheme,
      initialThemeMode: .light,
      transitionDuration: .zero,
      child: Theme(data: materialTheme, child: child),
    );
  }
}

/// Builds the default preset light preview theme.
PreviewThemeData justLightPreviewTheme() =>
    const JustPreviewThemeData(preset: .default_, mode: .light);

/// Builds the default preset dark preview theme.
PreviewThemeData justDarkPreviewTheme() =>
    const JustPreviewThemeData(preset: .default_, mode: .dark);

/// Builds the neobrutalism preset light preview theme.
PreviewThemeData justNeobrutalismLightPreviewTheme() =>
    const JustPreviewThemeData(preset: .neobrutalism, mode: .light);

/// Builds the neobrutalism preset dark preview theme.
PreviewThemeData justNeobrutalismDarkPreviewTheme() =>
    const JustPreviewThemeData(preset: .neobrutalism, mode: .dark);

/// Wraps a scene widget with the active showcase surface background and padding.
Widget justScenePreviewWrapper(Widget child) {
  return Builder(
    builder: (BuildContext context) {
      final JustColorScheme colors = context.justColors;
      return ColoredBox(
        color: colors.background,
        child: Material(
          type: .transparency,
          child: Center(
            child: Padding(padding: const .all(12.0), child: child),
          ),
        ),
      );
    },
  );
}

/// Multi-preview annotation rendering a showcase scene across Light, Dark,
/// Neobrutalism Light, and Neobrutalism Dark themes.
final class JustScenePreview extends MultiPreview {
  /// Category group shown in the Flutter widget previewer.
  final String group;

  /// Component display name prefixed to each theme variant.
  final String? name;

  /// Suggested preview canvas size.
  final Size? size;

  /// Creates a [JustScenePreview] covering all four showcase theme combinations.
  const JustScenePreview({this.group = 'Components', this.name, this.size});

  String _variantName(String variant) =>
      name == null ? variant : '$name ($variant)';

  @override
  List<Preview> get previews => <Preview>[
    Preview(
      group: group,
      name: _variantName('Default Light'),
      size: size,
      brightness: .light,
      theme: justLightPreviewTheme,
      wrapper: justScenePreviewWrapper,
    ),
    Preview(
      group: group,
      name: _variantName('Default Dark'),
      size: size,
      brightness: .dark,
      theme: justDarkPreviewTheme,
      wrapper: justScenePreviewWrapper,
    ),
    Preview(
      group: group,
      name: _variantName('Neobrutalism Light'),
      size: size,
      brightness: .light,
      theme: justNeobrutalismLightPreviewTheme,
      wrapper: justScenePreviewWrapper,
    ),
    Preview(
      group: group,
      name: _variantName('Neobrutalism Dark'),
      size: size,
      brightness: .dark,
      theme: justNeobrutalismDarkPreviewTheme,
      wrapper: justScenePreviewWrapper,
    ),
  ];
}

/// Builds a scene registered under [slug] in [sceneRegistry] with default strings.
Widget buildScenePreview(BuildContext context, String slug) {
  final SceneBuilder builder = sceneRegistry[slug]!;
  return builder(context, const SceneContext(strings: KitStrings()));
}
