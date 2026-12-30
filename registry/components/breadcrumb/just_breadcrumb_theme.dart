import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_breadcrumb_style.dart';

/// Global theme configuration for breadcrumbs, extending Flutter's [ThemeExtension].
class const JustBreadcrumbTheme({
  /// Default style override for breadcrumbs.
  final JustBreadcrumbStyle? style,
}) extends ThemeExtension<JustBreadcrumbTheme> {
  /// Default theme configuration.
  static const JustBreadcrumbTheme defaults = JustBreadcrumbTheme();

  @override
  JustBreadcrumbTheme copyWith({JustBreadcrumbStyle? style}) {
    return JustBreadcrumbTheme(style: style ?? this.style);
  }

  @override
  JustBreadcrumbTheme lerp(
    ThemeExtension<JustBreadcrumbTheme>? other,
    double t,
  ) {
    if (other is! JustBreadcrumbTheme) return this;
    return JustBreadcrumbTheme(
      style: _lerpBreadcrumbStyle(style, other.style, t),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustBreadcrumbTheme &&
          runtimeType == other.runtimeType &&
          _breadcrumbStyleEquals(style, other.style);

  @override
  int get hashCode => _breadcrumbStyleHash(style);
}

// Keep helpers local because JustBreadcrumbStyle lacks lerp/equality.
JustBreadcrumbStyle? _lerpBreadcrumbStyle(
  JustBreadcrumbStyle? a,
  JustBreadcrumbStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  if (t == 0.0) return a;
  if (t == 1.0) return b;
  return JustBreadcrumbStyle(
    padding: .lerp(a?.padding, b?.padding, t),
    itemPadding: .lerp(a?.itemPadding, b?.itemPadding, t),
    textStyle: .lerp(a?.textStyle, b?.textStyle, t),
    activeTextStyle: .lerp(a?.activeTextStyle, b?.activeTextStyle, t),
    color: .lerp(a?.color, b?.color, t),
    activeColor: .lerp(a?.activeColor, b?.activeColor, t),
    separatorStyle: .lerp(a?.separatorStyle, b?.separatorStyle, t),
  );
}

bool _breadcrumbStyleEquals(JustBreadcrumbStyle? a, JustBreadcrumbStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.padding == b.padding &&
      a.itemPadding == b.itemPadding &&
      a.textStyle == b.textStyle &&
      a.activeTextStyle == b.activeTextStyle &&
      a.color == b.color &&
      a.activeColor == b.activeColor &&
      a.separatorStyle == b.separatorStyle;
}

int _breadcrumbStyleHash(JustBreadcrumbStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.padding,
    style.itemPadding,
    style.textStyle,
    style.activeTextStyle,
    style.color,
    style.activeColor,
    style.separatorStyle,
  );
}
