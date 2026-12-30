import 'package:material_ui/material_ui.dart' show ThemeExtension;

import 'just_skeleton_style.dart';

/// Global theme configuration for skeletons, extending Flutter's [ThemeExtension].
class const JustSkeletonTheme({
  /// The global base style override for all skeletons.
  final JustSkeletonStyle? style,
}) extends ThemeExtension<JustSkeletonTheme> {
  /// Default configuration for the theme.
  static const JustSkeletonTheme defaults = JustSkeletonTheme();

  @override
  JustSkeletonTheme copyWith({JustSkeletonStyle? style}) {
    return JustSkeletonTheme(style: style ?? this.style);
  }

  @override
  JustSkeletonTheme lerp(ThemeExtension<JustSkeletonTheme>? other, double t) {
    if (other is! JustSkeletonTheme) return this;
    if (identical(this, other)) return this;
    if (t == 0.0) return this;
    if (t == 1.0) return other;
    return JustSkeletonTheme(style: _lerpSkeletonStyle(style, other.style, t));
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustSkeletonTheme &&
          runtimeType == other.runtimeType &&
          _skeletonStyleEquals(style, other.style);

  @override
  int get hashCode => _hashSkeletonStyle(style);
}

JustSkeletonStyle? _lerpSkeletonStyle(
  JustSkeletonStyle? a,
  JustSkeletonStyle? b,
  double t,
) {
  if (identical(a, b)) return a;
  return JustSkeletonStyle(
    backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
    shimmerColor: .lerp(a?.shimmerColor, b?.shimmerColor, t),
    duration: _lerpDuration(a?.duration, b?.duration, t),
    fallbackRadius: .lerp(a?.fallbackRadius, b?.fallbackRadius, t),
  );
}

Duration? _lerpDuration(Duration? a, Duration? b, double t) {
  if (a == null && b == null) return null;
  if (a == null || b == null) return t < 0.5 ? a : b;
  return Duration(
    milliseconds: (a.inMilliseconds + (b.inMilliseconds - a.inMilliseconds) * t)
        .round(),
  );
}

bool _skeletonStyleEquals(JustSkeletonStyle? a, JustSkeletonStyle? b) {
  if (identical(a, b)) return true;
  if (a == null || b == null) return false;
  return a.backgroundColor == b.backgroundColor &&
      a.shimmerColor == b.shimmerColor &&
      a.duration == b.duration &&
      a.fallbackRadius == b.fallbackRadius;
}

int _hashSkeletonStyle(JustSkeletonStyle? style) {
  if (style == null) return null.hashCode;
  return Object.hash(
    style.backgroundColor,
    style.shimmerColor,
    style.duration,
    style.fallbackRadius,
  );
}
