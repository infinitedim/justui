import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Accessibility Contrast & Dynamic Scaling Validation', () {
    test(
      'Contrast ratio calculation and WCAG AA/AAA compliance',
      _testContrastCompliance,
    );
    test(
      'JustColorScale generates complete 11-step scale from seed across engines',
      _testColorScaleFromSeed,
    );
    test(
      'Yellow seed scale does not produce grayish dark shades in OKLCH',
      _testYellowSeedScaleOklch,
    );
    test(
      'adjustLightnessForContrast covers early return and dark/light background branches across engines',
      _testAdjustLightnessForContrast,
    );
    test(
      'JustDynamicSurfaces.generateDarkSurface produces dark tinted surfaces across engines',
      _testGenerateDarkSurface,
    );
  });
}

void _testContrastCompliance() {
  // ignore: deprecated_member_use_from_same_package // Tests deprecated black constant contrast.
  const Color black = JustColors.black;
  // ignore: deprecated_member_use_from_same_package // Tests deprecated white constant contrast.
  const Color white = JustColors.white;

  expect(black.contrastRatioWith(white), closeTo(21.0, 0.01));
  expect(white.contrastRatioWith(black), closeTo(21.0, 0.01));
  expect(black.contrastRatioWith(black), closeTo(1.0, 0.01));

  expect(black.isAccessibleWith(white, isLargeText: false), isTrue);
  expect(black.isAccessibleWith(white, isLargeText: true), isTrue);
  expect(black.isAccessibleAaaWith(white), isTrue);
  expect(black.isAccessibleAaaWith(white, largeText: true), isTrue);

  const Color lowContrastText = Color(0xFFCCCCCC);
  expect(lowContrastText.isAccessibleWith(white, isLargeText: false), isFalse);
  expect(lowContrastText.isAccessibleAaaWith(white), isFalse);
  expect(lowContrastText.isAccessibleAaaWith(white, largeText: true), isFalse);

  // ~5.74:1 on white: passes AA normal and AAA large (>= 4.5), fails AAA normal (< 7.0).
  const Color midContrastText = Color(0xFF666666);
  expect(midContrastText.isAccessibleWith(white), isTrue);
  expect(midContrastText.isAccessibleAaaWith(white), isFalse);
  expect(midContrastText.isAccessibleAaaWith(white, largeText: true), isTrue);
}

void _testColorScaleFromSeed() {
  const Color seed = Color(0xFF3B82F6);

  for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
    final JustColorScale scale = JustColorScale.fromSeed(seed, engine: engine);

    expect(scale.c50, isNotNull);
    expect(scale.c100, isNotNull);
    expect(scale.c200, isNotNull);
    expect(scale.c300, isNotNull);
    expect(scale.c400, isNotNull);
    expect(scale.c500, equals(seed)); // Zero-drift guarantee for seed
    expect(scale.c600, isNotNull);
    expect(scale.c700, isNotNull);
    expect(scale.c800, isNotNull);
    expect(scale.c900, isNotNull);
    expect(scale.c950, isNotNull);

    // Monotonic lightness: c50 > c950
    expect(
      scale.c50.computeLuminance(),
      greaterThan(scale.c950.computeLuminance()),
    );
  }
}

void _testYellowSeedScaleOklch() {
  const Color yellowSeed = Color(0xFFF59E0B);
  final JustColorScale scale = JustColorScale.fromSeed(
    yellowSeed,
    engine: .oklch,
  );

  expect(scale.c500, equals(yellowSeed));
  final OklchColor c900Oklch = OklchEngine.fromColor(scale.c900);
  expect(c900Oklch.c, greaterThan(0.005));
}

void _testAdjustLightnessForContrast() {
  const Color lightBg = Color(0xFFFFFFFF);
  const Color darkBg = Color(0xFF000000);
  const Color sufficientText = Color(0xFF000000);
  const Color lowContrastGrey = Color(0xFF94A3B8);

  for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
    expect(
      sufficientText.adjustLightnessForContrast(
        background: lightBg,
        targetRatio: 4.5,
        engine: engine,
      ),
      equals(sufficientText),
    );

    final Color darkerResult = lowContrastGrey.adjustLightnessForContrast(
      background: lightBg,
      targetRatio: 4.5,
      engine: engine,
    );
    expect(darkerResult.contrastRatioWith(lightBg), greaterThanOrEqualTo(4.5));

    final Color lighterResult = lowContrastGrey.adjustLightnessForContrast(
      background: darkBg,
      targetRatio: 4.5,
      engine: engine,
    );
    expect(lighterResult.contrastRatioWith(darkBg), greaterThanOrEqualTo(4.5));
  }
}

void _testGenerateDarkSurface() {
  const Color seed = Color(0xFF3B82F6);

  for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
    final Color darkSurface = JustDynamicSurfaces.generateDarkSurface(
      seed,
      lightness: 0.05,
      engine: engine,
    );

    expect(darkSurface.computeLuminance(), lessThan(0.05));
  }
}
