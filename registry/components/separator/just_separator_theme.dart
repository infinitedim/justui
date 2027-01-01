import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_separator_style.dart';

/// Global theme configuration for separators, extending Flutter's [ThemeExtension].
class const JustSeparatorTheme({
  /// The global style override for all separators.
  final JustSeparatorStyle? style,
}) extends ThemeExtension<JustSeparatorTheme> {
  /// Default configuration for the theme.
  static const JustSeparatorTheme defaults = JustSeparatorTheme();

  @override
  JustSeparatorTheme copyWith({JustSeparatorStyle? style}) {
    return JustSeparatorTheme(style: style ?? this.style);
  }

  @override
  JustSeparatorTheme lerp(ThemeExtension<JustSeparatorTheme>? other, double t) {
    if (other is! JustSeparatorTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustSeparatorTheme(
      style: _lerpSeparatorStyle(style, other.style, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSeparatorTheme &&
          runtimeType == other.runtimeType &&
          _separatorStyleEquals(style, other.style);

  @override
  int get hashCode => _hashSeparatorStyle(style);
}

JustSeparatorStyle? _lerpSeparatorStyle(
  JustSeparatorStyle? a,
  JustSeparatorStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustSeparatorStyle(
    color: .lerp(a?.color, b?.color, t),
    thickness: lerpDouble(a?.thickness, b?.thickness, t),
    indent: lerpDouble(a?.indent, b?.indent, t),
    endIndent: lerpDouble(a?.endIndent, b?.endIndent, t),
    labelStyle: .lerp(a?.labelStyle, b?.labelStyle, t),
    labelPadding: .lerp(a?.labelPadding, b?.labelPadding, t),
  );
}

bool _separatorStyleEquals(JustSeparatorStyle? a, JustSeparatorStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.color == b.color &&
      a.thickness == b.thickness &&
      a.indent == b.indent &&
      a.endIndent == b.endIndent &&
      a.labelStyle == b.labelStyle &&
      a.labelPadding == b.labelPadding;
}

int _hashSeparatorStyle(JustSeparatorStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.color,
    style.thickness,
    style.indent,
    style.endIndent,
    style.labelStyle,
    style.labelPadding,
  );
}
