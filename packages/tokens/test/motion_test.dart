import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Duration & Curve Tokens Validation', () {
    test('Duration static constants are positive', () {
      expect(JustDuration.instant.inMilliseconds, equals(50));
      expect(JustDuration.fast.inMilliseconds, equals(150));
      expect(JustDuration.normal.inMilliseconds, equals(250));
      expect(JustDuration.slow.inMilliseconds, equals(400));
      expect(JustDuration.slower.inMilliseconds, equals(600));
    });

    test('JustDuration.scaleForDistance handles zero, negative, default speed, mid, and max clamped distances', () {
      expect(
        JustDuration.scaleForDistance(
          0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(
          -100.0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(JustDuration.fast),
      );
      // Default speedPixelsPerMs = 1.5
      expect(
        JustDuration.scaleForDistance(
          150.0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(
          300.0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(const Duration(milliseconds: 200)),
      );
      expect(
        JustDuration.scaleForDistance(
          600.0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(
          2000.0,
          min: JustDuration.fast,
          max: JustDuration.slow,
        ),
        equals(JustDuration.slow),
      );
    });

    test('JustDuration.scaleForDistance handles non-finite inputs, invalid speeds, and inverted bounds', () {
      expect(
        JustDuration.scaleForDistance(double.nan),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(double.negativeInfinity),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(double.infinity),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(
          double.infinity,
          speedPixelsPerMs: double.infinity,
        ),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(double.nan, speedPixelsPerMs: 0),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(300.0, speedPixelsPerMs: 0),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(300.0, speedPixelsPerMs: -1.5),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(300.0, speedPixelsPerMs: double.nan),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(
          300.0,
          speedPixelsPerMs: double.negativeInfinity,
        ),
        equals(JustDuration.slow),
      );
      expect(
        JustDuration.scaleForDistance(300.0, speedPixelsPerMs: double.infinity),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(1e308, speedPixelsPerMs: 1e-10),
        equals(JustDuration.slow),
      );

      // Inverted bounds (min > max) are swapped safely.
      expect(
        JustDuration.scaleForDistance(
          0.0,
          min: JustDuration.slow,
          max: JustDuration.fast,
        ),
        equals(JustDuration.fast),
      );
      expect(
        JustDuration.scaleForDistance(
          300.0,
          min: JustDuration.slow,
          max: JustDuration.fast,
        ),
        equals(const Duration(milliseconds: 200)),
      );
      expect(
        JustDuration.scaleForDistance(
          2000.0,
          min: JustDuration.slow,
          max: JustDuration.fast,
        ),
        equals(JustDuration.slow),
      );
    });

    test('Curves are non-null', () {
      expect(JustCurves.default_, isNotNull);
      expect(JustCurves.enter, isNotNull);
      expect(JustCurves.exit, isNotNull);
      expect(JustCurves.spring, isNotNull);
    });

    test('JustSpring physics constants are valid', () {
      expect(JustSpring.snappy.stiffness, equals(400.0));
      expect(JustSpring.smooth.stiffness, equals(220.0));
      expect(JustSpring.expressive.stiffness, equals(180.0));
    });
  });

  group('JustMotionProfile Validation', () {
    testWidgets('JustMotionProfile resolution, equality, and hashCode', (
      WidgetTester tester,
    ) async {
      const JustMotionProfile std = JustMotionProfile.standard;
      const JustMotionProfile exp = JustMotionProfile.expressive;
      const JustMotionProfile red = JustMotionProfile.reduced;

      expect(std == std, isTrue);
      expect(std == JustMotionProfile.standard, isTrue);
      expect(std.hashCode, equals(JustMotionProfile.standard.hashCode));

      expect(std == exp, isFalse);
      expect(std == Object(), isFalse);

      expect(red.instant, equals(Duration.zero));
      expect(red.fast, equals(Duration.zero));
      expect(red.normal, equals(Duration.zero));
      expect(red.slow, equals(Duration.zero));
      expect(red.slower, equals(Duration.zero));

      // Test all operator == property inequality branches
      JustMotionProfile createVariant({
        Duration? instant,
        Duration? fast,
        Duration? normal,
        Duration? slow,
        Duration? slower,
        Curve? defaultCurve,
        Curve? enter,
        Curve? exit,
        Curve? spring,
        Curve? sharp,
        SpringDescription? springPhysics,
      }) {
        return JustMotionProfile(
          instant: instant ?? std.instant,
          fast: fast ?? std.fast,
          normal: normal ?? std.normal,
          slow: slow ?? std.slow,
          slower: slower ?? std.slower,
          defaultCurve: defaultCurve ?? std.defaultCurve,
          enter: enter ?? std.enter,
          exit: exit ?? std.exit,
          spring: spring ?? std.spring,
          sharp: sharp ?? std.sharp,
          springPhysics: springPhysics ?? std.springPhysics,
        );
      }

      const Duration diffDuration = Duration(milliseconds: 999);
      const Curve diffCurve = Curves.bounceIn;
      const SpringDescription diffPhysics = SpringDescription(
        mass: 2.0,
        stiffness: 200,
        damping: 20,
      );

      expect(std == createVariant(instant: diffDuration), isFalse);
      expect(std == createVariant(fast: diffDuration), isFalse);
      expect(std == createVariant(normal: diffDuration), isFalse);
      expect(std == createVariant(slow: diffDuration), isFalse);
      expect(std == createVariant(slower: diffDuration), isFalse);
      expect(std == createVariant(defaultCurve: diffCurve), isFalse);
      expect(std == createVariant(enter: diffCurve), isFalse);
      expect(std == createVariant(exit: diffCurve), isFalse);
      expect(std == createVariant(spring: diffCurve), isFalse);
      expect(std == createVariant(sharp: diffCurve), isFalse);
      expect(std == createVariant(springPhysics: diffPhysics), isFalse);

      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: false),
          child: Builder(
            builder: (BuildContext context) {
              final JustMotionProfile resolved = std.resolve(context);
              expect(resolved.normal, equals(JustDuration.normal));
              return const SizedBox.shrink();
            },
          ),
        ),
      );

      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: Builder(
            builder: (BuildContext context) {
              final JustMotionProfile resolved = std.resolve(context);
              expect(resolved.normal, equals(Duration.zero));
              return const SizedBox.shrink();
            },
          ),
        ),
      );
    });

    test(
      'compact, neobrutalism, and reduced profiles expose expected values',
      () {
        const JustMotionProfile compact = JustMotionProfile.compact;
        expect(compact.instant, equals(JustDuration.instant));
        expect(compact.fast, equals(const Duration(milliseconds: 100)));
        expect(compact.normal, equals(const Duration(milliseconds: 180)));
        expect(compact.slow, equals(const Duration(milliseconds: 300)));
        expect(compact.slower, equals(const Duration(milliseconds: 450)));
        expect(compact.defaultCurve, equals(Curves.easeOutQuad));
        expect(compact.enter, equals(Curves.easeOutCubic));
        expect(compact.exit, equals(Curves.easeInCubic));
        expect(compact.spring, equals(Curves.easeOutBack));
        expect(compact.sharp, equals(JustCurves.sharp));
        expect(compact.springPhysics, equals(JustSpring.snappy));

        const JustMotionProfile neo = JustMotionProfile.neobrutalism;
        expect(neo.instant, equals(const Duration(milliseconds: 40)));
        expect(neo.fast, equals(const Duration(milliseconds: 100)));
        expect(neo.normal, equals(const Duration(milliseconds: 150)));
        expect(neo.slow, equals(const Duration(milliseconds: 250)));
        expect(neo.slower, equals(const Duration(milliseconds: 400)));
        expect(neo.defaultCurve, equals(Curves.linear));
        expect(neo.enter, equals(Curves.easeOutQuad));
        expect(neo.exit, equals(Curves.easeInQuad));
        expect(neo.spring, equals(Curves.easeOutBack));
        expect(neo.sharp, equals(Curves.linear));
        expect(
          neo.springPhysics,
          equals(
            const SpringDescription(mass: 0.5, stiffness: 600, damping: 40),
          ),
        );

        const JustMotionProfile reduced = JustMotionProfile.reduced;
        expect(reduced.defaultCurve, equals(Curves.linear));
        expect(reduced.enter, equals(Curves.linear));
        expect(reduced.exit, equals(Curves.linear));
        expect(reduced.spring, equals(Curves.linear));
        expect(reduced.sharp, equals(Curves.linear));

        final SpringDescription physics = reduced.springPhysics;
        final double criticalDamping =
            2.0 * math.sqrt(physics.stiffness * physics.mass);
        final double dampingRatio = physics.damping / criticalDamping;
        expect(dampingRatio, greaterThanOrEqualTo(1.0));
        expect(dampingRatio, closeTo(1.0, 0.001));
      },
    );

    test('JustMotionProfile copyWith, lerp, and toString work as expected', () {
      const JustMotionProfile std = JustMotionProfile.standard;
      const JustMotionProfile red = JustMotionProfile.reduced;

      expect(std.copyWith(), equals(std));
      final JustMotionProfile copied = std.copyWith(
        fast: const Duration(milliseconds: 120),
        defaultCurve: Curves.easeInOut,
        springPhysics: JustSpring.smooth,
      );
      expect(copied.fast, equals(const Duration(milliseconds: 120)));
      expect(copied.normal, equals(std.normal));
      expect(copied.defaultCurve, equals(Curves.easeInOut));
      expect(copied.springPhysics, equals(JustSpring.smooth));

      expect(JustMotionProfile.lerp(std, red, 0.0), equals(std));
      expect(JustMotionProfile.lerp(std, red, -0.5), equals(std));
      expect(JustMotionProfile.lerp(std, red, double.nan), equals(std));
      expect(JustMotionProfile.lerp(std, red, 1.0), equals(red));
      expect(JustMotionProfile.lerp(std, red, 1.5), equals(red));

      final JustMotionProfile quarter = JustMotionProfile.lerp(std, red, 0.25);
      expect(quarter.defaultCurve, equals(std.defaultCurve));
      expect(quarter.fast, equals(const Duration(microseconds: 112500)));

      final JustMotionProfile half = JustMotionProfile.lerp(std, red, 0.5);
      expect(half.instant, equals(const Duration(milliseconds: 25)));
      expect(half.fast, equals(const Duration(milliseconds: 75)));
      expect(half.normal, equals(const Duration(milliseconds: 125)));
      expect(half.slow, equals(const Duration(milliseconds: 200)));
      expect(half.slower, equals(const Duration(milliseconds: 300)));
      expect(half.defaultCurve, equals(red.defaultCurve));
      expect(half.enter, equals(red.enter));
      expect(half.exit, equals(red.exit));
      expect(half.spring, equals(red.spring));
      expect(half.sharp, equals(red.sharp));
      expect(
        half.springPhysics.mass,
        closeTo((std.springPhysics.mass + red.springPhysics.mass) / 2, 1e-9),
      );
      expect(
        half.springPhysics.stiffness,
        closeTo(
          (std.springPhysics.stiffness + red.springPhysics.stiffness) / 2,
          1e-9,
        ),
      );
      expect(
        half.springPhysics.damping,
        closeTo(
          (std.springPhysics.damping + red.springPhysics.damping) / 2,
          1e-9,
        ),
      );

      // Value equality holds across freshly allocated SpringDescription instances.
      final JustMotionProfile halfAgain = JustMotionProfile.lerp(std, red, 0.5);
      expect(half, equals(halfAgain));
      expect(half.hashCode, equals(halfAgain.hashCode));
      expect(JustMotionProfile.lerp(std, std, 0.5), equals(std));
      expect(
        JustMotionProfile.lerp(std, std, 0.5).hashCode,
        equals(std.hashCode),
      );

      final String text = std.toString();
      expect(text, contains('JustMotionProfile('));
      expect(text, contains('instant: ${std.instant}'));
      expect(text, contains('springPhysics: ${std.springPhysics}'));
    });
  });
}
