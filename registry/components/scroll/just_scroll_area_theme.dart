import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_scroll_area_style.dart';

/// Global theme configuration for scroll areas, extending Flutter's [ThemeExtension].
class const JustScrollAreaTheme({
  /// The global style override for all scroll areas.
  final JustScrollAreaStyle? style,
}) extends ThemeExtension<JustScrollAreaTheme> {
  /// Default configuration for the theme.
  static const JustScrollAreaTheme defaults = JustScrollAreaTheme();

  @override
  JustScrollAreaTheme copyWith({JustScrollAreaStyle? style}) {
    return JustScrollAreaTheme(style: style ?? this.style);
  }

  @override
  JustScrollAreaTheme lerp(
    ThemeExtension<JustScrollAreaTheme>? other,
    double t,
  ) {
    if (other is! JustScrollAreaTheme) return this;
    return JustScrollAreaTheme(
      style: _lerpScrollAreaStyle(style, other.style, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustScrollAreaTheme &&
          runtimeType == other.runtimeType &&
          _scrollAreaStyleEquals(style, other.style);

  @override
  int get hashCode => _scrollAreaStyleHash(style);
}

// Keep helpers local because JustScrollAreaStyle lacks lerp/equality.
JustScrollAreaStyle? _lerpScrollAreaStyle(
  JustScrollAreaStyle? a,
  JustScrollAreaStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustScrollAreaStyle(
    fadeColor: .lerp(a?.fadeColor, b?.fadeColor, t),
    fadeHeight: lerpDouble(a?.fadeHeight, b?.fadeHeight, t),
    scrollbarThumbColor: .lerp(
      a?.scrollbarThumbColor,
      b?.scrollbarThumbColor,
      t,
    ),
    scrollbarTrackColor: .lerp(
      a?.scrollbarTrackColor,
      b?.scrollbarTrackColor,
      t,
    ),
    scrollbarThickness: lerpDouble(
      a?.scrollbarThickness,
      b?.scrollbarThickness,
      t,
    ),
    scrollbarRadius: .lerp(a?.scrollbarRadius, b?.scrollbarRadius, t),
    scrollbarPadding: .lerp(a?.scrollbarPadding, b?.scrollbarPadding, t),
    scrollbarMargin: lerpDouble(a?.scrollbarMargin, b?.scrollbarMargin, t),
    thumbVisibility: t < 0.5 ? a?.thumbVisibility : b?.thumbVisibility,
    trackVisibility: t < 0.5 ? a?.trackVisibility : b?.trackVisibility,
    scrollbarTrackRadius: .lerp(
      a?.scrollbarTrackRadius,
      b?.scrollbarTrackRadius,
      t,
    ),
    scrollbarCrossAxisMargin: lerpDouble(
      a?.scrollbarCrossAxisMargin,
      b?.scrollbarCrossAxisMargin,
      t,
    ),
    focusBorderRadius: .lerp(a?.focusBorderRadius, b?.focusBorderRadius, t),
    smoothScroll: t < 0.5 ? a?.smoothScroll : b?.smoothScroll,
    lerpFactor: lerpDouble(a?.lerpFactor, b?.lerpFactor, t),
    wheelMultiplier: lerpDouble(a?.wheelMultiplier, b?.wheelMultiplier, t),
    touchMultiplier: lerpDouble(a?.touchMultiplier, b?.touchMultiplier, t),
  );
}

bool _scrollAreaStyleEquals(JustScrollAreaStyle? a, JustScrollAreaStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.fadeColor == b.fadeColor &&
      a.fadeHeight == b.fadeHeight &&
      a.scrollbarThumbColor == b.scrollbarThumbColor &&
      a.scrollbarTrackColor == b.scrollbarTrackColor &&
      a.scrollbarThickness == b.scrollbarThickness &&
      a.scrollbarRadius == b.scrollbarRadius &&
      a.scrollbarPadding == b.scrollbarPadding &&
      a.scrollbarMargin == b.scrollbarMargin &&
      a.thumbVisibility == b.thumbVisibility &&
      a.trackVisibility == b.trackVisibility &&
      a.scrollbarTrackRadius == b.scrollbarTrackRadius &&
      a.scrollbarCrossAxisMargin == b.scrollbarCrossAxisMargin &&
      a.focusBorderRadius == b.focusBorderRadius &&
      a.smoothScroll == b.smoothScroll &&
      a.lerpFactor == b.lerpFactor &&
      a.wheelMultiplier == b.wheelMultiplier &&
      a.touchMultiplier == b.touchMultiplier;
}

int _scrollAreaStyleHash(JustScrollAreaStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.fadeColor,
    style.fadeHeight,
    style.scrollbarThumbColor,
    style.scrollbarTrackColor,
    style.scrollbarThickness,
    style.scrollbarRadius,
    style.scrollbarPadding,
    style.scrollbarMargin,
    style.thumbVisibility,
    style.trackVisibility,
    style.scrollbarTrackRadius,
    style.scrollbarCrossAxisMargin,
    style.focusBorderRadius,
    style.smoothScroll,
    style.lerpFactor,
    style.wheelMultiplier,
    style.touchMultiplier,
  );
}
