import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart' show BoxShadow;
import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_toast_style.dart';

/// Global theme configuration for toasts, extending Flutter's [ThemeExtension].
class const JustToastTheme({
  /// Style override for informational toasts.
  final JustToastStyle? infoStyle,

  /// Style override for success toasts.
  final JustToastStyle? successStyle,

  /// Style override for warning toasts.
  final JustToastStyle? warningStyle,

  /// Style override for error toasts.
  final JustToastStyle? errorStyle,

  /// Whether to enable haptic feedback when a toast is shown.
  final bool enableHaptic = false,
}) extends ThemeExtension<JustToastTheme> {
  /// Default configuration for the theme.
  static const JustToastTheme defaults = JustToastTheme();

  @override
  JustToastTheme copyWith({
    JustToastStyle? infoStyle,
    JustToastStyle? successStyle,
    JustToastStyle? warningStyle,
    JustToastStyle? errorStyle,
    bool? enableHaptic,
  }) {
    return JustToastTheme(
      infoStyle: infoStyle ?? this.infoStyle,
      successStyle: successStyle ?? this.successStyle,
      warningStyle: warningStyle ?? this.warningStyle,
      errorStyle: errorStyle ?? this.errorStyle,
      enableHaptic: enableHaptic ?? this.enableHaptic,
    );
  }

  @override
  JustToastTheme lerp(ThemeExtension<JustToastTheme>? other, double t) {
    if (other is! JustToastTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustToastTheme(
      infoStyle: _lerpToastStyle(infoStyle, other.infoStyle, t),
      successStyle: _lerpToastStyle(successStyle, other.successStyle, t),
      warningStyle: _lerpToastStyle(warningStyle, other.warningStyle, t),
      errorStyle: _lerpToastStyle(errorStyle, other.errorStyle, t),
      enableHaptic: t < 0.5 ? enableHaptic : other.enableHaptic,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustToastTheme &&
          runtimeType == other.runtimeType &&
          _toastStyleEquals(infoStyle, other.infoStyle) &&
          _toastStyleEquals(successStyle, other.successStyle) &&
          _toastStyleEquals(warningStyle, other.warningStyle) &&
          _toastStyleEquals(errorStyle, other.errorStyle) &&
          enableHaptic == other.enableHaptic;

  @override
  int get hashCode => Object.hash(
    _hashToastStyle(infoStyle),
    _hashToastStyle(successStyle),
    _hashToastStyle(warningStyle),
    _hashToastStyle(errorStyle),
    enableHaptic,
  );
}

JustToastStyle? _lerpToastStyle(
  JustToastStyle? a,
  JustToastStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustToastStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    foregroundColor: .lerp(a?.foregroundColor, b?.foregroundColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderWidth: lerpDouble(a?.borderWidth, b?.borderWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    maxWidth: lerpDouble(a?.maxWidth, b?.maxWidth, t),
    minWidth: lerpDouble(a?.minWidth, b?.minWidth, t),
    shadows: BoxShadow.lerpList(a?.shadows, b?.shadows, t),
  );
}

bool _toastStyleEquals(JustToastStyle? a, JustToastStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.foregroundColor == b.foregroundColor &&
      a.borderColor == b.borderColor &&
      a.borderWidth == b.borderWidth &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      a.textStyle == b.textStyle &&
      a.maxWidth == b.maxWidth &&
      a.minWidth == b.minWidth &&
      listEquals(a.shadows, b.shadows);
}

int _hashToastStyle(JustToastStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.foregroundColor,
    style.borderColor,
    style.borderWidth,
    style.borderRadius,
    style.padding,
    style.textStyle,
    style.maxWidth,
    style.minWidth,
    style.shadows == null ? null : Object.hashAll(style.shadows!),
  );
}
