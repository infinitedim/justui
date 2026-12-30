import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_select_style.dart';

/// Global theme configuration for select dropdowns, extending Flutter's [ThemeExtension].
class const JustSelectTheme({
  /// Base style override for select components.
  final JustSelectStyle? style,
}) extends ThemeExtension<JustSelectTheme> {
  /// Default configuration for the theme.
  static const JustSelectTheme defaults = JustSelectTheme();

  @override
  JustSelectTheme copyWith({JustSelectStyle? style}) {
    return JustSelectTheme(style: style ?? this.style);
  }

  @override
  JustSelectTheme lerp(ThemeExtension<JustSelectTheme>? other, double t) {
    if (other is! JustSelectTheme) return this;
    return JustSelectTheme(style: _lerpSelectStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSelectTheme &&
          runtimeType == other.runtimeType &&
          _selectStyleEquals(style, other.style);

  @override
  int get hashCode => _selectStyleHash(style);
}

// Keep helpers local because JustSelectStyle lacks lerp/equality.
JustSelectStyle? _lerpSelectStyle(
  JustSelectStyle? a,
  JustSelectStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustSelectStyle(
    triggerBackgroundColor: .lerp(
      a?.triggerBackgroundColor,
      b?.triggerBackgroundColor,
      t,
    ),
    triggerBorderColor: .lerp(a?.triggerBorderColor, b?.triggerBorderColor, t),
    dropdownBackgroundColor: .lerp(
      a?.dropdownBackgroundColor,
      b?.dropdownBackgroundColor,
      t,
    ),
    optionHoverColor: .lerp(a?.optionHoverColor, b?.optionHoverColor, t),
    selectedOptionColor: .lerp(
      a?.selectedOptionColor,
      b?.selectedOptionColor,
      t,
    ),
    textColor: .lerp(a?.textColor, b?.textColor, t),
    placeholderColor: .lerp(a?.placeholderColor, b?.placeholderColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    dropdownElevation: lerpDouble(
      a?.dropdownElevation,
      b?.dropdownElevation,
      t,
    ),
  );
}

bool _selectStyleEquals(JustSelectStyle? a, JustSelectStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.triggerBackgroundColor == b.triggerBackgroundColor &&
      a.triggerBorderColor == b.triggerBorderColor &&
      a.dropdownBackgroundColor == b.dropdownBackgroundColor &&
      a.optionHoverColor == b.optionHoverColor &&
      a.selectedOptionColor == b.selectedOptionColor &&
      a.textColor == b.textColor &&
      a.placeholderColor == b.placeholderColor &&
      a.borderRadius == b.borderRadius &&
      a.dropdownElevation == b.dropdownElevation;
}

int _selectStyleHash(JustSelectStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.triggerBackgroundColor,
    style.triggerBorderColor,
    style.dropdownBackgroundColor,
    style.optionHoverColor,
    style.selectedOptionColor,
    style.textColor,
    style.placeholderColor,
    style.borderRadius,
    style.dropdownElevation,
  );
}
