import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Typography Tokens Validation', () {
    test('Font family definitions and fallback chains are correct', () {
      expect(JustTypo.fontFamily, equals('PlusJakartaSans'));
      expect(
        JustTypo.fontFamilyFallback,
        equals(<String>[
          'SF Pro Text',
          'Roboto',
          'Segoe UI',
          'system-ui',
          'sans-serif',
        ]),
      );
      expect(JustTypo.monoFontFamily, equals('IBMPlexMono'));
      expect(
        JustTypo.monoFontFamilyFallback,
        equals(<String>['SF Mono', 'Fira Code', 'Consolas', 'monospace']),
      );
    });

    test('All static TextStyle scales have expected font properties', () {
      const List<TextStyle> styles = <TextStyle>[
        JustTypo.displayLg,
        JustTypo.displayMd,
        JustTypo.displaySm,
        JustTypo.headingLg,
        JustTypo.headingMd,
        JustTypo.headingSm,
        JustTypo.bodyLg,
        JustTypo.bodyMd,
        JustTypo.bodySm,
        JustTypo.caption,
        JustTypo.overline,
      ];

      for (final TextStyle style in styles) {
        expect(style.fontFamily, equals('PlusJakartaSans'));
        expect(style.fontFamilyFallback, equals(JustTypo.fontFamilyFallback));
        expect(style.fontSize, isNotNull);
        expect(style.fontWeight, isNotNull);
        expect(
          style.fontWeight!.value,
          greaterThanOrEqualTo(FontWeight.w400.value),
        );
        expect(style.height, isNotNull);
        expect(style.letterSpacing, isNotNull);
      }
    });
  });

  group('Fluid Typography & Adaptive Line Height Validation', () {
    test('fluid computes exact values, clamps widths, guards bad inputs, and scales letterSpacing', () {
      const TextStyle style = TextStyle(fontSize: 16.0);

      final TextStyle fluidStyle = style.fluid(
        screenWidth: 800.0,
        minWidth: 640.0,
        maxWidth: 1024.0,
        minSize: 20.0,
        maxSize: 32.0,
      );
      expect(fluidStyle.fontSize, closeTo(25.0, 1e-9));
      expect(fluidStyle.letterSpacing, isNull);

      expect(
        style
            .fluid(
              screenWidth: 320.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 1440.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(32.0),
      );

      // Runtime guard replaces debug-only assert for degenerate or non-finite inputs.
      expect(
        style
            .fluid(
              screenWidth: 640.0,
              minWidth: 640.0,
              maxWidth: 640.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 1024.0,
              maxWidth: 640.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: double.nan,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: double.infinity,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 640.0,
              maxWidth: double.infinity,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: double.nan,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: 32.0,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: double.nan,
            )
            .fontSize,
        equals(20.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: 20.0,
              maxSize: double.infinity,
            )
            .fontSize,
        equals(20.0),
      );
      // Non-finite minSize leaves the style untouched instead of propagating NaN/Inf.
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: double.nan,
              maxSize: 32.0,
            )
            .fontSize,
        equals(16.0),
      );
      expect(
        style
            .fluid(
              screenWidth: 800.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: double.infinity,
              maxSize: 32.0,
            )
            .fontSize,
        equals(16.0),
      );
      // Avoid Infinity * 0.0 NaN when maxSize - minSize overflows at minWidth.
      expect(
        style
            .fluid(
              screenWidth: 640.0,
              minWidth: 640.0,
              maxWidth: 1024.0,
              minSize: -1e308,
              maxSize: 1e308,
            )
            .fontSize,
        equals(-1e308),
      );

      // Proportional letterSpacing scaling keeps em tracking consistent.
      final TextStyle tracked = JustTypo.displayLg.fluid(
        screenWidth: JustBreakpoints.sm,
        minSize: 36.0,
        maxSize: 48.0,
      );
      expect(tracked.fontSize, equals(36.0));
      expect(tracked.letterSpacing, closeTo(-0.72, 1e-9));

      // Guard against division by zero or missing base fontSize.
      const TextStyle zeroBase = TextStyle(fontSize: 0.0, letterSpacing: 1.5);
      expect(
        zeroBase
            .fluid(screenWidth: 800.0, minSize: 16.0, maxSize: 24.0)
            .letterSpacing,
        equals(1.5),
      );
      const TextStyle nullBase = TextStyle(letterSpacing: 1.5);
      expect(
        nullBase
            .fluid(screenWidth: 800.0, minSize: 16.0, maxSize: 24.0)
            .letterSpacing,
        equals(1.5),
      );
    });

    testWidgets(
      'withAdaptiveHeight uses base size and JustFluidTypo preserves preset bounds',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(size: Size(640.0, 600.0)),
            child: Builder(
              builder: (BuildContext context) {
                // Null or non-finite fontSize falls back to 16.0.
                const TextStyle nullFontSizeStyle = TextStyle();
                final TextStyle adaptiveFallback = nullFontSizeStyle
                    .withAdaptiveHeight(context);
                expect(adaptiveFallback.height, closeTo(1.525, 1e-9));
                expect(
                  const TextStyle(fontSize: double.nan)
                      .withAdaptiveHeight(context)
                      .height,
                  closeTo(1.525, 1e-9),
                );
                expect(
                  const TextStyle(fontSize: double.infinity)
                      .withAdaptiveHeight(context)
                      .height,
                  closeTo(1.525, 1e-9),
                );

                expect(
                  const TextStyle(fontSize: 10.0)
                      .withAdaptiveHeight(context)
                      .height,
                  equals(1.6),
                );
                expect(
                  const TextStyle(fontSize: 12.0)
                      .withAdaptiveHeight(context)
                      .height,
                  equals(1.6),
                );
                expect(
                  const TextStyle(fontSize: 24.0)
                      .withAdaptiveHeight(context)
                      .height,
                  closeTo(1.375, 1e-9),
                );
                expect(
                  const TextStyle(fontSize: 36.0)
                      .withAdaptiveHeight(context)
                      .height,
                  equals(1.15),
                );
                expect(
                  const TextStyle(fontSize: 48.0)
                      .withAdaptiveHeight(context)
                      .height,
                  equals(1.15),
                );

                // Minimum sizes at JustBreakpoints.sm (640.0).
                expect(JustFluidTypo.displayLg(context).fontSize, equals(36.0));
                expect(JustFluidTypo.displayMd(context).fontSize, equals(30.0));
                expect(JustFluidTypo.displaySm(context).fontSize, equals(24.0));
                expect(JustFluidTypo.headingLg(context).fontSize, equals(20.0));
                expect(JustFluidTypo.headingMd(context).fontSize, equals(18.0));
                expect(JustFluidTypo.headingSm(context).fontSize, equals(16.0));
                expect(JustFluidTypo.bodyLg(context).fontSize, equals(15.0));
                expect(JustFluidTypo.bodyMd(context).fontSize, equals(13.0));
                expect(JustFluidTypo.bodySm(context).fontSize, equals(11.0));

                return const SizedBox.shrink();
              },
            ),
          ),
        );

        // Maximum sizes at JustBreakpoints.lg (1024.0).
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(size: Size(1024.0, 600.0)),
            child: Builder(
              builder: (BuildContext context) {
                expect(JustFluidTypo.displayLg(context).fontSize, equals(48.0));
                expect(JustFluidTypo.displayMd(context).fontSize, equals(38.0));
                expect(JustFluidTypo.displaySm(context).fontSize, equals(32.0));
                expect(JustFluidTypo.headingLg(context).fontSize, equals(24.0));
                expect(JustFluidTypo.headingMd(context).fontSize, equals(20.0));
                expect(JustFluidTypo.headingSm(context).fontSize, equals(18.0));
                expect(JustFluidTypo.bodyLg(context).fontSize, equals(16.0));
                expect(JustFluidTypo.bodyMd(context).fontSize, equals(14.0));
                expect(JustFluidTypo.bodySm(context).fontSize, equals(12.0));
                return const SizedBox.shrink();
              },
            ),
          ),
        );

        // Large TextScaler must not crush body line-height toward 1.15.
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(
              size: Size(800.0, 600.0),
              textScaler: TextScaler.linear(2.5),
            ),
            child: Builder(
              builder: (BuildContext context) {
                final TextStyle body = const TextStyle(fontSize: 16.0)
                    .withAdaptiveHeight(context);
                expect(body.height, closeTo(1.525, 1e-9));
                expect(body.height, greaterThanOrEqualTo(1.5));
                return const SizedBox.shrink();
              },
            ),
          ),
        );
      },
    );
  });
}
