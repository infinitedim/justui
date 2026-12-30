import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_input_style.dart';

/// Global theme configurations for inputs, extending Flutter's [ThemeExtension].
class const JustInputTheme({
  /// Default input styling override.
  final JustInputStyle? inputStyle,
}) extends ThemeExtension<JustInputTheme> {
  /// Default configuration for the theme.
  static const JustInputTheme defaults = JustInputTheme();

  @override
  JustInputTheme copyWith({JustInputStyle? inputStyle}) {
    return JustInputTheme(inputStyle: inputStyle ?? this.inputStyle);
  }

  @override
  JustInputTheme lerp(ThemeExtension<JustInputTheme>? other, double t) {
    if (other is! JustInputTheme) return this;
    return JustInputTheme(
      inputStyle: _lerpInputStyle(inputStyle, other.inputStyle, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustInputTheme &&
          runtimeType == other.runtimeType &&
          _inputStyleEquals(inputStyle, other.inputStyle);

  @override
  int get hashCode => _inputStyleHash(inputStyle);
}

// Keep helpers local because JustInputStyle lacks lerp/equality.
JustInputStyle? _lerpInputStyle(
  JustInputStyle? a,
  JustInputStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustInputStyle(
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    focusedBorderColor: .lerp(a?.focusedBorderColor, b?.focusedBorderColor, t),
    errorBorderColor: .lerp(a?.errorBorderColor, b?.errorBorderColor, t),
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    contentPadding: .lerp(a?.contentPadding, b?.contentPadding, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    labelStyle: .lerp(a?.labelStyle, b?.labelStyle, t),
    helperStyle: .lerp(a?.helperStyle, b?.helperStyle, t),
  );
}

bool _inputStyleEquals(JustInputStyle? a, JustInputStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.borderColor == b.borderColor &&
      a.focusedBorderColor == b.focusedBorderColor &&
      a.errorBorderColor == b.errorBorderColor &&
      a.backgroundColor == b.backgroundColor &&
      a.borderRadius == b.borderRadius &&
      a.contentPadding == b.contentPadding &&
      a.textStyle == b.textStyle &&
      a.labelStyle == b.labelStyle &&
      a.helperStyle == b.helperStyle;
}

int _inputStyleHash(JustInputStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.borderColor,
    style.focusedBorderColor,
    style.errorBorderColor,
    style.backgroundColor,
    style.borderRadius,
    style.contentPadding,
    style.textStyle,
    style.labelStyle,
    style.helperStyle,
  );
}
