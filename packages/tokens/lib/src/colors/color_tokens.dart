import 'package:flutter/painting.dart';

import 'color_palette.dart';
import 'color_semantic.dart';
import 'oklch_engine.dart';

part 'color_schemes.dart';
part 'custom_color_scheme.dart';

/// Visual style presets for JustUI.
enum JustThemePreset {
  /// The default modern/clean styling.
  default_,

  /// Neobrutalism preset with thick borders and flat offset shadows.
  neobrutalism,
}

/// Aggregated color tokens class exposing semantic schemes and deprecated
/// raw palette aliases.
///
/// Use [JustColors.light] and [JustColors.dark] to retrieve semantic schemes.
abstract final class JustColors {
  // --- Static Theme Schemes ---

  /// The default light theme color scheme.
  static const JustColorScheme lightScheme = _JustColorSchemeLight();

  /// The default dark theme color scheme.
  static const JustColorScheme darkScheme = _JustColorSchemeDark();

  /// Legacy light alias forwarding to [lightScheme].
  @Deprecated('Use lightScheme instead. Removed in the next minor release.')
  static const JustColorScheme neobrutalismLightScheme = lightScheme;

  /// Legacy dark alias forwarding to [darkScheme].
  @Deprecated('Use darkScheme instead. Removed in the next minor release.')
  static const JustColorScheme neobrutalismDarkScheme = darkScheme;

  /// Returns the default light theme color scheme.
  static JustColorScheme light() => lightScheme;

  /// Returns the default dark theme color scheme.
  static JustColorScheme dark() => darkScheme;

  /// Legacy light factory forwarding to [light].
  @Deprecated('Use light() instead. Removed in the next minor release.')
  static JustColorScheme neobrutalismLight() => lightScheme;

  /// Legacy dark factory forwarding to [dark].
  @Deprecated('Use dark() instead. Removed in the next minor release.')
  static JustColorScheme neobrutalismDark() => darkScheme;

  // --- Deprecated Raw Palette Constants ---
  /// Pure white.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color white = JustColorPalette.white;

  /// Pure black.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color black = JustColorPalette.black;

  // --- Neutral Shades ---
  /// Neutral shade 50 (Slate-like).
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral50 = JustColorPalette.neutral50;

  /// Neutral shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral100 = JustColorPalette.neutral100;

  /// Neutral shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral200 = JustColorPalette.neutral200;

  /// Neutral shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral300 = JustColorPalette.neutral300;

  /// Neutral shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral400 = JustColorPalette.neutral400;

  /// Neutral shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral500 = JustColorPalette.neutral500;

  /// Neutral shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral600 = JustColorPalette.neutral600;

  /// Neutral shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral700 = JustColorPalette.neutral700;

  /// Neutral shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral800 = JustColorPalette.neutral800;

  /// Neutral shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral900 = JustColorPalette.neutral900;

  /// Neutral shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color neutral950 = JustColorPalette.neutral950;

  // --- Primary Shades ---
  /// Primary shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary50 = JustColorPalette.primary50;

  /// Primary shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary100 = JustColorPalette.primary100;

  /// Primary shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary200 = JustColorPalette.primary200;

  /// Primary shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary300 = JustColorPalette.primary300;

  /// Primary shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary400 = JustColorPalette.primary400;

  /// Primary shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary500 = JustColorPalette.primary500;

  /// Primary shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary600 = JustColorPalette.primary600;

  /// Primary shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary700 = JustColorPalette.primary700;

  /// Primary shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary800 = JustColorPalette.primary800;

  /// Primary shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary900 = JustColorPalette.primary900;

  /// Primary shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color primary950 = JustColorPalette.primary950;

  // --- Success Shades ---
  /// Success shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success50 = JustColorPalette.success50;

  /// Success shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success100 = JustColorPalette.success100;

  /// Success shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success200 = JustColorPalette.success200;

  /// Success shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success300 = JustColorPalette.success300;

  /// Success shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success400 = JustColorPalette.success400;

  /// Success shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success500 = JustColorPalette.success500;

  /// Success shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success600 = JustColorPalette.success600;

  /// Success shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success700 = JustColorPalette.success700;

  /// Success shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success800 = JustColorPalette.success800;

  /// Success shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success900 = JustColorPalette.success900;

  /// Success shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color success950 = JustColorPalette.success950;

  // --- Warning Shades ---
  /// Warning shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning50 = JustColorPalette.warning50;

  /// Warning shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning100 = JustColorPalette.warning100;

  /// Warning shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning200 = JustColorPalette.warning200;

  /// Warning shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning300 = JustColorPalette.warning300;

  /// Warning shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning400 = JustColorPalette.warning400;

  /// Warning shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning500 = JustColorPalette.warning500;

  /// Warning shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning600 = JustColorPalette.warning600;

  /// Warning shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning700 = JustColorPalette.warning700;

  /// Warning shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning800 = JustColorPalette.warning800;

  /// Warning shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning900 = JustColorPalette.warning900;

  /// Warning shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color warning950 = JustColorPalette.warning950;

  // --- Error Shades ---
  /// Error shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error50 = JustColorPalette.error50;

  /// Error shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error100 = JustColorPalette.error100;

  /// Error shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error200 = JustColorPalette.error200;

  /// Error shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error300 = JustColorPalette.error300;

  /// Error shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error400 = JustColorPalette.error400;

  /// Error shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error500 = JustColorPalette.error500;

  /// Error shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error600 = JustColorPalette.error600;

  /// Error shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error700 = JustColorPalette.error700;

  /// Error shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error800 = JustColorPalette.error800;

  /// Error shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error900 = JustColorPalette.error900;

  /// Error shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color error950 = JustColorPalette.error950;

  // --- Info Shades ---
  /// Info shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info50 = JustColorPalette.info50;

  /// Info shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info100 = JustColorPalette.info100;

  /// Info shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info200 = JustColorPalette.info200;

  /// Info shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info300 = JustColorPalette.info300;

  /// Info shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info400 = JustColorPalette.info400;

  /// Info shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info500 = JustColorPalette.info500;

  /// Info shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info600 = JustColorPalette.info600;

  /// Info shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info700 = JustColorPalette.info700;

  /// Info shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info800 = JustColorPalette.info800;

  /// Info shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info900 = JustColorPalette.info900;

  /// Info shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  static const Color info950 = JustColorPalette.info950;
}
