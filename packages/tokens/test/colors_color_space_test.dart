import 'dart:math' as math;
import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('OKLCH Interpolation & Premultiplied Alpha', _registerOklchLerpTests);
  group('HSLuv Engine & Interpolation Validation', _registerHsluvTests);
}

void _registerOklchLerpTests() {
  test(
    'OklchEngine.lerp avoids dead gray zone between blue and yellow',
    _testOklchLerpNoDeadGray,
  );
  test(
    'OklchEngine.lerp edge cases: t=0 returns a, t=1 returns b',
    _testOklchLerpEdges,
  );
  test(
    'OklchEngine.lerp uses shortest-arc hue interpolation',
    _testOklchLerpShortestArc,
  );
  test('OklchEngine.lerp interpolates alpha correctly', _testOklchLerpAlpha);
  test(
    'Color.lerpToOklch extension works identically to OklchEngine.lerp',
    _testColorLerpToOklchExtension,
  );
  test('OklchColorTween produces correct interpolation', _testOklchColorTween);
  test(
    'premultiplied alpha lerp: no halo during fade-out',
    _testOklchPremultipliedAlphaFade,
  );
  test(
    'premultiplied alpha lerp: fully transparent returns transparent',
    _testOklchFullyTransparentLerp,
  );
  test(
    'lerp achromatic hue handling: gray to color uses color hue',
    _testOklchAchromaticHue,
  );
}

void _registerHsluvTests() {
  test(
    'HSLuv engine handles conversions, roundtrips, and max chroma',
    _testHsluvConversions,
  );
  test(
    'HSLuv engine high-precision roundtrip with D65 illuminant',
    _testHsluvD65Roundtrip,
  );
  test(
    'HSLuv maxChromaForLH returns strictly 0 at extreme lightness boundaries',
    _testHsluvMaxChromaExtremeLightness,
  );
  test(
    'HSLuv maxChromaForLH returns positive finite chroma for mid-lightness',
    _testHsluvMaxChromaMidLightness,
  );
  test(
    'HsluvEngine.lerp edge cases: t=0 returns a, t=1 returns b',
    _testHsluvLerpEdges,
  );
  test(
    'HsluvEngine.lerp produces smooth midpoint without wibbly-wobbly jumps',
    _testHsluvLerpSmoothMidpoint,
  );
  test(
    'HsluvEngine.lerp premultiplied alpha: no halo during fade-out',
    _testHsluvPremultipliedAlphaFade,
  );
  test(
    'HsluvEngine.lerp fully transparent returns transparent',
    _testHsluvFullyTransparentLerp,
  );
  test(
    'Color.lerpToHsluv extension works identically to HsluvEngine.lerp',
    _testColorLerpToHsluvExtension,
  );
  test('HsluvColorTween produces correct interpolation', _testHsluvColorTween);
}

void _testOklchLerpNoDeadGray() {
  const Color blue = Color(0xFF2563EB);
  const Color yellow = Color(0xFFFBBF24);

  final Color midpoint = OklchEngine.lerp(blue, yellow, 0.5);
  final OklchColor midOklch = OklchEngine.fromColor(midpoint);

  expect(
    midOklch.c,
    greaterThan(0.05),
    reason:
        'OKLCH lerp midpoint between blue and yellow should be vibrant, '
        'not gray (c=${midOklch.c})',
  );
}

void _testOklchLerpEdges() {
  const Color a = Color(0xFFFF0000);
  const Color b = Color(0xFF0000FF);

  final Color atZero = OklchEngine.lerp(a, b, 0.0);
  final Color atOne = OklchEngine.lerp(a, b, 1.0);

  expect(atZero.r, equals(a.r));
  expect(atZero.g, equals(a.g));
  expect(atZero.b, equals(a.b));

  expect(atOne.r, equals(b.r));
  expect(atOne.g, equals(b.g));
  expect(atOne.b, equals(b.b));
}

void _testOklchLerpShortestArc() {
  // Red (H ~ 29 deg) to Magenta (H ~ 328 deg): shortest arc passes 0/360.
  const Color red = Color(0xFFFF0000);
  const Color magenta = Color(0xFFFF00FF);

  final OklchColor redOklch = OklchEngine.fromColor(red);
  final OklchColor magentaOklch = OklchEngine.fromColor(magenta);

  final Color midpoint = OklchEngine.lerp(red, magenta, 0.5);
  final OklchColor midOklch = OklchEngine.fromColor(midpoint);

  final bool isNearZero = midOklch.h < 40.0 || midOklch.h > 320.0;
  expect(
    isNearZero,
    isTrue,
    reason:
        'Shortest-arc hue interpolation: expected hue near 0/360 deg, '
        'got ${midOklch.h} deg (red=${redOklch.h}, magenta=${magentaOklch.h})',
  );
}

void _testOklchLerpAlpha() {
  final Color a = const Color(0xFFFF0000).withValues(alpha: 0.2);
  final Color b = const Color(0xFF0000FF).withValues(alpha: 0.8);

  final Color mid = OklchEngine.lerp(a, b, 0.5);
  expect(mid.a, closeTo(0.5, 0.01));
}

void _testColorLerpToOklchExtension() {
  const Color a = Color(0xFF3B82F6);
  const Color b = Color(0xFFF59E0B);

  final Color viaStatic = OklchEngine.lerp(a, b, 0.5);
  final Color viaExtension = a.lerpToOklch(b, 0.5);

  expect(viaExtension.r, equals(viaStatic.r));
  expect(viaExtension.g, equals(viaStatic.g));
  expect(viaExtension.b, equals(viaStatic.b));
}

void _testOklchColorTween() {
  final OklchColorTween tween = OklchColorTween(
    begin: const Color(0xFF2563EB),
    end: const Color(0xFFFBBF24),
  );

  final Color atZero = tween.transform(0.0);
  final Color atMid = tween.transform(0.5);
  final Color atOne = tween.transform(1.0);

  expect(atZero.r, closeTo(const Color(0xFF2563EB).r, 0.01));
  expect(atOne.r, closeTo(const Color(0xFFFBBF24).r, 0.01));

  final OklchColor midOklch = OklchEngine.fromColor(atMid);
  expect(midOklch.c, greaterThan(0.05));
}

void _testOklchPremultipliedAlphaFade() {
  const Color opaque = Color(0xFF00BCD4);
  final Color transparent = const Color(0xFF00BCD4).withValues(alpha: 0.0);

  for (double t = 0.1; t < 1.0; t += 0.1) {
    final Color mid = OklchEngine.lerp(opaque, transparent, t);
    final OklchColor midOklch = OklchEngine.fromColor(mid);

    if (mid.a > 0.1) {
      final OklchColor opaqueOklch = OklchEngine.fromColor(opaque);
      expect(
        midOklch.l,
        closeTo(opaqueOklch.l, 0.15),
        reason:
            'At t=$t, lightness should not drift during fade-out '
            '(expected ~${opaqueOklch.l}, got ${midOklch.l})',
      );
    }
  }
}

void _testOklchFullyTransparentLerp() {
  final Color a = const Color(0xFFFF0000).withValues(alpha: 0.0);
  final Color b = const Color(0xFF0000FF).withValues(alpha: 0.0);

  final Color mid = OklchEngine.lerp(a, b, 0.5);
  expect(mid.a, closeTo(0.0, 0.01));
}

void _testOklchAchromaticHue() {
  const Color gray = Color(0xFF808080); // achromatic, c ~ 0
  const Color blue = Color(0xFF2563EB); // chromatic

  final Color mid = OklchEngine.lerp(gray, blue, 0.5);
  final OklchColor midOklch = OklchEngine.fromColor(mid);
  final OklchColor blueOklch = OklchEngine.fromColor(blue);

  if (midOklch.c > 0.01) {
    double hueDiff = (midOklch.h - blueOklch.h).abs();
    if (hueDiff > 180.0) hueDiff = 360.0 - hueDiff;
    expect(
      hueDiff,
      lessThan(15.0),
      reason:
          'Gray-to-blue midpoint hue should follow blue hue '
          '(mid=${midOklch.h} deg, blue=${blueOklch.h} deg)',
    );
  }
}

void _testHsluvConversions() {
  const Color seed = Color(0xFF3B82F6);
  final HsluvColor hsluv = HsluvEngine.fromColor(seed);

  expect(hsluv.l, inInclusiveRange(0.0, 100.0));
  expect(hsluv.s, inInclusiveRange(0.0, 100.0));
  expect(hsluv.h, inInclusiveRange(0.0, 360.0));

  final Color roundtrip = HsluvEngine.toColor(hsluv);
  expect(roundtrip.r, closeTo(seed.r, 0.02));
  expect(roundtrip.g, closeTo(seed.g, 0.02));
  expect(roundtrip.b, closeTo(seed.b, 0.02));
}

void _testHsluvD65Roundtrip() {
  const List<Color> testColors = <Color>[
    Color(0xFF3B82F6), // blue
    Color(0xFFEF4444), // red
    Color(0xFF22C55E), // green
    Color(0xFFF59E0B), // amber
    Color(0xFF8B5CF6), // purple
    Color(0xFFEC4899), // pink
    Color(0xFF14B8A6), // teal
    Color(0xFF000000), // black
    Color(0xFFFFFFFF), // white
  ];

  for (final Color color in testColors) {
    final HsluvColor hsluv = HsluvEngine.fromColor(color);
    expect(hsluv.l, inInclusiveRange(0.0, 100.0));
    expect(hsluv.s, inInclusiveRange(0.0, 100.0));
    expect(hsluv.h, inInclusiveRange(0.0, 360.0));

    final Color roundtrip = HsluvEngine.toColor(hsluv);
    expect(roundtrip.r, closeTo(color.r, 0.02));
    expect(roundtrip.g, closeTo(color.g, 0.02));
    expect(roundtrip.b, closeTo(color.b, 0.02));
  }
}

void _testHsluvMaxChromaExtremeLightness() {
  for (double h = 0.0; h < 360.0; h += 45.0) {
    expect(HsluvEngine.maxChromaForLH(0.0, h), equals(0.0));
    expect(HsluvEngine.maxChromaForLH(1e-7, h), equals(0.0));
    expect(HsluvEngine.maxChromaForLH(100.0, h), equals(0.0));
    expect(HsluvEngine.maxChromaForLH(99.9999999, h), equals(0.0));
  }
}

void _testHsluvMaxChromaMidLightness() {
  for (double h = 0.0; h < 360.0; h += 30.0) {
    final double maxC = HsluvEngine.maxChromaForLH(50.0, h);
    expect(maxC, greaterThan(1.0));
    expect(maxC.isFinite, isTrue);
  }
}

void _testHsluvLerpEdges() {
  const Color a = Color(0xFFFF0000);
  const Color b = Color(0xFF0000FF);

  final Color atZero = HsluvEngine.lerp(a, b, 0.0);
  final Color atOne = HsluvEngine.lerp(a, b, 1.0);

  expect(atZero.r, equals(a.r));
  expect(atZero.g, equals(a.g));
  expect(atZero.b, equals(a.b));

  expect(atOne.r, equals(b.r));
  expect(atOne.g, equals(b.g));
  expect(atOne.b, equals(b.b));
}

void _testHsluvLerpSmoothMidpoint() {
  const Color blue = Color(0xFF2563EB);
  const Color yellow = Color(0xFFFBBF24);

  final Color midpoint = HsluvEngine.lerp(blue, yellow, 0.5);

  expect(midpoint.r, inInclusiveRange(0.0, 1.0));
  expect(midpoint.g, inInclusiveRange(0.0, 1.0));
  expect(midpoint.b, inInclusiveRange(0.0, 1.0));

  final HsluvColor luvBlue = HsluvEngine.fromColor(blue);
  final HsluvColor luvYellow = HsluvEngine.fromColor(yellow);
  final HsluvColor luvMid = HsluvEngine.fromColor(midpoint);

  final double minL = math.min(luvBlue.l, luvYellow.l);
  final double maxL = math.max(luvBlue.l, luvYellow.l);
  expect(luvMid.l, inInclusiveRange(minL - 5.0, maxL + 5.0));
}

void _testHsluvPremultipliedAlphaFade() {
  const Color opaque = Color(0xFF00BCD4);
  final Color transparent = const Color(0xFF00BCD4).withValues(alpha: 0.0);

  for (double t = 0.1; t < 1.0; t += 0.1) {
    final Color mid = HsluvEngine.lerp(opaque, transparent, t);
    expect(mid.a, closeTo(1.0 - t, 0.02));

    if (mid.a > 0.1) {
      final HsluvColor opaqueHsluv = HsluvEngine.fromColor(opaque);
      final HsluvColor midHsluv = HsluvEngine.fromColor(mid);
      expect(
        midHsluv.l,
        closeTo(opaqueHsluv.l, 10.0),
        reason:
            'At t=$t, lightness should not collapse to dark black/gray during fade-out',
      );
    }
  }
}

void _testHsluvFullyTransparentLerp() {
  final Color a = const Color(0xFFFF0000).withValues(alpha: 0.0);
  final Color b = const Color(0xFF0000FF).withValues(alpha: 0.0);

  final Color mid = HsluvEngine.lerp(a, b, 0.5);
  expect(mid.a, closeTo(0.0, 0.01));
}

void _testColorLerpToHsluvExtension() {
  const Color a = Color(0xFF3B82F6);
  const Color b = Color(0xFFF59E0B);

  final Color viaStatic = HsluvEngine.lerp(a, b, 0.5);
  final Color viaExtension = a.lerpToHsluv(b, 0.5);

  expect(viaExtension.r, equals(viaStatic.r));
  expect(viaExtension.g, equals(viaStatic.g));
  expect(viaExtension.b, equals(viaStatic.b));
  expect(viaExtension.a, equals(viaStatic.a));
}

void _testHsluvColorTween() {
  final HsluvColorTween tween = HsluvColorTween(
    begin: const Color(0xFF2563EB),
    end: const Color(0xFFFBBF24),
  );

  final Color atZero = tween.transform(0.0);
  final Color atMid = tween.transform(0.5);
  final Color atOne = tween.transform(1.0);

  expect(atZero.r, closeTo(const Color(0xFF2563EB).r, 0.01));
  expect(atOne.r, closeTo(const Color(0xFFFBBF24).r, 0.01));
  expect(atMid.r, inInclusiveRange(0.0, 1.0));
  expect(atMid.g, inInclusiveRange(0.0, 1.0));
  expect(atMid.b, inInclusiveRange(0.0, 1.0));
}
