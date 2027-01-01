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
    test(
      'contrastRatioWith composites translucent foreground and enforces exact WCAG thresholds',
      _testTranslucentAndThresholdContrast,
    );
    test(
      'adjustLightnessForContrast uses WCAG crossover 0.17913 and preserves alpha',
      _testAdjustLightnessCrossoverAndAlpha,
    );
    test(
      'JustColorScale.fromSeed preserves alpha and stays monotonic for extreme and achromatic seeds',
      _testColorScaleExtremeSeedsAndAlpha,
    );
    test(
      'JustColorScale equality, hashCode, copyWith, lerp, and toString work',
      _testColorScaleValueMethods,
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

void _testTranslucentAndThresholdContrast() {
  const Color bg = Color(0xFFFFFFFF);
  final Color fg = const Color(0xFF000000).withValues(alpha: 0.5);
  final Color composited = Color.alphaBlend(fg, bg);

  expect(
    fg.contrastRatioWith(bg),
    closeTo(composited.contrastRatioWith(bg), 1e-9),
  );
  // 50% black over white is ~3.98:1 (passes AA large, fails AA normal).
  expect(fg.isAccessibleWith(bg, isLargeText: true), isTrue);
  expect(fg.isAccessibleWith(bg, isLargeText: false), isFalse);

  // Fully transparent foreground blended over bg matches bg (1.0:1).
  final Color transparent = const Color(0xFF000000).withValues(alpha: 0.0);
  expect(transparent.contrastRatioWith(bg), closeTo(1.0, 1e-9));

  // Near exact 3.0, 4.5, and 7.0 thresholds against white.
  // #949494 (~3.03:1) passes AA large; #959595 (~2.99:1) fails AA large.
  expect(
    const Color(0xFF949494).isAccessibleWith(bg, isLargeText: true),
    isTrue,
  );
  expect(
    const Color(0xFF959595).isAccessibleWith(bg, isLargeText: true),
    isFalse,
  );
  // #767676 (~4.54:1) passes AA normal / AAA large; #777777 (~4.48:1) fails.
  expect(const Color(0xFF767676).isAccessibleWith(bg), isTrue);
  expect(
    const Color(0xFF767676).isAccessibleAaaWith(bg, largeText: true),
    isTrue,
  );
  expect(const Color(0xFF777777).isAccessibleWith(bg), isFalse);
  expect(
    const Color(0xFF777777).isAccessibleAaaWith(bg, largeText: true),
    isFalse,
  );
  // #595959 (~7.00:1) passes AAA normal; #5A5A5A (~6.88:1) fails.
  expect(const Color(0xFF595959).isAccessibleAaaWith(bg), isTrue);
  expect(const Color(0xFF5A5A5A).isAccessibleAaaWith(bg), isFalse);
}

void _testAdjustLightnessCrossoverAndAlpha() {
  // Luminances in [0.18, 0.49] are above 0.17913, so darkening gives higher contrast.
  const List<Color> midLightBgs = <Color>[
    Color(0xFF767676), // ~0.181
    Color(0xFF999999), // ~0.319
    Color(0xFFB8B8B8), // ~0.482
  ];
  for (final Color bg in midLightBgs) {
    final Color adjusted = bg.adjustLightnessForContrast(
      background: bg,
      targetRatio: 4.5,
      engine: .oklch,
    );
    expect(
      adjusted.computeLuminance(),
      lessThan(bg.computeLuminance()),
      reason: 'expected darker ink on bg=$bg (L=${bg.computeLuminance()})',
    );
    expect(adjusted.contrastRatioWith(bg), greaterThanOrEqualTo(4.5));
  }

  // Translucent reachable input keeps original alpha.
  final Color translucent = const Color(0xFF94A3B8).withValues(alpha: 0.9);
  final Color adjustedTranslucent = translucent.adjustLightnessForContrast(
    background: const Color(0xFFFFFFFF),
    targetRatio: 4.5,
    engine: .oklch,
  );
  expect(adjustedTranslucent.a, closeTo(0.9, 1e-6));
  expect(
    adjustedTranslucent.contrastRatioWith(const Color(0xFFFFFFFF)),
    greaterThanOrEqualTo(4.5),
  );

  // Unreachable target ratio returns original color untouched.
  const Color unreachableFg = Color(0xFF808080);
  expect(
    unreachableFg.adjustLightnessForContrast(
      background: const Color(0xFF808080),
      targetRatio: 10.0,
    ),
    equals(unreachableFg),
  );
}

void _testColorScaleExtremeSeedsAndAlpha() {
  final Color translucentSeed = const Color(0xFF3B82F6).withValues(alpha: 0.6);
  for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
    final JustColorScale alphaScale = JustColorScale.fromSeed(
      translucentSeed,
      engine: engine,
    );
    for (final Color shade in <Color>[
      alphaScale.c50,
      alphaScale.c100,
      alphaScale.c200,
      alphaScale.c300,
      alphaScale.c400,
      alphaScale.c500,
      alphaScale.c600,
      alphaScale.c700,
      alphaScale.c800,
      alphaScale.c900,
      alphaScale.c950,
    ]) {
      expect(shade.a, closeTo(0.6, 1e-6), reason: 'alpha dropped in $engine');
    }

    for (final Color seed in const <Color>[
      Color(0xFFFCFCFC), // seedL > 0.96
      Color(0xFF0A0A0A), // seedL < 0.06
      Color(0xFF808080), // achromatic gray
      Color(0xFF000000), // pure black
      Color(0xFFFFFFFF), // pure white
    ]) {
      final JustColorScale scale = JustColorScale.fromSeed(
        seed,
        engine: engine,
      );
      final List<Color> steps = <Color>[
        scale.c50,
        scale.c100,
        scale.c200,
        scale.c300,
        scale.c400,
        scale.c500,
        scale.c600,
        scale.c700,
        scale.c800,
        scale.c900,
        scale.c950,
      ];
      for (int i = 0; i < steps.length - 1; i++) {
        expect(
          steps[i].computeLuminance(),
          greaterThanOrEqualTo(steps[i + 1].computeLuminance() - 1e-6),
          reason:
              'non-monotonic step $i->$i+1 for seed=$seed engine=$engine '
              '(${steps[i]} vs ${steps[i + 1]})',
        );
      }
      if (seed == const Color(0xFFFCFCFC)) {
        expect(
          scale.c50.computeLuminance(),
          greaterThan(scale.c500.computeLuminance()),
        );
      }
      if (seed == const Color(0xFF0A0A0A)) {
        expect(
          scale.c950.computeLuminance(),
          lessThan(scale.c500.computeLuminance()),
        );
      }
      if (seed == const Color(0xFF808080)) {
        for (final Color step in steps) {
          expect(step.r, closeTo(step.g, 0.01));
          expect(step.g, closeTo(step.b, 0.01));
        }
      }
    }
  }
}

void _testColorScaleValueMethods() {
  final JustColorScale a = JustColorScale.fromSeed(const Color(0xFF2563EB));
  final JustColorScale aCopy = a.copyWith();
  final JustColorScale b = JustColorScale.fromSeed(const Color(0xFFF59E0B));

  expect(aCopy, equals(a));
  expect(aCopy.hashCode, equals(a.hashCode));
  expect(a == b, isFalse);

  final JustColorScale modified = a.copyWith(c500: const Color(0xFF112233));
  expect(modified.c500, equals(const Color(0xFF112233)));
  expect(modified.c50, equals(a.c50));
  expect(modified == a, isFalse);

  for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
    expect(JustColorScale.lerp(a, b, 0.0, engine: engine), equals(a));
    expect(JustColorScale.lerp(a, b, double.nan, engine: engine), equals(a));
    expect(JustColorScale.lerp(a, b, 1.0, engine: engine), equals(b));
    final JustColorScale mid = JustColorScale.lerp(a, b, 0.5, engine: engine);
    expect(mid == a, isFalse);
    expect(mid == b, isFalse);
  }

  final String s = a.toString();
  expect(s, contains('JustColorScale('));
  expect(s.codeUnits.every((int unit) => unit <= 127), isTrue);
}
