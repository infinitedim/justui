import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/painting.dart' show BoxShadow;
import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_dialog_style.dart';

/// Global theme configuration for dialogs, extending Flutter's [ThemeExtension].
class const JustDialogTheme({
  /// Style override for centered dialogs.
  final JustDialogStyle? centerStyle,

  /// Style override for bottom sheet-like dialogs.
  final JustDialogStyle? bottomStyle,

  /// Style override for top banner-like dialogs.
  final JustDialogStyle? topStyle,
}) extends ThemeExtension<JustDialogTheme> {
  /// Default configuration for the theme.
  static const JustDialogTheme defaults = JustDialogTheme();

  @override
  JustDialogTheme copyWith({
    JustDialogStyle? centerStyle,
    JustDialogStyle? bottomStyle,
    JustDialogStyle? topStyle,
  }) {
    return JustDialogTheme(
      centerStyle: centerStyle ?? this.centerStyle,
      bottomStyle: bottomStyle ?? this.bottomStyle,
      topStyle: topStyle ?? this.topStyle,
    );
  }

  @override
  JustDialogTheme lerp(ThemeExtension<JustDialogTheme>? other, double t) {
    if (other is! JustDialogTheme) return this;
    return JustDialogTheme(
      centerStyle: _lerpDialogStyle(centerStyle, other.centerStyle, t),
      bottomStyle: _lerpDialogStyle(bottomStyle, other.bottomStyle, t),
      topStyle: _lerpDialogStyle(topStyle, other.topStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustDialogTheme &&
          runtimeType == other.runtimeType &&
          _dialogStyleEquals(centerStyle, other.centerStyle) &&
          _dialogStyleEquals(bottomStyle, other.bottomStyle) &&
          _dialogStyleEquals(topStyle, other.topStyle);

  @override
  int get hashCode => Object.hash(
    _dialogStyleHash(centerStyle),
    _dialogStyleHash(bottomStyle),
    _dialogStyleHash(topStyle),
  );
}

// Keep helpers local because JustDialogStyle lacks lerp/equality.
JustDialogStyle? _lerpDialogStyle(
  JustDialogStyle? a,
  JustDialogStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustDialogStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    barrierColor: .lerp(a?.barrierColor, b?.barrierColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderWidth: lerpDouble(a?.borderWidth, b?.borderWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    maxWidth: lerpDouble(a?.maxWidth, b?.maxWidth, t),
    maxHeight: lerpDouble(a?.maxHeight, b?.maxHeight, t),
    shadows: BoxShadow.lerpList(a?.shadows, b?.shadows, t),
  );
}

bool _dialogStyleEquals(JustDialogStyle? a, JustDialogStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.barrierColor == b.barrierColor &&
      a.borderColor == b.borderColor &&
      a.borderWidth == b.borderWidth &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      a.maxWidth == b.maxWidth &&
      a.maxHeight == b.maxHeight &&
      listEquals(a.shadows, b.shadows);
}

int _dialogStyleHash(JustDialogStyle? style) {
  if (style == null) return null.hashCode;
  final List<BoxShadow>? shadows = style.shadows;
  return Object.hash(
    style.backgroundColor,
    style.barrierColor,
    style.borderColor,
    style.borderWidth,
    style.borderRadius,
    style.padding,
    style.maxWidth,
    style.maxHeight,
    shadows == null ? null : Object.hashAll(shadows),
  );
}
