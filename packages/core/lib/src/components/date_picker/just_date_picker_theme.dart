import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_date_picker_style.dart';

/// Global theme configuration for date pickers, extending Flutter's [ThemeExtension].
class const JustDatePickerTheme({
  /// Style override for inline date pickers.
  final JustDatePickerStyle? inlineStyle,

  /// Style override for modal date pickers.
  final JustDatePickerStyle? modalStyle,

  /// Style override for dropdown date pickers.
  final JustDatePickerStyle? dropdownStyle,

  /// Whether to enable haptic feedback on date selection by default.
  final bool enableHaptic = false,
}) extends ThemeExtension<JustDatePickerTheme> {
  /// Default configuration for the theme.
  static const JustDatePickerTheme defaults = JustDatePickerTheme();

  @override
  JustDatePickerTheme copyWith({
    JustDatePickerStyle? inlineStyle,
    JustDatePickerStyle? modalStyle,
    JustDatePickerStyle? dropdownStyle,
    bool? enableHaptic,
  }) {
    return JustDatePickerTheme(
      inlineStyle: inlineStyle ?? this.inlineStyle,
      modalStyle: modalStyle ?? this.modalStyle,
      dropdownStyle: dropdownStyle ?? this.dropdownStyle,
      enableHaptic: enableHaptic ?? this.enableHaptic,
    );
  }

  @override
  JustDatePickerTheme lerp(
    ThemeExtension<JustDatePickerTheme>? other,
    double t,
  ) {
    if (other is! JustDatePickerTheme) return this;
    return JustDatePickerTheme(
      inlineStyle: _lerpDatePickerStyle(inlineStyle, other.inlineStyle, t),
      modalStyle: _lerpDatePickerStyle(modalStyle, other.modalStyle, t),
      dropdownStyle: _lerpDatePickerStyle(
        dropdownStyle,
        other.dropdownStyle,
        t,
      ),
      enableHaptic: t < 0.5 ? enableHaptic : other.enableHaptic,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustDatePickerTheme &&
          runtimeType == other.runtimeType &&
          _datePickerStyleEquals(inlineStyle, other.inlineStyle) &&
          _datePickerStyleEquals(modalStyle, other.modalStyle) &&
          _datePickerStyleEquals(dropdownStyle, other.dropdownStyle) &&
          enableHaptic == other.enableHaptic;

  @override
  int get hashCode => Object.hash(
    _datePickerStyleHash(inlineStyle),
    _datePickerStyleHash(modalStyle),
    _datePickerStyleHash(dropdownStyle),
    enableHaptic,
  );
}

// Keep helpers local because JustDatePickerStyle lacks lerp/equality.
JustDatePickerStyle? _lerpDatePickerStyle(
  JustDatePickerStyle? a,
  JustDatePickerStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustDatePickerStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    dayTextColor: .lerp(a?.dayTextColor, b?.dayTextColor, t),
    sundayTextColor: .lerp(a?.sundayTextColor, b?.sundayTextColor, t),
    selectedDayColor: .lerp(a?.selectedDayColor, b?.selectedDayColor, t),
    selectedDayTextColor: .lerp(
      a?.selectedDayTextColor,
      b?.selectedDayTextColor,
      t,
    ),
    todayBorderColor: .lerp(a?.todayBorderColor, b?.todayBorderColor, t),
    rangeHighlightColor: .lerp(
      a?.rangeHighlightColor,
      b?.rangeHighlightColor,
      t,
    ),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
    padding: .lerp(a?.padding, b?.padding, t),
    cellSize: lerpDouble(a?.cellSize, b?.cellSize, t),
    elevation: lerpDouble(a?.elevation, b?.elevation, t),
  );
}

bool _datePickerStyleEquals(JustDatePickerStyle? a, JustDatePickerStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.dayTextColor == b.dayTextColor &&
      a.sundayTextColor == b.sundayTextColor &&
      a.selectedDayColor == b.selectedDayColor &&
      a.selectedDayTextColor == b.selectedDayTextColor &&
      a.todayBorderColor == b.todayBorderColor &&
      a.rangeHighlightColor == b.rangeHighlightColor &&
      a.borderColor == b.borderColor &&
      a.borderRadius == b.borderRadius &&
      a.padding == b.padding &&
      a.cellSize == b.cellSize &&
      a.elevation == b.elevation;
}

int _datePickerStyleHash(JustDatePickerStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.dayTextColor,
    style.sundayTextColor,
    style.selectedDayColor,
    style.selectedDayTextColor,
    style.todayBorderColor,
    style.rangeHighlightColor,
    style.borderColor,
    style.borderRadius,
    style.padding,
    style.cellSize,
    style.elevation,
  );
}
