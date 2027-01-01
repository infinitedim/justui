import 'dart:ui' show Brightness;

import 'package:just_ui_core/just_ui_core.dart';

import 'ink_paper_tokens.dart';

/// Light or dark Ink and Paper mode.
enum InkPaperMode {
  /// Paper: ink text on a warm off-white canvas.
  light,

  /// Ink: paper text on a warm near-black canvas.
  dark,
}

/// Builds the shared Ink and Paper theme for the docs Flutter bridge.
abstract final class InkPaperTheme {
  /// Family declared in the showcase pubspec for all text.
  static const String fontFamily = 'PlusJakartaSans';

  /// Family declared in the showcase pubspec for code and keys.
  static const String monoFontFamily = 'IBMPlexMono';

  /// The roles of [mode].
  static InkPaperRoles roles(InkPaperMode mode) =>
      InkPaperRoles(mode == .light ? JustColors.light() : JustColors.dark());

  /// The complete theme for [preset] in [mode].
  static JustThemeData build(JustThemePreset preset, InkPaperMode mode) =>
      JustThemeData.inkAndPaper(
        brightness: mode == .light ? Brightness.light : Brightness.dark,
        preset: preset,
      );
}
