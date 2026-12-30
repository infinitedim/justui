import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_radio_style.dart';

/// Global theme configuration for radio buttons, extending Flutter's [ThemeExtension].
class const JustRadioTheme({
  /// Base style override for radio buttons.
  final JustRadioStyle? style,

  /// Whether to enable haptic feedback on radio selection changes.
  final bool enableHaptic = false,
}) extends ThemeExtension<JustRadioTheme> {
  /// Default configuration for the theme.
  static const JustRadioTheme defaults = JustRadioTheme();

  @override
  JustRadioTheme copyWith({JustRadioStyle? style, bool? enableHaptic}) {
    return JustRadioTheme(
      style: style ?? this.style,
      enableHaptic: enableHaptic ?? this.enableHaptic,
    );
  }

  @override
  JustRadioTheme lerp(ThemeExtension<JustRadioTheme>? other, double t) {
    if (other is! JustRadioTheme) return this;
    return JustRadioTheme(
      style: _lerpRadioStyle(style, other.style, t),
      enableHaptic: t < 0.5 ? enableHaptic : other.enableHaptic,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustRadioTheme &&
          runtimeType == other.runtimeType &&
          _radioStyleEquals(style, other.style) &&
          enableHaptic == other.enableHaptic;

  @override
  int get hashCode => Object.hash(_radioStyleHash(style), enableHaptic);
}

// Keep helpers local because JustRadioStyle lacks lerp/equality.
JustRadioStyle? _lerpRadioStyle(
  JustRadioStyle? a,
  JustRadioStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustRadioStyle(
    activeColor: .lerp(a?.activeColor, b?.activeColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    dotColor: .lerp(a?.dotColor, b?.dotColor, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
  );
}

bool _radioStyleEquals(JustRadioStyle? a, JustRadioStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.activeColor == b.activeColor &&
      a.borderColor == b.borderColor &&
      a.dotColor == b.dotColor &&
      a.textStyle == b.textStyle;
}

int _radioStyleHash(JustRadioStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.activeColor,
    style.borderColor,
    style.dotColor,
    style.textStyle,
  );
}
