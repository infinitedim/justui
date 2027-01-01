import 'dart:ui' show Brightness;

import '../just_ui_core.dart';

/// Ink and Paper light theme.
final JustThemeData justThemeLight = JustThemeData.inkAndPaper(
  brightness: Brightness.light,
  preset: JustThemePreset.neobrutalism,
);

/// Ink and Paper dark theme.
final JustThemeData justThemeDark = JustThemeData.inkAndPaper(
  brightness: Brightness.dark,
  preset: JustThemePreset.neobrutalism,
);

/// Default bootstrap theme matching configuration.
final JustThemeData justTheme = justThemeLight;
