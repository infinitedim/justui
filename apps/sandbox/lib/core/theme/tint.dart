/// Global neutral tint expressed in OKLCH coordinates for Ink and Paper.
///
/// Shifts only the neutral scale (`JustBrandPalette.neutralLightness`) while
/// keeping `n1000` at zero chroma and leaving status hues unchanged.
class JustTint {
  /// OKLCH hue angle in `[0.0, 360.0)`.
  final double hue;

  /// OKLCH chroma in `[0.0, 0.010]`.
  final double chroma;

  /// Creates an OKLCH neutral tint with bounds assertions.
  const JustTint({this.hue = 80.0, this.chroma = 0.0035})
    : assert(hue >= 0.0 && hue < 360.0, 'hue must be in [0.0, 360.0)'),
      assert(
        chroma >= 0.0 && chroma <= 0.010,
        'chroma must be in [0.0, 0.010]',
      );

  /// Default warm paper tint (hue 80, chroma 0.0035).
  static const JustTint warm = JustTint();

  /// Cool technical graphite tint (hue 260, chroma 0.0035).
  static const JustTint graphite = JustTint(hue: 260.0);

  /// Normalizes [hue] modulo 360 into `[0.0, 360.0)` and clamps [chroma] into
  /// `[0.0, 0.010]`.
  factory JustTint.clamped({double hue = 80.0, double chroma = 0.0035}) {
    double normalizedHue = hue.isFinite ? (hue % 360.0) : 80.0;
    if (normalizedHue < 0.0 || normalizedHue >= 360.0 || normalizedHue == 0.0) {
      normalizedHue = 0.0;
    }
    final double clampedChroma = chroma.isNaN
        ? 0.0035
        : chroma.clamp(0.0, 0.010);
    return JustTint(hue: normalizedHue, chroma: clampedChroma);
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustTint &&
          runtimeType == other.runtimeType &&
          hue == other.hue &&
          chroma == other.chroma;

  @override
  int get hashCode => Object.hash(hue, chroma);

  @override
  String toString() => 'JustTint(hue: $hue, chroma: $chroma)';
}
