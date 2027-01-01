import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_tabs_style.dart';

/// Global theme configuration for tabs, extending Flutter's [ThemeExtension].
class const JustTabsTheme({
  /// Default style override for [JustTabVariant.line].
  final JustTabsStyle? lineStyle,

  /// Default style override for [JustTabVariant.enclosed].
  final JustTabsStyle? enclosedStyle,

  /// Default style override for [JustTabVariant.pill].
  final JustTabsStyle? pillStyle,

  /// Default style override for [JustTabVariant.vertical].
  final JustTabsStyle? verticalStyle,
}) extends ThemeExtension<JustTabsTheme> {
  /// Default theme configuration.
  static const JustTabsTheme defaults = JustTabsTheme();

  @override
  JustTabsTheme copyWith({
    JustTabsStyle? lineStyle,
    JustTabsStyle? enclosedStyle,
    JustTabsStyle? pillStyle,
    JustTabsStyle? verticalStyle,
  }) {
    return JustTabsTheme(
      lineStyle: lineStyle ?? this.lineStyle,
      enclosedStyle: enclosedStyle ?? this.enclosedStyle,
      pillStyle: pillStyle ?? this.pillStyle,
      verticalStyle: verticalStyle ?? this.verticalStyle,
    );
  }

  @override
  JustTabsTheme lerp(ThemeExtension<JustTabsTheme>? other, double t) {
    if (other is! JustTabsTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustTabsTheme(
      lineStyle: _lerpTabsStyle(lineStyle, other.lineStyle, t),
      enclosedStyle: _lerpTabsStyle(enclosedStyle, other.enclosedStyle, t),
      pillStyle: _lerpTabsStyle(pillStyle, other.pillStyle, t),
      verticalStyle: _lerpTabsStyle(verticalStyle, other.verticalStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustTabsTheme &&
          runtimeType == other.runtimeType &&
          _tabsStyleEquals(lineStyle, other.lineStyle) &&
          _tabsStyleEquals(enclosedStyle, other.enclosedStyle) &&
          _tabsStyleEquals(pillStyle, other.pillStyle) &&
          _tabsStyleEquals(verticalStyle, other.verticalStyle);

  @override
  int get hashCode => Object.hash(
    _hashTabsStyle(lineStyle),
    _hashTabsStyle(enclosedStyle),
    _hashTabsStyle(pillStyle),
    _hashTabsStyle(verticalStyle),
  );
}

JustTabsStyle? _lerpTabsStyle(JustTabsStyle? a, JustTabsStyle? b, double t) {
  if (identical(a, b)) return a;
  return JustTabsStyle(
    padding: .lerp(a?.padding, b?.padding, t),
    tabPadding: .lerp(a?.tabPadding, b?.tabPadding, t),
    activeTextStyle: .lerp(a?.activeTextStyle, b?.activeTextStyle, t),
    inactiveTextStyle: .lerp(a?.inactiveTextStyle, b?.inactiveTextStyle, t),
    activeColor: .lerp(a?.activeColor, b?.activeColor, t),
    inactiveColor: .lerp(a?.inactiveColor, b?.inactiveColor, t),
    indicatorColor: .lerp(a?.indicatorColor, b?.indicatorColor, t),
    indicatorRadius: .lerp(a?.indicatorRadius, b?.indicatorRadius, t),
    indicatorThickness: lerpDouble(
      a?.indicatorThickness,
      b?.indicatorThickness,
      t,
    ),
    containerBackgroundColor: .lerp(
      a?.containerBackgroundColor,
      b?.containerBackgroundColor,
      t,
    ),
    containerRadius: .lerp(a?.containerRadius, b?.containerRadius, t),
    borderBottomColor: .lerp(a?.borderBottomColor, b?.borderBottomColor, t),
    borderBottomWidth: lerpDouble(
      a?.borderBottomWidth,
      b?.borderBottomWidth,
      t,
    ),
  );
}

bool _tabsStyleEquals(JustTabsStyle? a, JustTabsStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.padding == b.padding &&
      a.tabPadding == b.tabPadding &&
      a.activeTextStyle == b.activeTextStyle &&
      a.inactiveTextStyle == b.inactiveTextStyle &&
      a.activeColor == b.activeColor &&
      a.inactiveColor == b.inactiveColor &&
      a.indicatorColor == b.indicatorColor &&
      a.indicatorRadius == b.indicatorRadius &&
      a.indicatorThickness == b.indicatorThickness &&
      a.containerBackgroundColor == b.containerBackgroundColor &&
      a.containerRadius == b.containerRadius &&
      a.borderBottomColor == b.borderBottomColor &&
      a.borderBottomWidth == b.borderBottomWidth;
}

int _hashTabsStyle(JustTabsStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.padding,
    style.tabPadding,
    style.activeTextStyle,
    style.inactiveTextStyle,
    style.activeColor,
    style.inactiveColor,
    style.indicatorColor,
    style.indicatorRadius,
    style.indicatorThickness,
    style.containerBackgroundColor,
    style.containerRadius,
    style.borderBottomColor,
    style.borderBottomWidth,
  );
}
