import 'package:flutter/painting.dart' show Color, HSLColor;

import 'oklch_engine.dart';
import 'hsluv_engine.dart';

/// Available color space engines for dynamic color palette generation and contrast adjustment.
enum JustColorSpaceEngine {
  /// Legacy HSL color space (default, backward compatible).
  hsl,

  /// OKLCH perceptually uniform color space.
  /// Solves the yellow/blue lightness paradox and delivers smooth shade distribution.
  oklch,

  /// HSLuv human-friendly color space.
  /// Guarantees sRGB gamut safety at all saturation levels across all hues.
  hsluv,
}

/// Unified, engine-agnostic perceptual color coordinates.
///
/// - [l]: Normalized Lightness (0.0 to 1.0)
/// - [c]: Engine-specific Chroma or Saturation
/// - [h]: Hue angle in degrees (0.0 to 360.0)
final class PerceptualColor {
  /// Normalized lightness coordinate in `[0.0, 1.0]`.
  final double l;

  /// Engine-specific chroma or normalized saturation coordinate.
  final double c;

  /// Hue angle in degrees, wrapped to `[0.0, 360.0)` for equality and hashing.
  final double h;

  /// Creates a [PerceptualColor] from lightness [l], chroma [c], and hue [h].
  const PerceptualColor(this.l, this.c, this.h);

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is PerceptualColor &&
        _normDouble(other.l) == _normDouble(l) &&
        _normDouble(other.c) == _normDouble(c) &&
        _normHue(other.h) == _normHue(h);
  }

  @override
  int get hashCode => Object.hash(_normDouble(l), _normDouble(c), _normHue(h));

  @override
  String toString() =>
      'PerceptualColor(L: ${l.toStringAsFixed(4)}, C: ${c.toStringAsFixed(4)}, H: ${h.toStringAsFixed(1)} deg)';
}

double _normDouble(double value) => value == 0.0 ? 0.0 : value;

double _normHue(double value) {
  if (!value.isFinite) return 0.0;
  final double wrapped = value % 360.0;
  if (wrapped == 0.0 || wrapped >= 360.0) return 0.0;
  return wrapped;
}

/// Operational dispatcher delegating color transformations to the active [JustColorSpaceEngine].
abstract final class ColorSpaceOps {
  /// Converts a Flutter [Color] (sRGB) to normalized [PerceptualColor] coordinates
  /// using the specified [engine].
  static PerceptualColor toPerceptual(
    Color color,
    JustColorSpaceEngine engine,
  ) {
    switch (engine) {
      case .hsl:
        final HSLColor hsl = .fromColor(color);
        return PerceptualColor(hsl.lightness, hsl.saturation, hsl.hue);

      case .oklch:
        final OklchColor oklch = OklchEngine.fromColor(color);
        return PerceptualColor(oklch.l, oklch.c, oklch.h);

      case .hsluv:
        final HsluvColor hsluv = HsluvEngine.fromColor(color);
        return PerceptualColor(hsluv.l / 100.0, hsluv.s / 100.0, hsluv.h);
    }
  }

  /// Converts normalized [PerceptualColor] coordinates back to a Flutter [Color] (sRGB)
  /// using the specified [engine].
  static Color fromPerceptual(PerceptualColor pc, JustColorSpaceEngine engine) {
    switch (engine) {
      case .hsl:
        return HSLColor.fromAHSL(
          1.0,
          pc.h.clamp(0.0, 360.0),
          pc.c.clamp(0.0, 1.0),
          pc.l.clamp(0.0, 1.0),
        ).toColor();

      case .oklch:
        return OklchEngine.toColor(
          OklchColor(pc.l.clamp(0.0, 1.0), pc.c.clamp(0.0, 1.0), pc.h),
        );

      case .hsluv:
        return HsluvEngine.toColor(
          HsluvColor(
            pc.h,
            (pc.c * 100.0).clamp(0.0, 100.0),
            (pc.l * 100.0).clamp(0.0, 100.0),
          ),
        );
    }
  }

  /// Calculates a pre-damped chroma value for [targetL] to prevent out-of-gamut clipping.
  ///
  /// For the OKLCH engine, [hue] is used to compute the actual sRGB gamut
  /// boundary at the target lightness and hue angle, producing more accurate
  /// chroma damping than the legacy hue-unaware heuristic.
  static double dampChroma(
    double seedChroma,
    double targetL,
    JustColorSpaceEngine engine, {
    double hue = 0.0,
  }) {
    switch (engine) {
      case .hsl:
        return seedChroma; // HSL handles saturation within [0, 1] natively

      case .oklch:
        return OklchEngine.dampChromaHueAware(seedChroma, targetL, hue);

      case .hsluv:
        return seedChroma; // HSLuv normalizes chroma to gamut boundary automatically
    }
  }
}
