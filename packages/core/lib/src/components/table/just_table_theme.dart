import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_table_style.dart';

/// Global theme configuration for tables, extending Flutter's [ThemeExtension].
class const JustTableTheme({
  /// Base style override for table components.
  final JustTableStyle? style,
}) extends ThemeExtension<JustTableTheme> {
  /// Default configuration for the theme.
  static const JustTableTheme defaults = JustTableTheme();

  @override
  JustTableTheme copyWith({JustTableStyle? style}) {
    return JustTableTheme(style: style ?? this.style);
  }

  @override
  JustTableTheme lerp(ThemeExtension<JustTableTheme>? other, double t) {
    if (other is! JustTableTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustTableTheme(style: _lerpTableStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustTableTheme &&
          runtimeType == other.runtimeType &&
          _tableStyleEquals(style, other.style);

  @override
  int get hashCode => _hashTableStyle(style);
}

JustTableStyle? _lerpTableStyle(
  JustTableStyle? a,
  JustTableStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustTableStyle(
    headerBackgroundColor: .lerp(
      a?.headerBackgroundColor,
      b?.headerBackgroundColor,
      t,
    ),
    headerTextColor: .lerp(a?.headerTextColor, b?.headerTextColor, t),
    rowBackgroundColor: .lerp(a?.rowBackgroundColor, b?.rowBackgroundColor, t),
    alternateRowBackgroundColor: .lerp(
      a?.alternateRowBackgroundColor,
      b?.alternateRowBackgroundColor,
      t,
    ),
    borderColor: .lerp(a?.borderColor, b?.borderColor, t),
    hoverColor: .lerp(a?.hoverColor, b?.hoverColor, t),
    selectedRowColor: .lerp(a?.selectedRowColor, b?.selectedRowColor, t),
    horizontalPadding: lerpDouble(
      a?.horizontalPadding,
      b?.horizontalPadding,
      t,
    ),
    headerTextStyle: .lerp(a?.headerTextStyle, b?.headerTextStyle, t),
    cellTextStyle: .lerp(a?.cellTextStyle, b?.cellTextStyle, t),
  );
}

bool _tableStyleEquals(JustTableStyle? a, JustTableStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.headerBackgroundColor == b.headerBackgroundColor &&
      a.headerTextColor == b.headerTextColor &&
      a.rowBackgroundColor == b.rowBackgroundColor &&
      a.alternateRowBackgroundColor == b.alternateRowBackgroundColor &&
      a.borderColor == b.borderColor &&
      a.hoverColor == b.hoverColor &&
      a.selectedRowColor == b.selectedRowColor &&
      a.horizontalPadding == b.horizontalPadding &&
      a.headerTextStyle == b.headerTextStyle &&
      a.cellTextStyle == b.cellTextStyle;
}

int _hashTableStyle(JustTableStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.headerBackgroundColor,
    style.headerTextColor,
    style.rowBackgroundColor,
    style.alternateRowBackgroundColor,
    style.borderColor,
    style.hoverColor,
    style.selectedRowColor,
    style.horizontalPadding,
    style.headerTextStyle,
    style.cellTextStyle,
  );
}
