import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_progress_style.dart';

/// Global theme configuration for progress indicators, extending Flutter's [ThemeExtension].
class const JustProgressTheme({
  /// Base style override for progress components.
  final JustProgressStyle? style,
}) extends ThemeExtension<JustProgressTheme> {
  /// Default configuration for the theme.
  static const JustProgressTheme defaults = JustProgressTheme();

  @override
  JustProgressTheme copyWith({JustProgressStyle? style}) {
    return JustProgressTheme(style: style ?? this.style);
  }

  @override
  JustProgressTheme lerp(ThemeExtension<JustProgressTheme>? other, double t) {
    if (other is! JustProgressTheme) return this;
    return JustProgressTheme(style: _lerpProgressStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustProgressTheme &&
          runtimeType == other.runtimeType &&
          _progressStyleEquals(style, other.style);

  @override
  int get hashCode => _progressStyleHash(style);
}

// Keep helpers local because JustProgressStyle lacks lerp/equality.
JustProgressStyle? _lerpProgressStyle(
  JustProgressStyle? a,
  JustProgressStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustProgressStyle(
    trackColor: .lerp(a?.trackColor, b?.trackColor, t),
    fillColor: .lerp(a?.fillColor, b?.fillColor, t),
    labelColor: .lerp(a?.labelColor, b?.labelColor, t),
    strokeWidth: lerpDouble(a?.strokeWidth, b?.strokeWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
  );
}

bool _progressStyleEquals(JustProgressStyle? a, JustProgressStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.trackColor == b.trackColor &&
      a.fillColor == b.fillColor &&
      a.labelColor == b.labelColor &&
      a.strokeWidth == b.strokeWidth &&
      a.borderRadius == b.borderRadius;
}

int _progressStyleHash(JustProgressStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.trackColor,
    style.fillColor,
    style.labelColor,
    style.strokeWidth,
    style.borderRadius,
  );
}
