import 'dart:math' as math;

import 'package:flutter/painting.dart' show Color;

/// Represents color coordinates in the OKLCH color space.
///
/// - [l]: Lightness (0.0 = black, 1.0 = white)
/// - [c]: Chroma (0.0 = monochrome/gray, ~0.37+ = vivid color)
/// - [h]: Hue angle in degrees (0.0 to 360.0)
final class OklchColor {
  /// Lightness coordinate in `[0.0, 1.0]`.
  final double l;

  /// Chroma coordinate (`>= 0.0`, typically `0.0` to `~0.37+` in sRGB).
  final double c;

  /// Hue angle in degrees, wrapped to `[0.0, 360.0)` for equality and hashing.
  final double h;

  /// Creates an [OklchColor] from lightness [l], chroma [c], and hue [h].
  const OklchColor(this.l, this.c, this.h);

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is OklchColor &&
        _normDouble(other.l) == _normDouble(l) &&
        _normDouble(other.c) == _normDouble(c) &&
        _normHue(other.h) == _normHue(h);
  }

  @override
  int get hashCode => Object.hash(_normDouble(l), _normDouble(c), _normHue(h));

  @override
  String toString() =>
      'OklchColor(L: ${l.toStringAsFixed(4)}, C: ${c.toStringAsFixed(4)}, H: ${h.toStringAsFixed(1)} deg)';
}

double _normDouble(double value) => value == 0.0 ? 0.0 : value;

double _normHue(double value) {
  if (!value.isFinite) return 0.0;
  final double wrapped = value % 360.0;
  if (wrapped == 0.0 || wrapped >= 360.0) return 0.0;
  return wrapped;
}

double _sanitizeUnit(double value, {double nanFallback = 0.0}) {
  if (value.isNaN) return nanFallback;
  if (value <= 0.0) return 0.0;
  if (value >= 1.0) return 1.0;
  return value;
}

/// Pure-Dart OKLCH conversion engine with analytical gamut mapping and
/// perceptual color interpolation.
///
/// ## Gamut Mapping - Closed-Form Cubic Solver
///
/// Analytically solves the cubic RGB channel boundary polynomials
/// (Cardano / trigonometric method) to find the maximum in-gamut chroma
/// for any lightness/hue pair.
///
/// Based on Bjorn Ottosson's OKLab research and CSS Color Level 4 Section 12.
///
/// ## Interpolation - Premultiplied Alpha
///
/// Uses premultiplied alpha OKLCH interpolation (Porter-Duff compositing)
/// to eliminate "halo" artifacts during fade-in/fade-out transitions.
///
/// References:
/// - Bjorn Ottosson, "A perceptual color space for image processing" (2020)
/// - Bjorn Ottosson, "sRGB gamut clipping" (2021)
/// - W3C CSS Color Module Level 4 Section 12 (CR 2024)
/// - Porter & Duff, "Compositing Digital Images" (1984)
abstract final class OklchEngine {
  /// Converts a Flutter [Color] (sRGB) to [OklchColor].
  static OklchColor fromColor(Color color) {
    final double r = _sanitizeUnit(color.r);
    final double g = _sanitizeUnit(color.g);
    final double b = _sanitizeUnit(color.b);

    // 1. sRGB to Linear RGB (gamma expansion)
    final double rL = _sRgbToLinear(r);
    final double gL = _sRgbToLinear(g);
    final double bL = _sRgbToLinear(b);

    // 2. Linear RGB to LMS cone responses (M1 matrix)
    final double l = 0.4122214708 * rL + 0.5363325363 * gL + 0.0514459529 * bL;
    final double m = 0.2119034982 * rL + 0.6806995451 * gL + 0.1073969566 * bL;
    final double s = 0.0883024619 * rL + 0.2817188376 * gL + 0.6299787005 * bL;

    // 3. Perceptual non-linear compression (safe cube root)
    final double lCap = _cbrt(l);
    final double mCap = _cbrt(m);
    final double sCap = _cbrt(s);

    // 4. LMS' to OKLab (M2 matrix)
    final double L =
        0.2104542553 * lCap + 0.7936177850 * mCap - 0.0040720468 * sCap;
    final double labA =
        1.9779984951 * lCap - 2.4285922050 * mCap + 0.4505937099 * sCap;
    final double labB =
        0.0259040371 * lCap + 0.7827717662 * mCap - 0.8086757973 * sCap;

    // 5. OKLab to OKLCH (Cartesian to Polar)
    final double C = math.sqrt(labA * labA + labB * labB);
    double H = 0.0;
    if (C >= 1e-6) {
      H = _normHue(math.atan2(labB, labA) * (180.0 / math.pi));
    }

    return OklchColor(_sanitizeUnit(L), C.isFinite && C >= 1e-6 ? C : 0.0, H);
  }

  /// Converts an [OklchColor] back to a Flutter [Color] (sRGB) using
  /// analytical gamut mapping.
  ///
  /// Reduces chroma while preserving lightness and hue until the color
  /// fits within the sRGB gamut. For the raw clamping-based conversion
  /// without gamut mapping, see [toRawColor].
  static Color toColor(OklchColor oklch, {double alpha = 1.0}) {
    return gamutMap(oklch, alpha: alpha);
  }

  /// Converts an [OklchColor] to a Flutter [Color] using raw per-channel
  /// clamping without gamut mapping.
  ///
  /// Faster than [toColor] but may cause hue shifts for out-of-gamut colors.
  /// Use when performance is critical and the input is known to be in-gamut.
  static Color toRawColor(OklchColor oklch, {double alpha = 1.0}) {
    final double safeL = _sanitizeUnit(oklch.l);
    final double safeC = oklch.c.isNaN || oklch.c <= 0.0
        ? 0.0
        : (oklch.c.isFinite ? oklch.c : 0.5);
    final double safeH = _normHue(oklch.h);
    final double safeAlpha = _sanitizeUnit(alpha, nanFallback: 1.0);
    final (double rL, double gL, double bL) = _oklchToLinearRgb(
      safeL,
      safeC,
      safeH,
    );
    return _linearRgbToColor(rL, gL, bL, safeAlpha);
  }

  /// Gamut mapping: reduces chroma while preserving lightness and hue
  /// until the color fits within the sRGB gamut.
  ///
  /// Solves the exact cubic RGB channel boundary equations in closed form
  /// (Cardano / trigonometric method) to find the maximum in-gamut chroma.
  ///
  /// Based on:
  /// - CSS Color Level 4 Section 12 (chroma reduction preserving L & H)
  /// - Ottosson, "sRGB gamut clipping"
  static Color gamutMap(OklchColor oklch, {double alpha = 1.0}) {
    final double safeL = _sanitizeUnit(oklch.l);
    final double safeH = _normHue(oklch.h);
    final double safeAlpha = _sanitizeUnit(alpha, nanFallback: 1.0);
    final double rawC = oklch.c.isNaN || oklch.c < 0.0 ? 0.0 : oklch.c;

    // Fast path: achromatic colors are always in gamut
    if (rawC < 1e-6) {
      return toRawColor(OklchColor(safeL, 0.0, safeH), alpha: safeAlpha);
    }

    // Check if already in gamut (skip analytical solve)
    if (rawC.isFinite) {
      final (double rL, double gL, double bL) = _oklchToLinearRgb(
        safeL,
        rawC,
        safeH,
      );
      if (_isLinearRgbInGamut(rL, gL, bL)) {
        return _linearRgbToColor(rL, gL, bL, safeAlpha);
      }
    }

    // Analytically find the maximum in-gamut chroma at this L and H.
    // Clamp to rawC so a boundary estimate can never inflate input chroma.
    final double maxC = maxChromaForLH(safeL, safeH);
    final double mappedC = rawC.isFinite ? math.min(rawC, maxC) : maxC;
    final (double rF, double gF, double bF) = _oklchToLinearRgb(
      safeL,
      mappedC,
      safeH,
    );
    return _linearRgbToColor(rF, gF, bF, safeAlpha);
  }

  /// Calculates the maximum sRGB-safe chroma for a given [lightness] and [hue]
  /// using a closed-form cubic root solver.
  ///
  /// For each RGB channel, solves both cubic boundary equations
  /// (`channel(C) == 0` and `channel(C) == 1`) analytically via the Cardano /
  /// trigonometric method in [_channelMaxChroma] and [_findMinPositiveCubicRoot],
  /// then returns the smallest positive root across all three channels.
  ///
  /// Returns 0.0 at extreme lightness values (pure black/white) or for
  /// non-finite inputs.
  static double maxChromaForLH(double lightness, double hue) {
    if (!lightness.isFinite || !hue.isFinite) return 0.0;
    if (lightness <= 1e-6 || lightness >= 1.0 - 1e-6) return 0.0;

    final double hRad = _normHue(hue) * (math.pi / 180.0);
    final double a = math.cos(hRad);
    final double b = math.sin(hRad);

    // Direction coefficients in LMS' space (M2 inverse partial derivatives)
    //
    // For an OKLCH color at (L, C, h), the LMS' values are:
    //   l' = L + C*kl,  m' = L + C*km,  s' = L + C*ks
    //
    // Where kl, km, ks encode how chroma shifts each cone response.
    final double kl = 0.3963377774 * a + 0.2158037573 * b;
    final double km = -0.1055613458 * a - 0.0638541728 * b;
    final double ks = -0.0894841775 * a - 1.2914855480 * b;

    final double lVal = lightness;
    final double l2 = lVal * lVal;
    final double l3 = l2 * lVal;

    // For each RGB channel, find the chroma where it exits [0, 1].
    //
    // Channel value at C=0 is L^3 (all channels equal for achromatic colors).
    // The derivative dChannel/dC = 3*L^2*K determines direction:
    //   K < 0 -> channel decreases with C -> will hit 0
    //   K > 0 -> channel increases with C -> will hit 1
    //
    // Channel weight rows are the M1 inverse matrix.
    final double cR = _channelMaxChroma(
      lVal,
      l2,
      l3,
      kl,
      km,
      ks,
      4.0767416621,
      -3.3077115913,
      0.2309699292,
    );
    final double cG = _channelMaxChroma(
      lVal,
      l2,
      l3,
      kl,
      km,
      ks,
      -1.2684380046,
      2.6097574011,
      -0.3413193965,
    );
    final double cB = _channelMaxChroma(
      lVal,
      l2,
      l3,
      kl,
      km,
      ks,
      -0.0041960863,
      -0.7034186147,
      1.7076147010,
    );

    // The gamut limit is the minimum across all 3 channels
    double maxC = cR;
    if (cG < maxC) maxC = cG;
    if (cB < maxC) maxC = cB;

    return maxC.isFinite && maxC > 0.0 ? maxC : 0.0;
  }

  /// Calculates a pre-damped chroma value for a target lightness [targetL]
  /// to ensure shades near L=0 and L=1 stay within sRGB gamut.
  ///
  /// This is the legacy hue-unaware heuristic. Prefer [dampChromaHueAware]
  /// for more accurate results that respect the actual gamut boundary per hue.
  static double dampChroma(double seedChroma, double targetL) {
    if (!seedChroma.isFinite || seedChroma <= 1e-6 || !targetL.isFinite) {
      return 0.0;
    }
    // Edge factor drops to 0 at L=0 and L=1, preserving full chroma near L=0.5
    final double edgeFactor = 1.0 - math.pow((2.0 * targetL - 1.0).abs(), 2.5);
    return seedChroma * edgeFactor.clamp(0.0, 1.0);
  }

  /// Improved chroma damping that respects the actual sRGB gamut boundary
  /// at each hue angle, preventing unnecessary desaturation.
  ///
  /// Clamps [seedChroma] to the maximum in-gamut chroma for the given
  /// [targetL] and [hue], computed via [maxChromaForLH].
  static double dampChromaHueAware(
    double seedChroma,
    double targetL,
    double hue,
  ) {
    if (!seedChroma.isFinite || seedChroma <= 1e-6) return 0.0;
    final double maxC = maxChromaForLH(targetL, hue);
    return seedChroma.clamp(0.0, maxC);
  }

  /// Interpolates between two colors in OKLCH space at parameter [t] (0.0 to 1.0).
  ///
  /// Uses **premultiplied alpha** (Porter-Duff compositing) to eliminate
  /// "halo" artifacts during fade-in/fade-out transitions.
  ///
  /// Unlike Flutter's [Color.lerp] which interpolates in sRGB (producing muddy
  /// gray transitions between distant hues), this produces perceptually smooth
  /// transitions with consistent chroma and shortest-arc hue interpolation.
  ///
  /// ## Premultiplied Alpha
  ///
  /// Standard (straight) alpha interpolation produces dark halos when
  /// transitioning between opaque and transparent colors:
  ///
  /// ```
  /// straight:       L' = lerp(La, Lb, t),  alpha' = lerp(alphaA, alphaB, t)
  /// premultiplied:  L' = lerp(La*alphaA, Lb*alphaB, t) / alpha'
  /// ```
  ///
  /// The premultiplied approach correctly weights each color's contribution
  /// by its opacity, matching GPU blending behavior.
  static Color lerp(Color a, Color b, double t) {
    if (t.isNaN || t <= 0.0) return a;
    if (t >= 1.0) return b;

    final OklchColor oklchA = fromColor(a);
    final OklchColor oklchB = fromColor(b);
    final double alphaA = _sanitizeUnit(a.a);
    final double alphaB = _sanitizeUnit(b.a);

    // Premultiplied alpha: encode L and C
    final double lPreA = oklchA.l * alphaA;
    final double cPreA = oklchA.c * alphaA;
    final double lPreB = oklchB.l * alphaB;
    final double cPreB = oklchB.c * alphaB;

    // Interpolate premultiplied values
    final double lPre = lPreA + (lPreB - lPreA) * t;
    final double cPre = cPreA + (cPreB - cPreA) * t;
    final double alpha = alphaA + (alphaB - alphaA) * t;

    // Shortest-arc hue interpolation (hue is angular - NOT premultiplied)
    double dH = oklchB.h - oklchA.h;
    if (dH > 180.0) dH -= 360.0;
    if (dH < -180.0) dH += 360.0;

    // Handle achromatic colors: if one side has no chroma, use the other's hue
    double h;
    if (oklchA.c < 1e-6 && oklchB.c < 1e-6) {
      h = 0.0;
    } else if (oklchA.c < 1e-6) {
      h = oklchB.h;
    } else if (oklchB.c < 1e-6) {
      h = oklchA.h;
    } else {
      h = _normHue(oklchA.h + dH * t);
    }

    // Decode premultiplied -> straight
    if (alpha < 1e-6) {
      return const Color(0x00000000);
    }
    final double l = _sanitizeUnit(lPre / alpha);
    final double c = (cPre / alpha).clamp(0.0, 0.5);

    return gamutMap(OklchColor(l, c, h), alpha: alpha);
  }

  // ---------------------------------------------------------------------------
  // Analytical gamut boundary solver (closed-form cubic roots)
  // ---------------------------------------------------------------------------

  /// Finds the chroma at which a single RGB channel exits [0, 1] for the
  /// given lightness [L] and hue direction coefficients [kl], [km], [ks].
  ///
  /// The channel value is a cubic function of chroma C:
  ///
  /// ```
  /// channel(C) = wl*(L + C*kl)^3 + wm*(L + C*km)^3 + ws*(L + C*ks)^3
  /// ```
  ///
  /// At C=0, all channels equal L^3 (achromatic gray).
  /// As C increases, channels diverge - some toward 0, others toward 1.
  ///
  /// Finds the minimum positive root for `channel(C) == target` by solving
  /// the cubic polynomial analytically (Cardano / trigonometric method).
  static double _findMinPositiveCubicRoot(
    double a,
    double b,
    double c,
    double d,
    double currentMin,
  ) {
    double minC = currentMin;
    void consider(double r) {
      if (r.isFinite && r > 1e-12 && r < minC) minC = r;
    }

    // Scale all degenerate checks to polynomial magnitude so near-black
    // cubics (whose depressed discriminant scales as L^6) do not collapse.
    final double scale = math.max(
      math.max(a.abs(), b.abs()),
      math.max(c.abs(), d.abs()),
    );
    if (scale == 0.0 || !scale.isFinite) return minC;

    if (a.abs() <= 1e-12 * scale) {
      if (b.abs() <= 1e-12 * scale) {
        if (c.abs() > 1e-12 * scale) {
          consider(-d / c);
        }
      } else {
        final double disc = c * c - 4.0 * b * d;
        final double discScale = math.max(c * c, (4.0 * b * d).abs());
        if (disc >= -1e-14 * discScale) {
          final double s = math.sqrt(disc < 0.0 ? 0.0 : disc);
          consider((-c + s) / (2.0 * b));
          consider((-c - s) / (2.0 * b));
        }
      }
      return minC;
    }

    final double pa = b / a;
    final double qa = c / a;
    final double ra = d / a;

    final double p = qa - (pa * pa) / 3.0;
    final double q = (2.0 * pa * pa * pa) / 27.0 - (pa * qa) / 3.0 + ra;
    final double p3 = p / 3.0;
    final double q2 = q / 2.0;
    final double q2Sq = q2 * q2;
    final double p3Cu = p3 * p3 * p3;
    final double delta = q2Sq + p3Cu;
    final double deltaScale = math.max(q2Sq, p3Cu.abs());
    final double shift = pa / 3.0;

    if (delta > 1e-15 * deltaScale) {
      final double sDelta = math.sqrt(delta);
      final double u;
      final double v;
      if (q2 >= 0.0) {
        v = _cbrt(-q2 - sDelta);
        u = v != 0.0 ? -p3 / v : 0.0;
      } else {
        u = _cbrt(-q2 + sDelta);
        v = u != 0.0 ? -p3 / u : 0.0;
      }
      consider(u + v - shift);
    } else {
      final double phi = -p3 <= 0.0 ? 0.0 : math.sqrt(-p3);
      final double phiScale = math.max(shift.abs(), _cbrt(ra.abs()));
      if (phi > 1e-15 * math.max(1e-15, phiScale)) {
        final double ratio = (-q2 / (phi * phi * phi)).clamp(-1.0, 1.0);
        final double theta = math.acos(ratio) / 3.0;
        consider(2.0 * phi * math.cos(theta) - shift);
        consider(2.0 * phi * math.cos(theta - 2.0 * math.pi / 3.0) - shift);
        consider(2.0 * phi * math.cos(theta - 4.0 * math.pi / 3.0) - shift);
      } else {
        consider(-shift);
      }
    }
    return minC;
  }

  /// Calculates the maximum chroma where an RGB channel exits the [0, 1] range.
  ///
  /// Channel value as a function of chroma C is an exact cubic:
  /// `channel(C) = c3*C^3 + c2*C^2 + c1*C + c0`
  ///
  /// Solves for boundaries `channel(C) == 0` and `channel(C) == 1` using
  /// closed-form cubic roots.
  static double _channelMaxChroma(
    double L,
    double l2,
    double l3,
    double kl,
    double km,
    double ks,
    double wl,
    double wm,
    double ws,
  ) {
    final double c0 = l3;
    final double c1 = 3.0 * l2 * (wl * kl + wm * km + ws * ks);
    final double c2 = 3.0 * L * (wl * kl * kl + wm * km * km + ws * ks * ks);
    final double c3 = wl * kl * kl * kl + wm * km * km * km + ws * ks * ks * ks;

    double minC = .infinity;
    minC = _findMinPositiveCubicRoot(c3, c2, c1, c0, minC);
    minC = _findMinPositiveCubicRoot(c3, c2, c1, c0 - 1.0, minC);
    return minC;
  }

  // ---------------------------------------------------------------------------
  // Internal conversion helpers
  // ---------------------------------------------------------------------------

  /// Converts OKLCH coordinates to Linear RGB without clamping or gamma compression.
  static (double, double, double) _oklchToLinearRgb(
    double L,
    double C,
    double H,
  ) {
    // 1. OKLCH to OKLab (Polar to Cartesian)
    final double hRad = H * (math.pi / 180.0);
    final double labA = C * math.cos(hRad);
    final double labB = C * math.sin(hRad);

    // 2. OKLab to LMS' (M2 inverse matrix)
    final double lCap = L + 0.3963377774 * labA + 0.2158037573 * labB;
    final double mCap = L - 0.1055613458 * labA - 0.0638541728 * labB;
    final double sCap = L - 0.0894841775 * labA - 1.2914855480 * labB;

    // 3. LMS' to LMS (cubing)
    final double l = lCap * lCap * lCap;
    final double m = mCap * mCap * mCap;
    final double s = sCap * sCap * sCap;

    // 4. LMS to Linear RGB (M1 inverse matrix)
    return (
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    );
  }

  /// Checks if linear RGB values are within the sRGB gamut (with small epsilon tolerance).
  static bool _isLinearRgbInGamut(double rL, double gL, double bL) {
    const double e = 1e-4;
    return rL >= -e &&
        rL <= 1.0 + e &&
        gL >= -e &&
        gL <= 1.0 + e &&
        bL >= -e &&
        bL <= 1.0 + e;
  }

  /// Converts linear RGB to a Flutter [Color] with gamma compression and clamping.
  static Color _linearRgbToColor(
    double rL,
    double gL,
    double bL,
    double alpha,
  ) {
    return .from(
      alpha: alpha.clamp(0.0, 1.0),
      red: _linearToSRgb(rL).clamp(0.0, 1.0),
      green: _linearToSRgb(gL).clamp(0.0, 1.0),
      blue: _linearToSRgb(bL).clamp(0.0, 1.0),
    );
  }

  // --- Helper math functions ---

  static double _sRgbToLinear(double c) {
    return c <= 0.04045
        ? c / 12.92
        : math.pow((c + 0.055) / 1.055, 2.4).toDouble();
  }

  static double _linearToSRgb(double c) {
    if (c.isNaN || c <= 0.0) return 0.0;
    if (!c.isFinite) return 1.0;
    return c <= 0.0031308
        ? 12.92 * c
        : 1.055 * math.pow(c, 1.0 / 2.4).toDouble() - 0.055;
  }

  static double _cbrt(double x) {
    return x < 0
        ? -math.pow(-x, 1.0 / 3.0).toDouble()
        : math.pow(x, 1.0 / 3.0).toDouble();
  }
}

/// Extension methods on [Color] for OKLCH-aware color interpolation.
extension OklchColorLerp on Color {
  /// Interpolates between this color and [other] in OKLCH space at [t].
  ///
  /// See [OklchEngine.lerp] for details.
  Color lerpToOklch(Color other, double t) => OklchEngine.lerp(this, other, t);
}
