import 'package:flutter/painting.dart';

import 'color_space.dart';
import 'colors_accessibility.dart';
import 'hsluv_engine.dart';
import 'oklch_engine.dart';

/// Relative luminance where white and black yield equal WCAG 2.2 contrast:
/// `sqrt(1.05 * 0.05) - 0.05`.
const double _wcagEqualContrastLuminance = 0.179128784747792;

/// A dynamic 11-step color scale generated from a single seed color.
///
/// Supports multi-engine color space manipulation ([JustColorSpaceEngine.hsl],
/// [JustColorSpaceEngine.oklch], [JustColorSpaceEngine.hsluv]).
class JustColorScale {
  /// The shade 50 (lightest).
  final Color c50;

  /// The shade 100.
  final Color c100;

  /// The shade 200.
  final Color c200;

  /// The shade 300.
  final Color c300;

  /// The shade 400.
  final Color c400;

  /// The shade 500 (original seed midpoint).
  final Color c500;

  /// The shade 600.
  final Color c600;

  /// The shade 700.
  final Color c700;

  /// The shade 800.
  final Color c800;

  /// The shade 900.
  final Color c900;

  /// The shade 950 (darkest).
  final Color c950;

  /// Creates a [JustColorScale] with explicit shades.
  const JustColorScale({
    required this.c50,
    required this.c100,
    required this.c200,
    required this.c300,
    required this.c400,
    required this.c500,
    required this.c600,
    required this.c700,
    required this.c800,
    required this.c900,
    required this.c950,
  });

  /// Generates a complete 11-step color scale using the specified color space [engine].
  ///
  /// The [engine] determines the color model used for lightness and chroma manipulation:
  /// - [JustColorSpaceEngine.hsl]: Legacy HSL (default, backward compatible)
  /// - [JustColorSpaceEngine.oklch]: OKLCH perceptually uniform color space
  /// - [JustColorSpaceEngine.hsluv]: HSLuv gamut-safe human-friendly space
  factory JustColorScale.fromSeed(
    Color seed, {
    JustColorSpaceEngine engine = .hsl,
  }) {
    final PerceptualColor pc = ColorSpaceOps.toPerceptual(seed, engine);
    final double seedL = pc.l;
    final double lightAnchor = seedL >= 0.96 ? 1.0 : 0.96;
    final double darkAnchor = seedL <= 0.06 ? 0.0 : 0.06;

    Color makeShade(double targetL) {
      if (targetL == seedL) {
        return seed; // c500: direct assignment bypass, zero drift
      }

      final Color shade;
      if (engine == JustColorSpaceEngine.hsl) {
        final bool isLighter = targetL > seedL;
        final double range = isLighter
            ? (lightAnchor - seedL)
            : (seedL - darkAnchor);
        final double delta = (targetL - seedL).abs();
        final double progress = range > 1e-6
            ? (delta / range).clamp(0.0, 1.0)
            : 0.0;

        final double adjustedC = isLighter
            ? pc.c * (1.0 - progress * 0.6)
            : (pc.c * (1.0 + progress * 0.25)).clamp(0.0, 1.0);

        shade = ColorSpaceOps.fromPerceptual(
          PerceptualColor(targetL, adjustedC, pc.h),
          engine,
        );
      } else {
        final double dampedC = ColorSpaceOps.dampChroma(
          pc.c,
          targetL,
          engine,
          hue: pc.h,
        );
        shade = ColorSpaceOps.fromPerceptual(
          PerceptualColor(targetL, dampedC, pc.h),
          engine,
        );
      }
      return seed.a < 1.0 ? shade.withValues(alpha: seed.a) : shade;
    }

    double getLightnessForStep(int step) {
      if (step == 500) return seedL;

      if (step < 500) {
        final double weight = (500 - step) / 500;
        return seedL + (lightAnchor - seedL) * weight;
      }

      final double weight = (step - 500) / 450;
      return seedL - (seedL - darkAnchor) * weight;
    }

    return JustColorScale(
      c50: makeShade(getLightnessForStep(50)),
      c100: makeShade(getLightnessForStep(100)),
      c200: makeShade(getLightnessForStep(200)),
      c300: makeShade(getLightnessForStep(300)),
      c400: makeShade(getLightnessForStep(400)),
      c500: seed, // Direct assignment, zero drift guarantee
      c600: makeShade(getLightnessForStep(600)),
      c700: makeShade(getLightnessForStep(700)),
      c800: makeShade(getLightnessForStep(800)),
      c900: makeShade(getLightnessForStep(900)),
      c950: makeShade(getLightnessForStep(950)),
    );
  }

  /// Returns a copy of this scale with the specified shades replaced.
  JustColorScale copyWith({
    Color? c50,
    Color? c100,
    Color? c200,
    Color? c300,
    Color? c400,
    Color? c500,
    Color? c600,
    Color? c700,
    Color? c800,
    Color? c900,
    Color? c950,
  }) {
    return JustColorScale(
      c50: c50 ?? this.c50,
      c100: c100 ?? this.c100,
      c200: c200 ?? this.c200,
      c300: c300 ?? this.c300,
      c400: c400 ?? this.c400,
      c500: c500 ?? this.c500,
      c600: c600 ?? this.c600,
      c700: c700 ?? this.c700,
      c800: c800 ?? this.c800,
      c900: c900 ?? this.c900,
      c950: c950 ?? this.c950,
    );
  }

  /// Interpolates between two [JustColorScale] instances at [t].
  ///
  /// Uses [Color.lerp] when [engine] is `.hsl`, [OklchEngine.lerp] for
  /// `.oklch`, and [HsluvEngine.lerp] for `.hsluv`.
  static JustColorScale lerp(
    JustColorScale a,
    JustColorScale b,
    double t, {
    JustColorSpaceEngine engine = .hsl,
  }) {
    if (t.isNaN || t <= 0.0) return a;
    if (t >= 1.0) return b;

    Color lerpColor(Color x, Color y) {
      switch (engine) {
        case .hsl:
          return Color.lerp(x, y, t) ?? x;
        case .oklch:
          return OklchEngine.lerp(x, y, t);
        case .hsluv:
          return HsluvEngine.lerp(x, y, t);
      }
    }

    return JustColorScale(
      c50: lerpColor(a.c50, b.c50),
      c100: lerpColor(a.c100, b.c100),
      c200: lerpColor(a.c200, b.c200),
      c300: lerpColor(a.c300, b.c300),
      c400: lerpColor(a.c400, b.c400),
      c500: lerpColor(a.c500, b.c500),
      c600: lerpColor(a.c600, b.c600),
      c700: lerpColor(a.c700, b.c700),
      c800: lerpColor(a.c800, b.c800),
      c900: lerpColor(a.c900, b.c900),
      c950: lerpColor(a.c950, b.c950),
    );
  }

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is JustColorScale &&
        other.c50 == c50 &&
        other.c100 == c100 &&
        other.c200 == c200 &&
        other.c300 == c300 &&
        other.c400 == c400 &&
        other.c500 == c500 &&
        other.c600 == c600 &&
        other.c700 == c700 &&
        other.c800 == c800 &&
        other.c900 == c900 &&
        other.c950 == c950;
  }

  @override
  int get hashCode => Object.hash(
    c50,
    c100,
    c200,
    c300,
    c400,
    c500,
    c600,
    c700,
    c800,
    c900,
    c950,
  );

  @override
  String toString() => 'JustColorScale(c50: $c50, c500: $c500, c950: $c950)';
}

/// Extension methods on [Color] to dynamically enforce WCAG contrast compliance.
extension JustColorContrastCorrection on Color {
  /// Adjusts the lightness of this color so it meets the target contrast ratio
  /// against a given [background] color using the specified [engine].
  ///
  /// Uses a binary search algorithm in the target perceptual color space while
  /// validating compliance using exact sRGB relative luminance (`contrastRatioWith`).
  Color adjustLightnessForContrast({
    required Color background,
    double targetRatio = 4.5,
    JustColorSpaceEngine engine = .hsl,
  }) {
    final double currentRatio = contrastRatioWith(background);
    if (currentRatio >= targetRatio) return this;

    final double bgLuminance = background.computeLuminance();
    final PerceptualColor pc = ColorSpaceOps.toPerceptual(this, engine);
    final bool makeLighter = bgLuminance < _wcagEqualContrastLuminance;

    double low = makeLighter ? pc.l : 0.0;
    double high = makeLighter ? 1.0 : pc.l;
    Color bestColor = this;

    for (int i = 0; i < 12; i++) {
      final double mid = (low + high) / 2;
      final Color opaqueCandidate = ColorSpaceOps.fromPerceptual(
        PerceptualColor(mid, pc.c, pc.h),
        engine,
      );
      final Color testColor = a < 1.0
          ? opaqueCandidate.withValues(alpha: a)
          : opaqueCandidate;
      final double ratio = testColor.contrastRatioWith(background);

      if (ratio >= targetRatio) {
        bestColor = testColor;
        if (makeLighter) {
          high = mid;
        } else {
          low = mid;
        }
      } else {
        if (makeLighter) {
          low = mid;
        } else {
          high = mid;
        }
      }
    }

    return bestColor;
  }
}

/// Utility class for dynamic surface color generation.
abstract final class JustDynamicSurfaces {
  /// Generates a brand-tinted dark surface color from a [seedColor] using [engine].
  ///
  /// Blends the seed's hue with low lightness and saturation for dark mode.
  static Color generateDarkSurface(
    Color seedColor, {
    required double lightness,
    double maxSaturation = 0.12,
    double saturationFactor = 0.20,
    JustColorSpaceEngine engine = .hsl,
  }) {
    final PerceptualColor pc = ColorSpaceOps.toPerceptual(seedColor, engine);
    final double dampedC = (pc.c * saturationFactor).clamp(0.0, maxSaturation);
    return ColorSpaceOps.fromPerceptual(
      PerceptualColor(lightness, dampedC, pc.h),
      engine,
    );
  }
}
