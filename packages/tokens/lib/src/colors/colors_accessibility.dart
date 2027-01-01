import 'package:flutter/painting.dart';

/// Extension methods on [Color] to audit color contrast ratios for accessibility.
///
/// Follows the WCAG 2.2 guidelines for contrast calculations.
extension JustColorAccessibility on Color {
  /// Calculates the contrast ratio against another [Color].
  ///
  /// When `this.a < 1.0`, `this` is treated as a translucent foreground color
  /// and composited over opaque background [other] via [Color.alphaBlend]
  /// before computing relative luminance. When both colors are opaque, the
  /// calculation is symmetric and identical to direct luminance comparison.
  ///
  /// The returned value is in the range of 1.0 to 21.0, where:
  /// - 1.0 indicates no contrast (identical colors).
  /// - 21.0 indicates maximum contrast (perfect black and white).
  double contrastRatioWith(Color other) {
    final Color effectiveForeground = a < 1.0
        ? Color.alphaBlend(this, other)
        : this;
    final double l1 = effectiveForeground.computeLuminance();
    final double l2 = other.computeLuminance();

    if (l1 > l2) return (l1 + 0.05) / (l2 + 0.05);

    return (l2 + 0.05) / (l1 + 0.05);
  }

  /// Verifies if this color is accessible when paired with [other] under WCAG AA standards.
  ///
  /// For normal text, a contrast ratio of at least 4.5:1 is required.
  /// For large text (18pt/24px or bold 14pt/18.67px), a ratio of at least 3.0:1 is required.
  bool isAccessibleWith(Color other, {bool isLargeText = false}) {
    final double ratio = contrastRatioWith(other);
    return ratio >= (isLargeText ? 3.0 : 4.5);
  }

  /// Verifies if this color is accessible when paired with [background] under WCAG AAA standards.
  ///
  /// For normal text, a contrast ratio of at least 7.0:1 is required.
  /// For large text (18pt/24px or bold 14pt/18.67px), a ratio of at least 4.5:1 is required.
  bool isAccessibleAaaWith(Color background, {bool largeText = false}) {
    final double ratio = contrastRatioWith(background);
    return ratio >= (largeText ? 4.5 : 7.0);
  }
}
