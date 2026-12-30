import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_slider_style.dart';

/// Global theme configuration for sliders, extending Flutter's [ThemeExtension].
class const JustSliderTheme({
  /// Base style override for sliders.
  final JustSliderStyle? style,

  /// Whether to enable haptic feedback on slider interactions.
  final bool enableHaptic = true,
}) extends ThemeExtension<JustSliderTheme> {
  /// Default configuration for the theme.
  static const JustSliderTheme defaults = JustSliderTheme();

  @override
  JustSliderTheme copyWith({JustSliderStyle? style, bool? enableHaptic}) {
    return JustSliderTheme(
      style: style ?? this.style,
      enableHaptic: enableHaptic ?? this.enableHaptic,
    );
  }

  @override
  JustSliderTheme lerp(ThemeExtension<JustSliderTheme>? other, double t) {
    if (other is! JustSliderTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustSliderTheme(
      style: _lerpSliderStyle(style, other.style, t),
      enableHaptic: t < 0.5 ? enableHaptic : other.enableHaptic,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSliderTheme &&
          runtimeType == other.runtimeType &&
          _sliderStyleEquals(style, other.style) &&
          enableHaptic == other.enableHaptic;

  @override
  int get hashCode => Object.hash(_hashSliderStyle(style), enableHaptic);
}

JustSliderStyle? _lerpSliderStyle(
  JustSliderStyle? a,
  JustSliderStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustSliderStyle(
    activeTrackColor: .lerp(a?.activeTrackColor, b?.activeTrackColor, t),
    inactiveTrackColor: .lerp(a?.inactiveTrackColor, b?.inactiveTrackColor, t),
    thumbColor: .lerp(a?.thumbColor, b?.thumbColor, t),
    thumbBorderColor: .lerp(a?.thumbBorderColor, b?.thumbBorderColor, t),
    tickMarkColor: .lerp(a?.tickMarkColor, b?.tickMarkColor, t),
    trackHeight: lerpDouble(a?.trackHeight, b?.trackHeight, t),
    thumbSize: lerpDouble(a?.thumbSize, b?.thumbSize, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
  );
}

bool _sliderStyleEquals(JustSliderStyle? a, JustSliderStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.activeTrackColor == b.activeTrackColor &&
      a.inactiveTrackColor == b.inactiveTrackColor &&
      a.thumbColor == b.thumbColor &&
      a.thumbBorderColor == b.thumbBorderColor &&
      a.tickMarkColor == b.tickMarkColor &&
      a.trackHeight == b.trackHeight &&
      a.thumbSize == b.thumbSize &&
      a.borderRadius == b.borderRadius;
}

int _hashSliderStyle(JustSliderStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.activeTrackColor,
    style.inactiveTrackColor,
    style.thumbColor,
    style.thumbBorderColor,
    style.tickMarkColor,
    style.trackHeight,
    style.thumbSize,
    style.borderRadius,
  );
}
