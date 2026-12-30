import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_time_picker_style.dart';
import 'just_time_picker_variants.dart';

/// Global theme configuration for time pickers, extending Flutter's [ThemeExtension].
class const JustTimePickerTheme({
  /// Style overrides applied to inline/dial/spinner variants.
  final JustTimePickerStyle? inlineStyle,

  /// Style overrides applied to modal variant.
  final JustTimePickerStyle? modalStyle,

  /// Style overrides applied to dropdown variant.
  final JustTimePickerStyle? dropdownStyle,

  /// Default interaction mode. If null, defaults to .dial.
  final JustTimePickerMode? defaultMode,

  /// Whether haptic feedback is enabled globally.
  final bool enableHaptic = false,
}) extends ThemeExtension<JustTimePickerTheme> {
  /// Default configuration for the theme.
  static const JustTimePickerTheme defaults = JustTimePickerTheme();

  @override
  JustTimePickerTheme copyWith({
    JustTimePickerStyle? inlineStyle,
    JustTimePickerStyle? modalStyle,
    JustTimePickerStyle? dropdownStyle,
    JustTimePickerMode? defaultMode,
    bool? enableHaptic,
  }) {
    return JustTimePickerTheme(
      inlineStyle: inlineStyle ?? this.inlineStyle,
      modalStyle: modalStyle ?? this.modalStyle,
      dropdownStyle: dropdownStyle ?? this.dropdownStyle,
      defaultMode: defaultMode ?? this.defaultMode,
      enableHaptic: enableHaptic ?? this.enableHaptic,
    );
  }

  @override
  JustTimePickerTheme lerp(
    ThemeExtension<JustTimePickerTheme>? other,
    double t,
  ) {
    if (other is! JustTimePickerTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustTimePickerTheme(
      inlineStyle: _lerpTimePickerStyle(inlineStyle, other.inlineStyle, t),
      modalStyle: _lerpTimePickerStyle(modalStyle, other.modalStyle, t),
      dropdownStyle: _lerpTimePickerStyle(
        dropdownStyle,
        other.dropdownStyle,
        t,
      ),
      defaultMode: t < 0.5 ? defaultMode : other.defaultMode,
      enableHaptic: t < 0.5 ? enableHaptic : other.enableHaptic,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustTimePickerTheme &&
          runtimeType == other.runtimeType &&
          _timePickerStyleEquals(inlineStyle, other.inlineStyle) &&
          _timePickerStyleEquals(modalStyle, other.modalStyle) &&
          _timePickerStyleEquals(dropdownStyle, other.dropdownStyle) &&
          defaultMode == other.defaultMode &&
          enableHaptic == other.enableHaptic;

  @override
  int get hashCode => Object.hash(
    _hashTimePickerStyle(inlineStyle),
    _hashTimePickerStyle(modalStyle),
    _hashTimePickerStyle(dropdownStyle),
    defaultMode,
    enableHaptic,
  );
}

JustTimePickerStyle? _lerpTimePickerStyle(
  JustTimePickerStyle? a,
  JustTimePickerStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustTimePickerStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    dialFaceColor: .lerp(a?.dialFaceColor, b?.dialFaceColor, t),
    handColor: .lerp(a?.handColor, b?.handColor, t),
    dialTextColor: .lerp(a?.dialTextColor, b?.dialTextColor, t),
    selectedTextColor: .lerp(a?.selectedTextColor, b?.selectedTextColor, t),
    periodActiveColor: .lerp(a?.periodActiveColor, b?.periodActiveColor, t),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    dialSize: lerpDouble(a?.dialSize, b?.dialSize, t),
    spinnerRowHeight: lerpDouble(a?.spinnerRowHeight, b?.spinnerRowHeight, t),
    overAndUnderCenterOpacity: lerpDouble(
      a?.overAndUnderCenterOpacity,
      b?.overAndUnderCenterOpacity,
      t,
    ),
    elevation: lerpDouble(a?.elevation, b?.elevation, t),
  );
}

bool _timePickerStyleEquals(JustTimePickerStyle? a, JustTimePickerStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.dialFaceColor == b.dialFaceColor &&
      a.handColor == b.handColor &&
      a.dialTextColor == b.dialTextColor &&
      a.selectedTextColor == b.selectedTextColor &&
      a.periodActiveColor == b.periodActiveColor &&
      a.borderColor == b.borderColor &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      a.dialSize == b.dialSize &&
      a.spinnerRowHeight == b.spinnerRowHeight &&
      a.overAndUnderCenterOpacity == b.overAndUnderCenterOpacity &&
      a.elevation == b.elevation;
}

int _hashTimePickerStyle(JustTimePickerStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.dialFaceColor,
    style.handColor,
    style.dialTextColor,
    style.selectedTextColor,
    style.periodActiveColor,
    style.borderColor,
    style.borderRadius,
    style.padding,
    style.dialSize,
    style.spinnerRowHeight,
    style.overAndUnderCenterOpacity,
    style.elevation,
  );
}
