import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_sidebar_style.dart';

/// Global theme configuration for sidebars, extending Flutter's [ThemeExtension].
class const JustSidebarTheme({
  /// Default style override for [JustSidebarVariant.default_].
  final JustSidebarStyle? defaultStyle,

  /// Default style override for [JustSidebarVariant.floating].
  final JustSidebarStyle? floatingStyle,

  /// Default style override for [JustSidebarVariant.inset].
  final JustSidebarStyle? insetStyle,
}) extends ThemeExtension<JustSidebarTheme> {
  /// Default theme configuration.
  static const JustSidebarTheme defaults = JustSidebarTheme();

  @override
  JustSidebarTheme copyWith({
    JustSidebarStyle? defaultStyle,
    JustSidebarStyle? floatingStyle,
    JustSidebarStyle? insetStyle,
  }) {
    return JustSidebarTheme(
      defaultStyle: defaultStyle ?? this.defaultStyle,
      floatingStyle: floatingStyle ?? this.floatingStyle,
      insetStyle: insetStyle ?? this.insetStyle,
    );
  }

  @override
  JustSidebarTheme lerp(ThemeExtension<JustSidebarTheme>? other, double t) {
    if (other is! JustSidebarTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustSidebarTheme(
      defaultStyle: _lerpSidebarStyle(defaultStyle, other.defaultStyle, t),
      floatingStyle: _lerpSidebarStyle(floatingStyle, other.floatingStyle, t),
      insetStyle: _lerpSidebarStyle(insetStyle, other.insetStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSidebarTheme &&
          runtimeType == other.runtimeType &&
          _sidebarStyleEquals(defaultStyle, other.defaultStyle) &&
          _sidebarStyleEquals(floatingStyle, other.floatingStyle) &&
          _sidebarStyleEquals(insetStyle, other.insetStyle);

  @override
  int get hashCode => Object.hash(
    _hashSidebarStyle(defaultStyle),
    _hashSidebarStyle(floatingStyle),
    _hashSidebarStyle(insetStyle),
  );
}

JustSidebarStyle? _lerpSidebarStyle(
  JustSidebarStyle? a,
  JustSidebarStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustSidebarStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    activeColor: .lerp(a?.activeColor, b?.activeColor, t),
    selectedBackgroundColor: .lerp(
      a?.selectedBackgroundColor,
      b?.selectedBackgroundColor,
      t,
    ),
    selectedForegroundColor: .lerp(
      a?.selectedForegroundColor,
      b?.selectedForegroundColor,
      t,
    ),
    inactiveColor: .lerp(a?.inactiveColor, b?.inactiveColor, t),
    itemBorderRadius: .lerp(a?.itemBorderRadius, b?.itemBorderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    itemPadding: .lerp(a?.itemPadding, b?.itemPadding, t),
    itemSpacing: lerpDouble(a?.itemSpacing, b?.itemSpacing, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    activeTextStyle: .lerp(a?.activeTextStyle, b?.activeTextStyle, t),
  );
}

bool _sidebarStyleEquals(JustSidebarStyle? a, JustSidebarStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.borderColor == b.borderColor &&
      a.borderRadius == b.borderRadius &&
      a.activeColor == b.activeColor &&
      a.selectedBackgroundColor == b.selectedBackgroundColor &&
      a.selectedForegroundColor == b.selectedForegroundColor &&
      a.inactiveColor == b.inactiveColor &&
      a.itemBorderRadius == b.itemBorderRadius &&
      a.padding == b.padding &&
      a.itemPadding == b.itemPadding &&
      a.itemSpacing == b.itemSpacing &&
      a.textStyle == b.textStyle &&
      a.activeTextStyle == b.activeTextStyle;
}

int _hashSidebarStyle(JustSidebarStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.borderColor,
    style.borderRadius,
    style.activeColor,
    style.selectedBackgroundColor,
    style.selectedForegroundColor,
    style.inactiveColor,
    style.itemBorderRadius,
    style.padding,
    style.itemPadding,
    style.itemSpacing,
    style.textStyle,
    style.activeTextStyle,
  );
}
