import 'dart:ui' show lerpDouble;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/painting.dart' show BoxShadow;
import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_card_style.dart';

/// Global theme configuration for cards, extending Flutter's [ThemeExtension].
class const JustCardTheme({
  /// The global base style override for all card variants.
  final JustCardStyle? style,
}) extends ThemeExtension<JustCardTheme> {
  /// Default configuration for the theme.
  static const JustCardTheme defaults = JustCardTheme();

  @override
  JustCardTheme copyWith({JustCardStyle? style}) {
    return JustCardTheme(style: style ?? this.style);
  }

  @override
  JustCardTheme lerp(ThemeExtension<JustCardTheme>? other, double t) {
    if (other is! JustCardTheme) return this;
    return JustCardTheme(style: _lerpCardStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustCardTheme &&
          runtimeType == other.runtimeType &&
          _cardStyleEquals(style, other.style);

  @override
  int get hashCode => _cardStyleHash(style);
}

// Keep helpers local because JustCardStyle lacks lerp/equality.
JustCardStyle? _lerpCardStyle(JustCardStyle? a, JustCardStyle? b, double t) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustCardStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderWidth: lerpDouble(a?.borderWidth, b?.borderWidth, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    shadows: BoxShadow.lerpList(a?.shadows, b?.shadows, t),
    padding: .lerp(a?.padding, b?.padding, t),
    margin: .lerp(a?.margin, b?.margin, t),
    headerPadding: .lerp(a?.headerPadding, b?.headerPadding, t),
    footerPadding: .lerp(a?.footerPadding, b?.footerPadding, t),
    headerDividerColor: .lerp(a?.headerDividerColor, b?.headerDividerColor, t),
    footerDividerColor: .lerp(a?.footerDividerColor, b?.footerDividerColor, t),
    scaleOnPress: lerpDouble(a?.scaleOnPress, b?.scaleOnPress, t),
  );
}

bool _cardStyleEquals(JustCardStyle? a, JustCardStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.borderColor == b.borderColor &&
      a.borderWidth == b.borderWidth &&
      a.borderRadius == b.borderRadius &&
      listEquals(a.shadows, b.shadows) &&
      a.padding == b.padding &&
      a.margin == b.margin &&
      a.headerPadding == b.headerPadding &&
      a.footerPadding == b.footerPadding &&
      a.headerDividerColor == b.headerDividerColor &&
      a.footerDividerColor == b.footerDividerColor &&
      a.scaleOnPress == b.scaleOnPress;
}

int _cardStyleHash(JustCardStyle? style) {
  if (style == null) return null.hashCode;
  final List<BoxShadow>? shadows = style.shadows;
  return Object.hash(
    style.backgroundColor,
    style.borderColor,
    style.borderWidth,
    style.borderRadius,
    shadows == null ? null : Object.hashAll(shadows),
    style.padding,
    style.margin,
    style.headerPadding,
    style.footerPadding,
    style.headerDividerColor,
    style.footerDividerColor,
    style.scaleOnPress,
  );
}
