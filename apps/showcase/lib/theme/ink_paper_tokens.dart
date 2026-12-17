import 'dart:ui' show Color;

import 'package:just_ui_tokens/just_ui_tokens.dart';

/// Role access for the bridge's scene and component style helpers.
class const InkPaperRoles(
  /// The shared Ink and Paper scheme for the current mode.
  final JustColorScheme colors,
) {
  /// Page background.
  Color get canvas => colors.canvas;

  /// Cards and containers.
  Color get surface => colors.surface;

  /// Dialogs and popovers.
  Color get raised => colors.raised;

  /// Wells, code blocks and filled fields.
  Color get sunken => colors.sunken;

  /// Hover fill.
  Color get hover => colors.hoverFill;

  /// Selected item fill.
  Color get selection => colors.selection;

  /// Main text and ink borders.
  Color get textPrimary => colors.textPrimary;

  /// Secondary text.
  Color get textSecondary => colors.textSecondary;

  /// Tertiary text.
  Color get textTertiary => colors.textTertiary;

  /// Disabled text.
  Color get textDisabled => colors.textDisabled;

  /// Hairlines between containers.
  Color get borderSubtle => colors.borderSubtle;

  /// Borders of controls (inputs, unchecked boxes).
  Color get borderControl => colors.borderControl;

  /// Ink fill of primary actions.
  Color get inverse => colors.inverse;

  /// Hovered ink fill.
  Color get inverseHover => colors.inverseHover;

  /// Pressed ink fill.
  Color get inversePressed => colors.inversePressed;

  /// Text on the ink fill.
  Color get onInverse => colors.onInverse;

  /// Oxblood: validation and destructive actions.
  Color get error => colors.error;

  /// Hovered oxblood.
  Color get errorHover => colors.errorHover;

  /// Oxblood tint behind error text.
  Color get errorTint => colors.errorTint;

  /// Bottle green: success.
  Color get success => colors.success;

  /// Bottle green tint.
  Color get successTint => colors.successTint;

  /// Cognac: warnings.
  Color get warning => colors.warning;

  /// Cognac tint.
  Color get warningTint => colors.warningTint;
}

/// All semantic roles, keyed by their generated CSS names without the prefix.
Map<String, Color> inkPaperRoleColors(JustColorScheme colors) =>
    <String, Color>{
      'border-control': colors.borderControl,
      'border-subtle': colors.borderSubtle,
      'canvas': colors.canvas,
      'error': colors.error,
      'error-hover': colors.errorHover,
      'error-tint': colors.errorTint,
      'focus-ring': colors.focusRing,
      'hover-fill': colors.hoverFill,
      'inverse': colors.inverse,
      'inverse-hover': colors.inverseHover,
      'inverse-pressed': colors.inversePressed,
      'on-inverse': colors.onInverse,
      'raised': colors.raised,
      'scrim': colors.scrim,
      'selection': colors.selection,
      'success': colors.success,
      'success-tint': colors.successTint,
      'sunken': colors.sunken,
      'surface': colors.surface,
      'text-disabled': colors.textDisabled,
      'text-primary': colors.textPrimary,
      'text-secondary': colors.textSecondary,
      'text-tertiary': colors.textTertiary,
      'warning': colors.warning,
      'warning-tint': colors.warningTint,
    };
