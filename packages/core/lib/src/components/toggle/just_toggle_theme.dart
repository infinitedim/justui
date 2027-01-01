import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_toggle_style.dart';

/// Global theme configuration for toggle buttons, extending Flutter's [ThemeExtension].
class const JustToggleTheme({
  /// Base style override for toggle components.
  final JustToggleStyle? style,
}) extends ThemeExtension<JustToggleTheme> {
  /// Default configuration for the theme.
  static const JustToggleTheme defaults = JustToggleTheme();

  @override
  JustToggleTheme copyWith({JustToggleStyle? style}) {
    return JustToggleTheme(style: style ?? this.style);
  }

  @override
  JustToggleTheme lerp(ThemeExtension<JustToggleTheme>? other, double t) {
    if (other is! JustToggleTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustToggleTheme(style: .lerp(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustToggleTheme &&
          runtimeType == other.runtimeType &&
          style == other.style;

  @override
  int get hashCode => style.hashCode;
}
