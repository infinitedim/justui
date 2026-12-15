import 'package:flutter/painting.dart';

import 'color_palette.dart';
import 'color_semantic.dart';
import 'oklch_engine.dart';

/// Represents a resolved set of semantic color tokens for JustUI.
///
/// Contains functional colors for surfaces, text, lines, interactions, and
/// statuses under the Ink and Paper token system.
abstract final class JustColorScheme {
  /// Base constructor for custom schemes.
  const JustColorScheme();

  // --- Surface Colors ---

  /// Page background. Never pure white or pure black.
  ///
  /// Base surface paired with text roles (>= 7:1) and control borders (>= 3:1).
  Color get canvas;

  /// Cards and inline containers.
  ///
  /// Must maintain >= 7:1 contrast with body text roles and >= 3:1 with
  /// [borderControl].
  Color get surface;

  /// Elevated host surface for dialogs, popovers, menus, sheets, and tooltips.
  ///
  /// Must maintain >= 7:1 contrast with body text roles and >= 3:1 with
  /// [borderControl]. Dark mode adds a [borderSubtle] edge against [scrim].
  Color get raised;

  /// Recessed surface for inputs, code blocks, and tracks.
  ///
  /// Must maintain >= 7:1 contrast with body text roles and >= 3:1 with
  /// [borderControl].
  Color get sunken;

  /// Hover background fill for ghost buttons, secondary actions, and list rows.
  ///
  /// Must maintain >= 7:1 contrast with body text roles and >= 3:1 with
  /// [borderControl].
  Color get hoverFill;

  /// Modal backdrop overlay color.
  ///
  /// Translucent ink (48% light, 72% dark). Light dialogs remain visible
  /// against it (>= 3:1); dark dialogs pair with a [borderSubtle] edge.
  Color get scrim;

  /// Text selection highlight background.
  ///
  /// Must maintain >= 7:1 contrast with [textPrimary]; never pair with
  /// [textTertiary].
  Color get selection;

  // --- Text Colors ---

  /// Primary text and ink border color.
  ///
  /// Contrast >= 7:1 (WCAG AAA) across all surfaces, [selection], and tints.
  Color get textPrimary;

  /// Secondary body text and caption color.
  ///
  /// Contrast >= 7:1 (WCAG AAA) across all surfaces.
  Color get textSecondary;

  /// Tertiary metadata and label text color (lightest allowed body text).
  ///
  /// Contrast >= 7:1 (WCAG AAA) across all surfaces.
  Color get textTertiary;

  /// Disabled text color.
  ///
  /// Intentionally exempt from text contrast floors for disabled controls.
  Color get textDisabled;

  /// Foreground text and icon color painted on [inverse], [inverseHover],
  /// [inversePressed], [error], and [errorHover].
  ///
  /// Contrast >= 7:1 (WCAG AAA) on all inverse and destructive fills.
  Color get onInverse;

  // --- Border and Focus Line Colors ---

  /// Decorative hairline divider and container border color.
  ///
  /// Exempt from 3:1 non-text contrast; collapses to [borderControl] in high
  /// contrast mode.
  Color get borderSubtle;

  /// Interactive control boundary color for inputs, checkboxes, and tracks.
  ///
  /// Contrast >= 3:1 (WCAG 1.4.11) across all surfaces.
  Color get borderControl;

  /// Focus indicator outline color.
  ///
  /// Contrast >= 3:1 (WCAG 1.4.11 / 2.4.13) across all surfaces.
  Color get focusRing;

  // --- Interaction Colors ---

  /// Primary ink fill for primary actions and active compact controls.
  ///
  /// Contrast >= 3:1 against surfaces and >= 7:1 with [onInverse].
  Color get inverse;

  /// Hovered primary ink fill.
  ///
  /// Contrast >= 7:1 with [onInverse].
  Color get inverseHover;

  /// Pressed primary ink fill.
  ///
  /// Contrast >= 7:1 with [onInverse].
  Color get inversePressed;

  // --- Status Colors ---

  /// Validation error, error border, and destructive action color (oxblood).
  ///
  /// Contrast >= 7:1 on surfaces and [errorTint], and >= 7:1 with [onInverse].
  Color get error;

  /// Hovered destructive action fill.
  ///
  /// Contrast >= 7:1 with [onInverse].
  Color get errorHover;

  /// Error alert, toast, and validation container background tint.
  ///
  /// Contrast >= 7:1 with both [textPrimary] and [error].
  Color get errorTint;

  /// Success icon and alert/toast title color (bottle green).
  ///
  /// Contrast >= 7:1 on surfaces and [successTint]. Never used as a border.
  Color get success;

  /// Success alert and toast container background tint.
  ///
  /// Contrast >= 7:1 with both [textPrimary] and [success].
  Color get successTint;

  /// Warning icon and alert/toast title color (cognac).
  ///
  /// Contrast >= 7:1 on surfaces and [warningTint].
  Color get warning;

  /// Warning alert and toast container background tint.
  ///
  /// Contrast >= 7:1 with both [textPrimary] and [warning].
  Color get warningTint;

  // --- Deprecated Legacy Getters ---

  /// Legacy alias forwarding to [canvas].
  @Deprecated('Use canvas instead. Removed in the next minor release.')
  Color get background => canvas;

  /// Legacy alias forwarding to [surface].
  @Deprecated('Use surface instead. Removed in the next minor release.')
  Color get card => surface;

  /// Legacy alias forwarding to [raised].
  @Deprecated('Use raised instead. Removed in the next minor release.')
  Color get elevated => raised;

  /// Legacy alias forwarding to [sunken].
  @Deprecated('Use sunken instead. Removed in the next minor release.')
  Color get muted => sunken;

  /// Legacy alias forwarding to [scrim].
  @Deprecated('Use scrim instead. Removed in the next minor release.')
  Color get overlay => scrim;

  /// Legacy alias forwarding to [onInverse].
  @Deprecated('Use onInverse instead. Removed in the next minor release.')
  Color get textInverse => onInverse;

  /// Legacy alias forwarding to [borderControl].
  @Deprecated('Use borderControl instead. Removed in the next minor release.')
  Color get borderDefault => borderControl;

  /// Legacy alias forwarding to [inverse].
  @Deprecated('Use inverse instead. Removed in the next minor release.')
  Color get borderFocus => inverse;

  /// Legacy alias forwarding to [error].
  @Deprecated('Use error instead. Removed in the next minor release.')
  Color get borderError => error;

  /// Legacy alias forwarding to [textPrimary].
  @Deprecated('Use textPrimary instead. Removed in the next minor release.')
  Color get info => textPrimary;

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is JustColorScheme &&
        other.canvas == canvas &&
        other.surface == surface &&
        other.raised == raised &&
        other.sunken == sunken &&
        other.hoverFill == hoverFill &&
        other.scrim == scrim &&
        other.selection == selection &&
        other.textPrimary == textPrimary &&
        other.textSecondary == textSecondary &&
        other.textTertiary == textTertiary &&
        other.textDisabled == textDisabled &&
        other.onInverse == onInverse &&
        other.borderSubtle == borderSubtle &&
        other.borderControl == borderControl &&
        other.focusRing == focusRing &&
        other.inverse == inverse &&
        other.inverseHover == inverseHover &&
        other.inversePressed == inversePressed &&
        other.error == error &&
        other.errorHover == errorHover &&
        other.errorTint == errorTint &&
        other.success == success &&
        other.successTint == successTint &&
        other.warning == warning &&
        other.warningTint == warningTint;
  }

  @override
  int get hashCode {
    return Object.hashAll(<Object?>[
      canvas,
      surface,
      raised,
      sunken,
      hoverFill,
      scrim,
      selection,
      textPrimary,
      textSecondary,
      textTertiary,
      textDisabled,
      onInverse,
      borderSubtle,
      borderControl,
      focusRing,
      inverse,
      inverseHover,
      inversePressed,
      error,
      errorHover,
      errorTint,
      success,
      successTint,
      warning,
      warningTint,
    ]);
  }
}

final class _JustColorSchemeLight extends JustColorScheme {
  const _JustColorSchemeLight();

  @override
  Color get canvas => JustColorSemanticLight.canvas;
  @override
  Color get surface => JustColorSemanticLight.surface;
  @override
  Color get raised => JustColorSemanticLight.raised;
  @override
  Color get sunken => JustColorSemanticLight.sunken;
  @override
  Color get hoverFill => JustColorSemanticLight.hoverFill;
  @override
  Color get scrim => JustColorSemanticLight.scrim;
  @override
  Color get selection => JustColorSemanticLight.selection;
  @override
  Color get textPrimary => JustColorSemanticLight.textPrimary;
  @override
  Color get textSecondary => JustColorSemanticLight.textSecondary;
  @override
  Color get textTertiary => JustColorSemanticLight.textTertiary;
  @override
  Color get textDisabled => JustColorSemanticLight.textDisabled;
  @override
  Color get onInverse => JustColorSemanticLight.onInverse;
  @override
  Color get borderSubtle => JustColorSemanticLight.borderSubtle;
  @override
  Color get borderControl => JustColorSemanticLight.borderControl;
  @override
  Color get focusRing => JustColorSemanticLight.focusRing;
  @override
  Color get inverse => JustColorSemanticLight.inverse;
  @override
  Color get inverseHover => JustColorSemanticLight.inverseHover;
  @override
  Color get inversePressed => JustColorSemanticLight.inversePressed;
  @override
  Color get error => JustColorSemanticLight.error;
  @override
  Color get errorHover => JustColorSemanticLight.errorHover;
  @override
  Color get errorTint => JustColorSemanticLight.errorTint;
  @override
  Color get success => JustColorSemanticLight.success;
  @override
  Color get successTint => JustColorSemanticLight.successTint;
  @override
  Color get warning => JustColorSemanticLight.warning;
  @override
  Color get warningTint => JustColorSemanticLight.warningTint;
}

final class _JustColorSchemeDark extends JustColorScheme {
  const _JustColorSchemeDark();

  @override
  Color get canvas => JustColorSemanticDark.canvas;
  @override
  Color get surface => JustColorSemanticDark.surface;
  @override
  Color get raised => JustColorSemanticDark.raised;
  @override
  Color get sunken => JustColorSemanticDark.sunken;
  @override
  Color get hoverFill => JustColorSemanticDark.hoverFill;
  @override
  Color get scrim => JustColorSemanticDark.scrim;
  @override
  Color get selection => JustColorSemanticDark.selection;
  @override
  Color get textPrimary => JustColorSemanticDark.textPrimary;
  @override
  Color get textSecondary => JustColorSemanticDark.textSecondary;
  @override
  Color get textTertiary => JustColorSemanticDark.textTertiary;
  @override
  Color get textDisabled => JustColorSemanticDark.textDisabled;
  @override
  Color get onInverse => JustColorSemanticDark.onInverse;
  @override
  Color get borderSubtle => JustColorSemanticDark.borderSubtle;
  @override
  Color get borderControl => JustColorSemanticDark.borderControl;
  @override
  Color get focusRing => JustColorSemanticDark.focusRing;
  @override
  Color get inverse => JustColorSemanticDark.inverse;
  @override
  Color get inverseHover => JustColorSemanticDark.inverseHover;
  @override
  Color get inversePressed => JustColorSemanticDark.inversePressed;
  @override
  Color get error => JustColorSemanticDark.error;
  @override
  Color get errorHover => JustColorSemanticDark.errorHover;
  @override
  Color get errorTint => JustColorSemanticDark.errorTint;
  @override
  Color get success => JustColorSemanticDark.success;
  @override
  Color get successTint => JustColorSemanticDark.successTint;
  @override
  Color get warning => JustColorSemanticDark.warning;
  @override
  Color get warningTint => JustColorSemanticDark.warningTint;
}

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
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Pure white.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color white = JustColorPalette.white;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Pure black.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color black = JustColorPalette.black;

  // --- Neutral Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 50 (Slate-like).
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral50 = JustColorPalette.neutral50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral100 = JustColorPalette.neutral100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral200 = JustColorPalette.neutral200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral300 = JustColorPalette.neutral300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral400 = JustColorPalette.neutral400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral500 = JustColorPalette.neutral500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral600 = JustColorPalette.neutral600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral700 = JustColorPalette.neutral700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral800 = JustColorPalette.neutral800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral900 = JustColorPalette.neutral900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Neutral shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color neutral950 = JustColorPalette.neutral950;

  // --- Primary Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary50 = JustColorPalette.primary50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary100 = JustColorPalette.primary100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary200 = JustColorPalette.primary200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary300 = JustColorPalette.primary300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary400 = JustColorPalette.primary400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary500 = JustColorPalette.primary500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary600 = JustColorPalette.primary600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary700 = JustColorPalette.primary700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary800 = JustColorPalette.primary800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary900 = JustColorPalette.primary900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Primary shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color primary950 = JustColorPalette.primary950;

  // --- Success Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success50 = JustColorPalette.success50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success100 = JustColorPalette.success100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success200 = JustColorPalette.success200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success300 = JustColorPalette.success300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success400 = JustColorPalette.success400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success500 = JustColorPalette.success500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success600 = JustColorPalette.success600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success700 = JustColorPalette.success700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success800 = JustColorPalette.success800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success900 = JustColorPalette.success900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Success shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color success950 = JustColorPalette.success950;

  // --- Warning Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning50 = JustColorPalette.warning50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning100 = JustColorPalette.warning100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning200 = JustColorPalette.warning200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning300 = JustColorPalette.warning300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning400 = JustColorPalette.warning400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning500 = JustColorPalette.warning500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning600 = JustColorPalette.warning600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning700 = JustColorPalette.warning700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning800 = JustColorPalette.warning800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning900 = JustColorPalette.warning900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Warning shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color warning950 = JustColorPalette.warning950;

  // --- Error Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error50 = JustColorPalette.error50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error100 = JustColorPalette.error100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error200 = JustColorPalette.error200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error300 = JustColorPalette.error300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error400 = JustColorPalette.error400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error500 = JustColorPalette.error500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error600 = JustColorPalette.error600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error700 = JustColorPalette.error700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error800 = JustColorPalette.error800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error900 = JustColorPalette.error900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Error shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color error950 = JustColorPalette.error950;

  // --- Info Shades ---
  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 50.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info50 = JustColorPalette.info50;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 100.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info100 = JustColorPalette.info100;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 200.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info200 = JustColorPalette.info200;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 300.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info300 = JustColorPalette.info300;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 400.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info400 = JustColorPalette.info400;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 500.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info500 = JustColorPalette.info500;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 600.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info600 = JustColorPalette.info600;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 700.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info700 = JustColorPalette.info700;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 800.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info800 = JustColorPalette.info800;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 900.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info900 = JustColorPalette.info900;

  // ignore: deprecated_member_use_from_same_package // Deprecated re-export of deprecated JustColorPalette.
  /// Info shade 950.
  @Deprecated('Use JustBrandPalette or JustColorScheme roles instead.')
  static const Color info950 = JustColorPalette.info950;
}

/// A concrete implementation of [JustColorScheme] that allows passing custom colors.
final class CustomColorScheme extends JustColorScheme {
  @override
  final Color canvas;
  @override
  final Color surface;
  @override
  final Color raised;
  @override
  final Color sunken;
  @override
  final Color hoverFill;
  @override
  final Color selection;
  @override
  final Color textPrimary;
  @override
  final Color textSecondary;
  @override
  final Color textTertiary;
  @override
  final Color textDisabled;
  @override
  final Color onInverse;
  @override
  final Color borderSubtle;
  @override
  final Color borderControl;
  @override
  final Color focusRing;
  @override
  final Color inverse;
  @override
  final Color error;
  @override
  final Color success;
  @override
  final Color warning;

  final Color? _scrim;
  final Color? _inverseHover;
  final Color? _inversePressed;
  final Color? _errorHover;
  final Color? _errorTint;
  final Color? _successTint;
  final Color? _warningTint;

  @override
  Color get scrim => _scrim ?? textPrimary.withValues(alpha: 0.48);

  @override
  Color get inverseHover => _inverseHover ?? _shiftTowardCanvas(inverse, 0.10);

  @override
  Color get inversePressed =>
      _inversePressed ?? _shiftTowardCanvas(inverse, 0.18);

  @override
  Color get errorHover => _errorHover ?? _shiftTowardCanvas(error, 0.04);

  @override
  Color get errorTint => _errorTint ?? _alphaTint(error);

  @override
  Color get successTint => _successTint ?? _alphaTint(success);

  @override
  Color get warningTint => _warningTint ?? _alphaTint(warning);

  const CustomColorScheme._(
    this.canvas,
    this.surface,
    this.raised,
    this.sunken,
    this.hoverFill,
    this._scrim,
    this.selection,
    this.textPrimary,
    this.textSecondary,
    this.textTertiary,
    this.textDisabled,
    this.onInverse,
    this.borderSubtle,
    this.borderControl,
    this.focusRing,
    this.inverse,
    this._inverseHover,
    this._inversePressed,
    this.error,
    this._errorHover,
    this._errorTint,
    this.success,
    this._successTint,
    this.warning,
    this._warningTint,
  );

  /// Creates a custom color scheme from explicit Ink and Paper roles.
  ///
  /// All 25 roles are required except [scrim], which defaults to [textPrimary]
  /// at 48% alpha when omitted.
  const CustomColorScheme.roles({
    required Color canvas,
    required Color surface,
    required Color raised,
    required Color sunken,
    required Color hoverFill,
    Color? scrim,
    required Color selection,
    required Color textPrimary,
    required Color textSecondary,
    required Color textTertiary,
    required Color textDisabled,
    required Color onInverse,
    required Color borderSubtle,
    required Color borderControl,
    required Color focusRing,
    required Color inverse,
    required Color inverseHover,
    required Color inversePressed,
    required Color error,
    required Color errorHover,
    required Color errorTint,
    required Color success,
    required Color successTint,
    required Color warning,
    required Color warningTint,
  }) : this._(
         canvas,
         surface,
         raised,
         sunken,
         hoverFill,
         scrim,
         selection,
         textPrimary,
         textSecondary,
         textTertiary,
         textDisabled,
         onInverse,
         borderSubtle,
         borderControl,
         focusRing,
         inverse,
         inverseHover,
         inversePressed,
         error,
         errorHover,
         errorTint,
         success,
         successTint,
         warning,
         warningTint,
       );

  /// Legacy 16-role custom color scheme constructor.
  ///
  /// Maps [background], [card], [elevated], [muted], [overlay], [textPrimary],
  /// [textSecondary], [textDisabled], [textInverse], [borderDefault],
  /// [borderFocus], [borderError], [success], [warning], [error], and [info]
  /// into Ink and Paper roles and derives hover/tint states on read.
  @Deprecated('Use CustomColorScheme.roles. Removed in the next minor release.')
  const CustomColorScheme({
    required Color background,
    required Color card,
    required Color elevated,
    required Color muted,
    required Color overlay,
    required Color textPrimary,
    required Color textSecondary,
    required Color textDisabled,
    required Color textInverse,
    required Color borderDefault,
    required Color borderFocus,
    required Color borderError,
    required Color success,
    required Color warning,
    required Color error,
    required Color info,
  }) : this._(
         background,
         card,
         elevated,
         muted,
         muted,
         overlay,
         borderDefault,
         textPrimary,
         textSecondary,
         textSecondary,
         textDisabled,
         textInverse,
         borderDefault,
         borderDefault,
         borderFocus,
         borderFocus,
         null,
         null,
         error,
         null,
         null,
         success,
         null,
         warning,
         null,
       );

  Color _shiftTowardCanvas(Color source, double delta) {
    final OklchColor src = OklchEngine.fromColor(source);
    final double canvasL = OklchEngine.fromColor(canvas).l;
    final double diff = canvasL - src.l;
    final double targetL = diff.abs() <= delta
        ? canvasL
        : (src.l + (diff > 0 ? delta : -delta)).clamp(0.0, 1.0);
    return OklchEngine.toColor(
      OklchColor(targetL, src.c, src.h),
      alpha: source.a,
    );
  }

  Color _alphaTint(Color status) =>
      Color.alphaBlend(status.withValues(alpha: 0.08), canvas);

  /// Returns a copy of this scheme with the specified roles replaced.
  CustomColorScheme copyWith({
    Color? canvas,
    Color? surface,
    Color? raised,
    Color? sunken,
    Color? hoverFill,
    Color? scrim,
    Color? selection,
    Color? textPrimary,
    Color? textSecondary,
    Color? textTertiary,
    Color? textDisabled,
    Color? onInverse,
    Color? borderSubtle,
    Color? borderControl,
    Color? focusRing,
    Color? inverse,
    Color? inverseHover,
    Color? inversePressed,
    Color? error,
    Color? errorHover,
    Color? errorTint,
    Color? success,
    Color? successTint,
    Color? warning,
    Color? warningTint,
  }) {
    return CustomColorScheme.roles(
      canvas: canvas ?? this.canvas,
      surface: surface ?? this.surface,
      raised: raised ?? this.raised,
      sunken: sunken ?? this.sunken,
      hoverFill: hoverFill ?? this.hoverFill,
      scrim: scrim ?? this.scrim,
      selection: selection ?? this.selection,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textTertiary: textTertiary ?? this.textTertiary,
      textDisabled: textDisabled ?? this.textDisabled,
      onInverse: onInverse ?? this.onInverse,
      borderSubtle: borderSubtle ?? this.borderSubtle,
      borderControl: borderControl ?? this.borderControl,
      focusRing: focusRing ?? this.focusRing,
      inverse: inverse ?? this.inverse,
      inverseHover: inverseHover ?? this.inverseHover,
      inversePressed: inversePressed ?? this.inversePressed,
      error: error ?? this.error,
      errorHover: errorHover ?? this.errorHover,
      errorTint: errorTint ?? this.errorTint,
      success: success ?? this.success,
      successTint: successTint ?? this.successTint,
      warning: warning ?? this.warning,
      warningTint: warningTint ?? this.warningTint,
    );
  }

  /// Legacy semantic resolver that ignores [preset] and builds Ink and Paper
  /// roles from its inputs through the legacy constructor.
  @Deprecated('Use CustomColorScheme.roles. Removed in the next minor release.')
  factory CustomColorScheme.resolveSemantic({
    required Color background,
    required Color card,
    required Color elevated,
    required Color muted,
    required Color overlay,
    required Color borderFocus,
    required Color success,
    required Color warning,
    required Color error,
    required Color info,
    required bool isDark,
    required JustThemePreset preset,
  }) {
    final Color semanticTextPrimary = isDark
        ? JustColorSemanticDark.textPrimary
        : JustColorSemanticLight.textPrimary;
    final Color semanticTextSecondary = isDark
        ? JustColorSemanticDark.textSecondary
        : JustColorSemanticLight.textSecondary;
    final Color semanticTextDisabled = isDark
        ? JustColorSemanticDark.textDisabled
        : JustColorSemanticLight.textDisabled;
    final Color semanticOnInverse = isDark
        ? JustColorSemanticDark.onInverse
        : JustColorSemanticLight.onInverse;
    final Color semanticBorderControl = isDark
        ? JustColorSemanticDark.borderControl
        : JustColorSemanticLight.borderControl;

    // ignore: deprecated_member_use_from_same_package // Legacy resolver delegates to deprecated unnamed constructor per FR-2.6.
    return CustomColorScheme(
      background: background,
      card: card,
      elevated: elevated,
      muted: muted,
      overlay: overlay,
      textPrimary: semanticTextPrimary,
      textSecondary: semanticTextSecondary,
      textDisabled: semanticTextDisabled,
      textInverse: semanticOnInverse,
      borderDefault: semanticBorderControl,
      borderFocus: borderFocus,
      borderError: error,
      success: success,
      warning: warning,
      error: error,
      info: info,
    );
  }
}
