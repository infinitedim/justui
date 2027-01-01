import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart' show BoxShadow;
import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_sheet_style.dart';

/// Global theme configuration for sheets, extending Flutter's [ThemeExtension].
class const JustSheetTheme({
  /// Style override for sheets sliding from the bottom.
  final JustSheetStyle? bottomStyle,

  /// Style override for sheets sliding from the top.
  final JustSheetStyle? topStyle,

  /// Style override for sheets sliding from the left.
  final JustSheetStyle? leftStyle,

  /// Style override for sheets sliding from the right.
  final JustSheetStyle? rightStyle,
}) extends ThemeExtension<JustSheetTheme> {
  /// Default configuration for the theme.
  static const JustSheetTheme defaults = JustSheetTheme();

  @override
  JustSheetTheme copyWith({
    JustSheetStyle? bottomStyle,
    JustSheetStyle? topStyle,
    JustSheetStyle? leftStyle,
    JustSheetStyle? rightStyle,
  }) {
    return JustSheetTheme(
      bottomStyle: bottomStyle ?? this.bottomStyle,
      topStyle: topStyle ?? this.topStyle,
      leftStyle: leftStyle ?? this.leftStyle,
      rightStyle: rightStyle ?? this.rightStyle,
    );
  }

  @override
  JustSheetTheme lerp(ThemeExtension<JustSheetTheme>? other, double t) {
    if (other is! JustSheetTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustSheetTheme(
      bottomStyle: _lerpSheetStyle(bottomStyle, other.bottomStyle, t),
      topStyle: _lerpSheetStyle(topStyle, other.topStyle, t),
      leftStyle: _lerpSheetStyle(leftStyle, other.leftStyle, t),
      rightStyle: _lerpSheetStyle(rightStyle, other.rightStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSheetTheme &&
          runtimeType == other.runtimeType &&
          _sheetStyleEquals(bottomStyle, other.bottomStyle) &&
          _sheetStyleEquals(topStyle, other.topStyle) &&
          _sheetStyleEquals(leftStyle, other.leftStyle) &&
          _sheetStyleEquals(rightStyle, other.rightStyle);

  @override
  int get hashCode => Object.hash(
    _hashSheetStyle(bottomStyle),
    _hashSheetStyle(topStyle),
    _hashSheetStyle(leftStyle),
    _hashSheetStyle(rightStyle),
  );
}

JustSheetStyle? _lerpSheetStyle(
  JustSheetStyle? a,
  JustSheetStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustSheetStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    barrierColor: .lerp(a?.barrierColor, b?.barrierColor, t),
    handleColor: .lerp(a?.handleColor, b?.handleColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderWidth: lerpDouble(a?.borderWidth, b?.borderWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    shadows: BoxShadow.lerpList(a?.shadows, b?.shadows, t),
  );
}

bool _sheetStyleEquals(JustSheetStyle? a, JustSheetStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.barrierColor == b.barrierColor &&
      a.handleColor == b.handleColor &&
      a.borderColor == b.borderColor &&
      a.borderWidth == b.borderWidth &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      listEquals(a.shadows, b.shadows);
}

int _hashSheetStyle(JustSheetStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.barrierColor,
    style.handleColor,
    style.borderColor,
    style.borderWidth,
    style.borderRadius,
    style.padding,
    style.shadows == null ? null : Object.hashAll(style.shadows!),
  );
}
