part of 'color_tokens.dart';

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
  /// [borderControl]. Against composited [scrim], light [raised] achieves
  /// 3.35-3.68:1 across surfaces, while dark [raised] sits at 1.13-1.18:1 and
  /// pairs with a [borderSubtle] edge (1.35-1.39:1 over canvas/surface/raised/
  /// hoverFill, 1.40:1 over sunken), upgrading to [borderControl] (4.14-4.30:1)
  /// in high contrast mode.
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
  /// Translucent ink (48% light, 72% dark). Light [raised] dialogs remain
  /// visible against composited scrim (3.35-3.68:1 across surfaces). Dark
  /// [raised] dialogs sit at 1.13-1.18:1 and pair with a [borderSubtle] edge
  /// (1.35-1.39:1 over canvas/surface/raised/hoverFill, 1.40:1 over sunken),
  /// upgrading to [borderControl] (4.14-4.30:1) in high contrast mode.
  Color get scrim;

  /// Text selection highlight background.
  ///
  /// Maintains >= 7:1 contrast with [textPrimary] (14.30:1 light, 9.98:1 dark).
  /// Avoid pairing other roles on [selection]: [textSecondary] dark (6.40:1),
  /// [textTertiary] (6.07:1 light, 5.02:1 dark), and status roles
  /// [error]/[success]/[warning] (5.87-6.94:1 across modes) fall below 7:1,
  /// and [borderControl] (2.97:1 light, 2.44:1 dark) falls below 3:1.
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
