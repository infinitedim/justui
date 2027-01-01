import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart' show BoxShadow;
import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_tooltip_style.dart';

/// Global theme configuration for tooltips, extending Flutter's [ThemeExtension].
class const JustTooltipTheme({
  /// Style override for the tooltip.
  final JustTooltipStyle? style,
}) extends ThemeExtension<JustTooltipTheme> {
  /// Default configuration for the theme.
  static const JustTooltipTheme defaults = JustTooltipTheme();

  @override
  JustTooltipTheme copyWith({JustTooltipStyle? style}) {
    return JustTooltipTheme(style: style ?? this.style);
  }

  @override
  JustTooltipTheme lerp(ThemeExtension<JustTooltipTheme>? other, double t) {
    if (other is! JustTooltipTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustTooltipTheme(style: _lerpTooltipStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustTooltipTheme &&
          runtimeType == other.runtimeType &&
          _tooltipStyleEquals(style, other.style);

  @override
  int get hashCode => _hashTooltipStyle(style);
}

JustTooltipStyle? _lerpTooltipStyle(
  JustTooltipStyle? a,
  JustTooltipStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustTooltipStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    foregroundColor: .lerp(a?.foregroundColor, b?.foregroundColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderWidth: lerpDouble(a?.borderWidth, b?.borderWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    shadows: BoxShadow.lerpList(a?.shadows, b?.shadows, t),
    maxWidth: lerpDouble(a?.maxWidth, b?.maxWidth, t),
  );
}

bool _tooltipStyleEquals(JustTooltipStyle? a, JustTooltipStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.foregroundColor == b.foregroundColor &&
      a.borderColor == b.borderColor &&
      a.borderWidth == b.borderWidth &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      a.textStyle == b.textStyle &&
      listEquals(a.shadows, b.shadows) &&
      a.maxWidth == b.maxWidth;
}

int _hashTooltipStyle(JustTooltipStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.foregroundColor,
    style.borderColor,
    style.borderWidth,
    style.borderRadius,
    style.padding,
    style.textStyle,
    style.shadows == null ? null : Object.hashAll(style.shadows!),
    style.maxWidth,
  );
}
