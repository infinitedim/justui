import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_bottom_nav_style.dart';

/// Global theme configuration for bottom navigation bars, extending Flutter's [ThemeExtension].
class const JustBottomNavTheme({
  /// Default style override for [JustBottomNavVariant.fixed].
  final JustBottomNavStyle? fixedStyle,

  /// Default style override for [JustBottomNavVariant.shifting].
  final JustBottomNavStyle? shiftingStyle,

  /// Default style override for [JustBottomNavVariant.floating].
  final JustBottomNavStyle? floatingStyle,
}) extends ThemeExtension<JustBottomNavTheme> {
  /// Default theme configuration.
  static const JustBottomNavTheme defaults = JustBottomNavTheme();

  @override
  JustBottomNavTheme copyWith({
    JustBottomNavStyle? fixedStyle,
    JustBottomNavStyle? shiftingStyle,
    JustBottomNavStyle? floatingStyle,
  }) {
    return JustBottomNavTheme(
      fixedStyle: fixedStyle ?? this.fixedStyle,
      shiftingStyle: shiftingStyle ?? this.shiftingStyle,
      floatingStyle: floatingStyle ?? this.floatingStyle,
    );
  }

  @override
  JustBottomNavTheme lerp(ThemeExtension<JustBottomNavTheme>? other, double t) {
    if (other is! JustBottomNavTheme) return this;
    return JustBottomNavTheme(
      fixedStyle: _lerpBottomNavStyle(fixedStyle, other.fixedStyle, t),
      shiftingStyle: _lerpBottomNavStyle(shiftingStyle, other.shiftingStyle, t),
      floatingStyle: _lerpBottomNavStyle(floatingStyle, other.floatingStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustBottomNavTheme &&
          runtimeType == other.runtimeType &&
          _bottomNavStyleEquals(fixedStyle, other.fixedStyle) &&
          _bottomNavStyleEquals(shiftingStyle, other.shiftingStyle) &&
          _bottomNavStyleEquals(floatingStyle, other.floatingStyle);

  @override
  int get hashCode => Object.hash(
    _bottomNavStyleHash(fixedStyle),
    _bottomNavStyleHash(shiftingStyle),
    _bottomNavStyleHash(floatingStyle),
  );
}

// Keep helpers local because JustBottomNavStyle lacks lerp/equality.
JustBottomNavStyle? _lerpBottomNavStyle(
  JustBottomNavStyle? a,
  JustBottomNavStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustBottomNavStyle(
    height: lerpDouble(a?.height, b?.height, t),
    padding: .lerp(a?.padding, b?.padding, t),
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    activeColor: .lerp(a?.activeColor, b?.activeColor, t),
    activeIndicatorColor: .lerp(
      a?.activeIndicatorColor,
      b?.activeIndicatorColor,
      t,
    ),
    showActiveIndicator: t < 0.5
        ? a?.showActiveIndicator
        : b?.showActiveIndicator,
    inactiveColor: .lerp(a?.inactiveColor, b?.inactiveColor, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    iconSize: lerpDouble(a?.iconSize, b?.iconSize, t),
    animationDuration: _lerpDuration(
      a?.animationDuration,
      b?.animationDuration,
      t,
    ),
    animationCurve: t < 0.5 ? a?.animationCurve : b?.animationCurve,
  );
}

Duration? _lerpDuration(Duration? a, Duration? b, double t) {
  if (a == null && b == null) return null;
  if (a == null || b == null) return t < 0.5 ? a : b;
  return Duration(
    microseconds: (a.inMicroseconds + (b.inMicroseconds - a.inMicroseconds) * t)
        .round(),
  );
}

bool _bottomNavStyleEquals(JustBottomNavStyle? a, JustBottomNavStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.height == b.height &&
      a.padding == b.padding &&
      a.backgroundColor == b.backgroundColor &&
      a.borderColor == b.borderColor &&
      a.borderRadius == b.borderRadius &&
      a.activeColor == b.activeColor &&
      a.activeIndicatorColor == b.activeIndicatorColor &&
      a.showActiveIndicator == b.showActiveIndicator &&
      a.inactiveColor == b.inactiveColor &&
      a.textStyle == b.textStyle &&
      a.iconSize == b.iconSize &&
      a.animationDuration == b.animationDuration &&
      a.animationCurve == b.animationCurve;
}

int _bottomNavStyleHash(JustBottomNavStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.height,
    style.padding,
    style.backgroundColor,
    style.borderColor,
    style.borderRadius,
    style.activeColor,
    style.activeIndicatorColor,
    style.showActiveIndicator,
    style.inactiveColor,
    style.textStyle,
    style.iconSize,
    style.animationDuration,
    style.animationCurve,
  );
}
