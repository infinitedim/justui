import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_accordion_style.dart';

/// Global theme configuration for accordions, extending Flutter's [ThemeExtension].
class const JustAccordionTheme({
  /// Base style override for accordion components.
  final JustAccordionStyle? style,
}) extends ThemeExtension<JustAccordionTheme> {
  /// Default configuration for the theme.
  static const JustAccordionTheme defaults = JustAccordionTheme();

  @override
  JustAccordionTheme copyWith({JustAccordionStyle? style}) {
    return JustAccordionTheme(style: style ?? this.style);
  }

  @override
  JustAccordionTheme lerp(ThemeExtension<JustAccordionTheme>? other, double t) {
    if (other is! JustAccordionTheme) return this;
    return JustAccordionTheme(
      style: _lerpAccordionStyle(style, other.style, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustAccordionTheme &&
          runtimeType == other.runtimeType &&
          _accordionStyleEquals(style, other.style);

  @override
  int get hashCode => _accordionStyleHash(style);
}

// Keep helpers local because JustAccordionStyle lacks lerp/equality.
JustAccordionStyle? _lerpAccordionStyle(
  JustAccordionStyle? a,
  JustAccordionStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustAccordionStyle(
    headerBackgroundColor: .lerp(
      a?.headerBackgroundColor,
      b?.headerBackgroundColor,
      t,
    ),
    contentBackgroundColor: .lerp(
      a?.contentBackgroundColor,
      b?.contentBackgroundColor,
      t,
    ),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    titleColor: .lerp(a?.titleColor, b?.titleColor, t),
    subtitleColor: .lerp(a?.subtitleColor, b?.subtitleColor, t),
    iconColor: .lerp(a?.iconColor, b?.iconColor, t),
    headerPadding: .lerp(a?.headerPadding, b?.headerPadding, t),
    contentPadding: .lerp(a?.contentPadding, b?.contentPadding, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    gap: lerpDouble(a?.gap, b?.gap, t),
  );
}

bool _accordionStyleEquals(JustAccordionStyle? a, JustAccordionStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.headerBackgroundColor == b.headerBackgroundColor &&
      a.contentBackgroundColor == b.contentBackgroundColor &&
      a.borderColor == b.borderColor &&
      a.titleColor == b.titleColor &&
      a.subtitleColor == b.subtitleColor &&
      a.iconColor == b.iconColor &&
      a.headerPadding == b.headerPadding &&
      a.contentPadding == b.contentPadding &&
      a.borderRadius == b.borderRadius &&
      a.gap == b.gap;
}

int _accordionStyleHash(JustAccordionStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.headerBackgroundColor,
    style.contentBackgroundColor,
    style.borderColor,
    style.titleColor,
    style.subtitleColor,
    style.iconColor,
    style.headerPadding,
    style.contentPadding,
    style.borderRadius,
    style.gap,
  );
}
