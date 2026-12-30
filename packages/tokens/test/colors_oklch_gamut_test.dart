import 'dart:math' as math;
import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('OKLCH Conversion & Gamut Mapping Validation', () {
    test(
      'OKLCH engine handles conversions, roundtrips, and chroma pre-damping',
      _testOklchConversionsAndRoundtrip,
    );
    test(
      'gamutMap preserves hue for out-of-gamut vivid colors',
      _testGamutMapPreservesHue,
    );
    test(
      'gamutMap returns identical color for in-gamut inputs',
      _testGamutMapInGamutIdentity,
    );
    test('toColor uses gamutMap (not raw clamping)', _testToColorUsesGamutMap);
    test(
      'toRawColor preserves backward-compatible clamping behavior',
      _testToRawColorClamping,
    );
    test(
      'maxChromaForLH returns positive values for mid-lightness',
      _testMaxChromaMidLightness,
    );
    test(
      'maxChromaForLH returns 0 at extreme lightness',
      _testMaxChromaExtremeLightness,
    );
    test(
      'maxChromaForLH varies by hue (yellow > blue at high lightness)',
      _testMaxChromaVariesByHue,
    );
    test(
      'dampChromaHueAware preserves more chroma than legacy for yellow lights',
      _testDampChromaHueAwareYellow,
    );
    test(
      'Yellow seed scale with hue-aware damping produces richer dark shades',
      _testYellowSeedHueAwareScale,
    );
    test(
      'analytical maxChromaForLH produces colors AT the gamut boundary',
      _testAnalyticalMaxChromaBoundary,
    );
    test(
      'analytical maxChromaForLH is symmetric at achromatic boundaries',
      _testAnalyticalMaxChromaSymmetry,
    );
    test(
      'near-black maxChromaForLH and gamutMap do not explode',
      _testNearBlackGamutSolver,
    );
    test(
      'maxChromaForLH stays strictly in-gamut across L in [1e-5, 1.0] and H in 0..359',
      _testMaxChromaGridInGamut,
    );
    test(
      'OklchEngine guards NaN and Infinity across entry points',
      _testOklchNonFiniteGuards,
    );
    test(
      'OklchColor equality, hashCode, and ASCII toString contract',
      _testOklchColorContract,
    );
  });
}

void _testOklchConversionsAndRoundtrip() {
  const Color seed = Color(0xFF3B82F6);
  final OklchColor oklch = OklchEngine.fromColor(seed);

  expect(oklch.l, inInclusiveRange(0.0, 1.0));
  expect(oklch.c, greaterThan(0.0));
  expect(oklch.h, inInclusiveRange(0.0, 360.0));

  final Color roundtrip = OklchEngine.toColor(oklch);
  expect(roundtrip.r, closeTo(seed.r, 0.02));
  expect(roundtrip.g, closeTo(seed.g, 0.02));
  expect(roundtrip.b, closeTo(seed.b, 0.02));

  final double dampedC = OklchEngine.dampChroma(oklch.c, 0.05);
  expect(dampedC, lessThan(oklch.c));
}

void _testGamutMapPreservesHue() {
  const List<OklchColor> vividColors = <OklchColor>[
    OklchColor(0.7, 0.35, 30.0), // vivid red-orange
    OklchColor(0.7, 0.35, 150.0), // vivid green
    OklchColor(0.5, 0.35, 270.0), // vivid blue-purple
    OklchColor(0.85, 0.30, 90.0), // vivid yellow
  ];

  for (final OklchColor oklch in vividColors) {
    final Color mapped = OklchEngine.gamutMap(oklch);
    final OklchColor roundtrip = OklchEngine.fromColor(mapped);

    double hueDiff = (roundtrip.h - oklch.h).abs();
    if (hueDiff > 180.0) hueDiff = 360.0 - hueDiff;
    expect(
      hueDiff,
      lessThan(2.0),
      reason:
          'Hue drifted ${hueDiff.toStringAsFixed(2)} deg for '
          'OKLCH(${oklch.l}, ${oklch.c}, ${oklch.h})',
    );
    expect(
      roundtrip.l,
      closeTo(oklch.l, 0.02),
      reason: 'Lightness drifted for OKLCH(${oklch.l}, ${oklch.c}, ${oklch.h})',
    );
  }
}

void _testGamutMapInGamutIdentity() {
  const List<Color> inGamutColors = <Color>[
    Color(0xFF3B82F6), // blue
    Color(0xFFEF4444), // red
    Color(0xFF22C55E), // green
    Color(0xFFF59E0B), // amber
    Color(0xFF000000), // black
    Color(0xFFFFFFFF), // white
    Color(0xFF808080), // mid gray
  ];

  for (final Color color in inGamutColors) {
    final OklchColor oklch = OklchEngine.fromColor(color);
    final Color gamutMapped = OklchEngine.gamutMap(oklch);
    final Color rawMapped = OklchEngine.toRawColor(oklch);

    expect(gamutMapped.r, closeTo(rawMapped.r, 0.005));
    expect(gamutMapped.g, closeTo(rawMapped.g, 0.005));
    expect(gamutMapped.b, closeTo(rawMapped.b, 0.005));
  }
}

void _testToColorUsesGamutMap() {
  const OklchColor outOfGamut = OklchColor(0.7, 0.40, 150.0);
  final Color viaToColor = OklchEngine.toColor(outOfGamut);
  final Color viaGamutMap = OklchEngine.gamutMap(outOfGamut);

  expect(viaToColor.r, equals(viaGamutMap.r));
  expect(viaToColor.g, equals(viaGamutMap.g));
  expect(viaToColor.b, equals(viaGamutMap.b));
}

void _testToRawColorClamping() {
  const OklchColor oklch = OklchColor(0.7, 0.35, 150.0);
  final Color raw = OklchEngine.toRawColor(oklch);

  expect(raw.r, inInclusiveRange(0.0, 1.0));
  expect(raw.g, inInclusiveRange(0.0, 1.0));
  expect(raw.b, inInclusiveRange(0.0, 1.0));
}

void _testMaxChromaMidLightness() {
  for (double h = 0.0; h < 360.0; h += 30.0) {
    final double maxC = OklchEngine.maxChromaForLH(0.5, h);
    expect(
      maxC,
      greaterThan(0.01),
      reason: 'maxChroma at L=0.5, H=$h should be > 0.01, got $maxC',
    );

    final Color color = OklchEngine.toRawColor(OklchColor(0.5, maxC, h));
    expect(color.r, inInclusiveRange(0.0, 1.0));
    expect(color.g, inInclusiveRange(0.0, 1.0));
    expect(color.b, inInclusiveRange(0.0, 1.0));
  }
}

void _testMaxChromaExtremeLightness() {
  expect(OklchEngine.maxChromaForLH(0.0, 180.0), equals(0.0));
  expect(OklchEngine.maxChromaForLH(1.0, 180.0), equals(0.0));
}

void _testMaxChromaVariesByHue() {
  final double maxYellow = OklchEngine.maxChromaForLH(0.85, 90.0);
  final double maxBlue = OklchEngine.maxChromaForLH(0.85, 265.0);

  expect(
    maxYellow,
    greaterThan(maxBlue),
    reason: 'Yellow should have wider gamut at L=0.85 than blue',
  );
}

void _testDampChromaHueAwareYellow() {
  const double yellowHue = 90.0;
  const double seedChroma = 0.18;
  const double lightTargetL = 0.85;

  final double legacy = OklchEngine.dampChroma(seedChroma, lightTargetL);
  final double hueAware = OklchEngine.dampChromaHueAware(
    seedChroma,
    lightTargetL,
    yellowHue,
  );

  expect(
    hueAware,
    greaterThan(legacy),
    reason:
        'Hue-aware damping should preserve more chroma for yellow lights '
        '(hueAware=$hueAware vs legacy=$legacy)',
  );
}

void _testYellowSeedHueAwareScale() {
  const Color yellowSeed = Color(0xFFF59E0B);
  final JustColorScale scale = JustColorScale.fromSeed(
    yellowSeed,
    engine: .oklch,
  );

  final OklchColor c900Oklch = OklchEngine.fromColor(scale.c900);
  final OklchColor c950Oklch = OklchEngine.fromColor(scale.c950);

  expect(
    c900Oklch.c,
    greaterThan(0.01),
    reason: 'Yellow c900 should be chromatic, not gray (c=${c900Oklch.c})',
  );
  expect(
    c950Oklch.c,
    greaterThan(0.005),
    reason: 'Yellow c950 should retain some warmth (c=${c950Oklch.c})',
  );
}

void _testAnalyticalMaxChromaBoundary() {
  const List<({double h, double l})> testPoints = <({double h, double l})>[
    (l: 0.3, h: 0.0), // dark red
    (l: 0.5, h: 90.0), // mid yellow
    (l: 0.5, h: 180.0), // mid cyan
    (l: 0.5, h: 270.0), // mid blue
    (l: 0.7, h: 30.0), // light orange
    (l: 0.85, h: 90.0), // light yellow
    (l: 0.2, h: 265.0), // dark blue
    (l: 0.6, h: 145.0), // mid green
  ];

  for (final ({double h, double l}) tp in testPoints) {
    _expectGamutBoundaryPoint(tp.l, tp.h);
  }
}

void _testAnalyticalMaxChromaSymmetry() {
  expect(OklchEngine.maxChromaForLH(0.001, 180.0), lessThan(0.01));
  expect(OklchEngine.maxChromaForLH(0.999, 180.0), lessThan(0.01));
}

void _expectGamutBoundaryPoint(double l, double h) {
  final double maxC = OklchEngine.maxChromaForLH(l, h);
  final (double rL, double gL, double bL) = _oklchToLinearRgbForTest(
    l,
    maxC,
    h,
  );
  final bool inGamut =
      rL >= -0.001 &&
      rL <= 1.001 &&
      gL >= -0.001 &&
      gL <= 1.001 &&
      bL >= -0.001 &&
      bL <= 1.001;
  expect(
    inGamut,
    isTrue,
    reason: 'maxChromaForLH($l, $h) = $maxC should be in-gamut',
  );

  if (maxC > 0.001) {
    final (double rO, double gO, double bO) = _oklchToLinearRgbForTest(
      l,
      maxC + 0.01,
      h,
    );
    final bool outOfGamut =
        rO < -0.001 ||
        rO > 1.001 ||
        gO < -0.001 ||
        gO > 1.001 ||
        bO < -0.001 ||
        bO > 1.001;
    expect(
      outOfGamut,
      isTrue,
      reason: 'maxChroma + 0.01 at L=$l, H=$h should be out-of-gamut',
    );
  }
}

/// Test helper: replicates OklchEngine._oklchToLinearRgb for boundary testing.
(double, double, double) _oklchToLinearRgbForTest(
  double L,
  double C,
  double H,
) {
  final double hRad = H * (math.pi / 180.0);
  final double labA = C * math.cos(hRad);
  final double labB = C * math.sin(hRad);

  final double lCap = L + 0.3963377774 * labA + 0.2158037573 * labB;
  final double mCap = L - 0.1055613458 * labA - 0.0638541728 * labB;
  final double sCap = L - 0.0894841775 * labA - 1.2914855480 * labB;

  final double l = lCap * lCap * lCap;
  final double m = mCap * mCap * mCap;
  final double s = sCap * sCap * sCap;

  return (
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  );
}

void _testNearBlackGamutSolver() {
  final double maxC = OklchEngine.maxChromaForLH(0.001, 338.0);
  expect(maxC, closeTo(0.000438, 1e-5));

  final Color mapped = OklchEngine.gamutMap(const OklchColor(0.001, 0.35, 338));
  expect(mapped.r, lessThan(0.02));
  expect(mapped.g, lessThan(0.02));
  expect(mapped.b, lessThan(0.02));
}

void _testMaxChromaGridInGamut() {
  const List<double> lightnesses = <double>[
    1e-5,
    5e-5,
    1e-4,
    5e-4,
    1e-3,
    5e-3,
    0.01,
    0.05,
    0.1,
    0.25,
    0.5,
    0.75,
    0.9,
    0.95,
    0.99,
    0.999,
    0.9999,
    1.0,
  ];
  for (final double l in lightnesses) {
    for (int h = 0; h < 360; h++) {
      final double maxC = OklchEngine.maxChromaForLH(l, h.toDouble());
      expect(maxC.isFinite, isTrue, reason: 'non-finite at L=$l, H=$h');
      expect(maxC, greaterThanOrEqualTo(0.0), reason: 'negative at L=$l, H=$h');
      final (double rL, double gL, double bL) = _oklchToLinearRgbForTest(
        l,
        maxC,
        h.toDouble(),
      );
      final double overshoot = math.max(
        math.max(math.max(-rL, rL - 1.0), math.max(-gL, gL - 1.0)),
        math.max(-bL, bL - 1.0),
      );
      expect(
        overshoot,
        lessThanOrEqualTo(1e-6),
        reason:
            'overshoot=$overshoot at L=$l, H=$h, maxC=$maxC, rgb=($rL,$gL,$bL)',
      );
    }
  }
}

void _testOklchNonFiniteGuards() {
  const Color a = Color(0xFF112233);
  const Color b = Color(0xFF445566);

  expect(OklchEngine.lerp(a, b, double.nan), equals(a));
  expect(OklchEngine.lerp(a, b, double.negativeInfinity), equals(a));
  expect(OklchEngine.lerp(a, b, double.infinity), equals(b));

  expect(OklchEngine.maxChromaForLH(double.nan, 120.0), equals(0.0));
  expect(OklchEngine.maxChromaForLH(0.5, double.nan), equals(0.0));
  expect(OklchEngine.maxChromaForLH(double.infinity, 120.0), equals(0.0));
  expect(OklchEngine.maxChromaForLH(0.5, double.infinity), equals(0.0));

  for (final OklchColor bad in const <OklchColor>[
    OklchColor(double.nan, 0.1, 120.0),
    OklchColor(0.5, double.nan, 120.0),
    OklchColor(0.5, 0.1, double.nan),
    OklchColor(double.infinity, double.infinity, double.infinity),
    OklchColor(double.negativeInfinity, double.negativeInfinity, -10.0),
  ]) {
    final Color c = OklchEngine.toColor(bad, alpha: double.nan);
    expect(c.r.isFinite, isTrue);
    expect(c.g.isFinite, isTrue);
    expect(c.b.isFinite, isTrue);
    expect(c.a.isFinite, isTrue);
  }

  final OklchColor fromNan = OklchEngine.fromColor(
    const Color.from(alpha: 1.0, red: double.nan, green: 0.5, blue: 0.5),
  );
  expect(fromNan.l.isFinite, isTrue);
  expect(fromNan.c.isFinite, isTrue);
  expect(fromNan.h.isFinite, isTrue);
}

void _testOklchColorContract() {
  const OklchColor zero = OklchColor(0.5, 0.0, 0.0);
  const OklchColor negZero = OklchColor(0.5, -0.0, -0.0);
  const OklchColor wrap360 = OklchColor(0.5, 0.0, 360.0);
  const OklchColor hueNeg10 = OklchColor(0.5, 0.1, -10.0);
  const OklchColor hue350 = OklchColor(0.5, 0.1, 350.0);
  const OklchColor closeButDistinct = OklchColor(0.5 + 5e-7, 0.0, 0.0);

  expect(zero, equals(negZero));
  expect(zero.hashCode, equals(negZero.hashCode));
  expect(zero, equals(wrap360));
  expect(zero.hashCode, equals(wrap360.hashCode));
  expect(hueNeg10, equals(hue350));
  expect(hueNeg10.hashCode, equals(hue350.hashCode));
  expect(zero == closeButDistinct, isFalse);

  final String s = const OklchColor(0.5, 0.1, 120.5).toString();
  expect(s.codeUnits.every((int unit) => unit <= 127), isTrue);
}
