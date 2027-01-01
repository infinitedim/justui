import 'dart:io' show File;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button_theme.dart';
import 'package:material_ui/material_ui.dart';

void _expectInkAndPaperContrastContract(JustThemeData theme) {
  final JustColorScheme colors = theme.colors;
  final JustPresetParts parts = theme.presetTokens.resolveParts(colors);

  _expectTextAndBorderContrast(colors);
  _expectTintAndFillContrast(colors);
  _expectStatusContrast(colors);
  _expectFocusAndInverseContrast(colors);

  expect(parts.primaryFg.isAccessibleAaaWith(parts.primaryBg), isTrue);
  expect(parts.selectedFg.isAccessibleAaaWith(parts.selectedBg), isTrue);
}

void _expectTextAndBorderContrast(JustColorScheme colors) {
  final Map<String, Color> surfaceMap = <String, Color>{
    'canvas': colors.canvas,
    'surface': colors.surface,
    'raised': colors.raised,
    'sunken': colors.sunken,
    'hoverFill': colors.hoverFill,
  };

  for (final MapEntry<String, Color> surface in surfaceMap.entries) {
    final String name = surface.key;
    final Color bg = surface.value;
    expect(
      colors.textPrimary.isAccessibleAaaWith(bg),
      isTrue,
      reason: 'textPrimary on $name',
    );
    expect(
      colors.textSecondary.isAccessibleAaaWith(bg),
      isTrue,
      reason: 'textSecondary on $name',
    );
    expect(
      colors.textTertiary.isAccessibleAaaWith(bg),
      isTrue,
      reason: 'textTertiary on $name',
    );
    expect(
      colors.borderControl.contrastRatioWith(bg),
      greaterThanOrEqualTo(3.0),
      reason: 'borderControl on $name',
    );
  }
}

void _expectTintAndFillContrast(JustColorScheme colors) {
  for (final Color tintSurface in <Color>[
    colors.selection,
    colors.errorTint,
    colors.successTint,
    colors.warningTint,
  ]) {
    expect(colors.textPrimary.isAccessibleAaaWith(tintSurface), isTrue);
  }

  for (final Color fill in <Color>[
    colors.inverse,
    colors.inverseHover,
    colors.inversePressed,
    colors.error,
    colors.errorHover,
  ]) {
    expect(colors.onInverse.isAccessibleAaaWith(fill), isTrue);
  }
}

void _expectStatusContrast(JustColorScheme colors) {
  for (final (Color status, Color tint) in <(Color, Color)>[
    (colors.error, colors.errorTint),
    (colors.success, colors.successTint),
    (colors.warning, colors.warningTint),
  ]) {
    for (final Color bg in <Color>[
      colors.canvas,
      colors.surface,
      colors.raised,
      colors.sunken,
      tint,
    ]) {
      expect(status.isAccessibleAaaWith(bg), isTrue);
    }
  }
}

void _expectFocusAndInverseContrast(JustColorScheme colors) {
  for (final Color bg in <Color>[
    colors.canvas,
    colors.surface,
    colors.raised,
    colors.sunken,
  ]) {
    expect(colors.focusRing.contrastRatioWith(bg), greaterThanOrEqualTo(3.0));
    expect(colors.inverse.contrastRatioWith(bg), greaterThanOrEqualTo(3.0));
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('JustTint Tests', () {
    test('Named warm and graphite presets expose expected OKLCH defaults', () {
      expect(JustTint.warm.hue, equals(80.0));
      expect(JustTint.warm.chroma, equals(0.0035));
      expect(const JustTint(), equals(JustTint.warm));

      expect(JustTint.graphite.hue, equals(260.0));
      expect(JustTint.graphite.chroma, equals(0.0035));
      expect(JustTint.warm == JustTint.graphite, isFalse);
    });

    test('Const constructor asserts valid hue and chroma bounds', () {
      expect(() => JustTint(hue: -0.1), throwsAssertionError);
      expect(() => JustTint(hue: 360.0), throwsAssertionError);
      expect(() => JustTint(chroma: -0.001), throwsAssertionError);
      expect(() => JustTint(chroma: 0.011), throwsAssertionError);
    });

    test('JustTint.clamped normalizes hue modulo 360 and clamps chroma', () {
      expect(JustTint.clamped(hue: -10.0), equals(const JustTint(hue: 350.0)));
      expect(JustTint.clamped(hue: 360.0), equals(const JustTint(hue: 0.0)));
      expect(JustTint.clamped(hue: 440.0), equals(JustTint.warm));
      expect(JustTint.clamped(hue: double.nan), equals(JustTint.warm));

      expect(
        JustTint.clamped(chroma: -0.5),
        equals(const JustTint(chroma: 0.0)),
      );
      expect(
        JustTint.clamped(chroma: 0.5),
        equals(const JustTint(chroma: 0.010)),
      );
      expect(JustTint.clamped(chroma: double.nan), equals(JustTint.warm));
    });
  });

  group('JustThemeData Tests', () {
    test('theme_data.dart contains zero preset == comparisons', () {
      final String source = File('lib/src/theme/theme_data.dart')
          .readAsStringSync();
      expect(source.contains('preset =='), isFalse);
      expect(source.contains('preset !='), isFalse);
    });

    test('Default light and dark themes generate valid Material ThemeData', () {
      final ThemeData lightMaterial = JustThemeData.light.toThemeData();
      final ThemeData darkMaterial = JustThemeData.dark.toThemeData();

      expect(lightMaterial, isNotNull);
      expect(darkMaterial, isNotNull);
      expect(lightMaterial.brightness, equals(Brightness.light));
      expect(darkMaterial.brightness, equals(Brightness.dark));
    });

    test('ThemeData is lazy-cached and returns identical instance on multiple calls', () {
      final JustThemeData theme = .light;
      final ThemeData first = theme.toThemeData();
      final ThemeData second = theme.toThemeData();

      // Identity check: should be the exact same instance in memory
      expect(identical(first, second), isTrue);
    });

    testWidgets(
      'JustThemeProvider theme getter returns cached identical instance across repeat accesses',
      (WidgetTester tester) async {
        late JustThemeProviderState state;
        await tester.pumpWidget(
          JustThemeProvider(
            lightTheme: .light,
            darkTheme: .dark,
            child: Builder(
              builder: (BuildContext context) {
                state = JustThemeProvider.of(context);
                return const SizedBox.shrink();
              },
            ),
          ),
        );
        expect(identical(state.theme, state.theme), isTrue);
        expect(
          identical(state.theme.toThemeData(), state.theme.toThemeData()),
          isTrue,
        );
      },
    );

    test(
      'ThemeData cache is cleared/rebuilt when copied with modifications',
      () {
        final JustThemeData base = .light;
        final ThemeData originalMaterial = base.toThemeData();

        // Copy with custom colors
        final JustThemeData modified = base.copyWith(colors: JustColors.dark());
        final ThemeData modifiedMaterial = modified.toThemeData();

        expect(identical(originalMaterial, modifiedMaterial), isFalse);
        expect(modifiedMaterial.brightness, equals(Brightness.dark));
      },
    );

    test('inkAndPaper covers 2 presets x 2 modes x {warm, graphite} with warm zero-alloc', () {
      for (final JustThemePreset preset in JustThemePreset.values) {
        for (final Brightness brightness in Brightness.values) {
          final JustThemeData warm = JustThemeData.inkAndPaper(
            brightness: brightness,
            preset: preset,
            tint: .warm,
          );
          final JustColorScheme expectedWarm = brightness == .dark
              ? JustColors.dark()
              : JustColors.light();
          expect(identical(warm.colors, expectedWarm), isTrue);
          expect(
            warm.animations,
            equals(
              preset == .neobrutalism
                  ? JustMotionProfile.neobrutalism
                  : JustMotionProfile.standard,
            ),
          );
          if (preset == .neobrutalism) {
            expect(
              warm.shadows,
              equals(
                NeobrutalismShadowScheme(shadowColor: expectedWarm.textPrimary),
              ),
            );
          } else {
            expect(
              warm.shadows,
              equals(InkShadowScheme(expectedWarm, brightness)),
            );
          }
          _expectInkAndPaperContrastContract(warm);

          final JustThemeData graphite = JustThemeData.inkAndPaper(
            brightness: brightness,
            preset: preset,
            tint: .graphite,
          );
          expect(graphite.colors == expectedWarm, isFalse);
          if (brightness == .light) {
            expect(graphite.colors.surface, equals(JustBrandPalette.n1000));
            expect(graphite.colors.raised, equals(JustBrandPalette.n1000));
            expect(graphite.colors.error, equals(JustBrandPalette.errorLight));
            expect(
              graphite.colors.success,
              equals(JustBrandPalette.successLight),
            );
            expect(
              graphite.colors.warning,
              equals(JustBrandPalette.warningLight),
            );
            expect(
              graphite.colors.canvas,
              equals(
                OklchEngine.toColor(
                  OklchColor(
                    JustBrandPalette.neutralLightness['n985']!,
                    JustTint.graphite.chroma,
                    JustTint.graphite.hue,
                  ),
                ),
              ),
            );
          } else {
            expect(graphite.colors.error, equals(JustBrandPalette.errorDark));
            expect(
              graphite.colors.success,
              equals(JustBrandPalette.successDark),
            );
            expect(
              graphite.colors.warning,
              equals(JustBrandPalette.warningDark),
            );
            expect(
              graphite.colors.canvas,
              equals(
                OklchEngine.toColor(
                  OklchColor(
                    JustBrandPalette.neutralLightness['n155']!,
                    JustTint.graphite.chroma,
                    JustTint.graphite.hue,
                  ),
                ),
              ),
            );
          }
          _expectInkAndPaperContrastContract(graphite);
        }
      }
    });

    test('Hue sweep 0..355 step 5 at chroma 0, 0.0035, 0.006, 0.010 passes contrast contract', () {
      for (final double chroma in <double>[0.0, 0.0035, 0.006, 0.010]) {
        for (int hue = 0; hue < 360; hue += 5) {
          final JustTint tint = JustTint(hue: hue.toDouble(), chroma: chroma);
          for (final Brightness brightness in Brightness.values) {
            for (final JustThemePreset preset in JustThemePreset.values) {
              final JustThemeData theme = JustThemeData.inkAndPaper(
                brightness: brightness,
                preset: preset,
                tint: tint,
              );
              _expectInkAndPaperContrastContract(theme);
            }
          }
        }
      }
    });

    test(
      'fromSeed Option D maps seed hue near 260 for blue and warm for gray',
      () {
        const Color blueSeed = Color(0xFF3B82F6);
        final double blueHue = OklchEngine.fromColor(blueSeed).h;
        expect(blueHue, closeTo(260.0, 2.0));

        for (final bool isDark in <bool>[false, true]) {
          for (final JustThemePreset preset in JustThemePreset.values) {
            final Brightness brightness = isDark ? .dark : .light;
            // ignore: deprecated_member_use_from_same_package // Tests deprecated Option D compatibility.
            final JustThemeData seededBlue = JustThemeData.fromSeed(
              blueSeed,
              isDark: isDark,
              preset: preset,
            );
            final JustThemeData expectedBlue = JustThemeData.inkAndPaper(
              brightness: brightness,
              preset: preset,
              tint: JustTint.clamped(hue: blueHue),
            );
            expect(seededBlue, equals(expectedBlue));
            _expectInkAndPaperContrastContract(seededBlue);

            // ignore: deprecated_member_use_from_same_package // Tests deprecated Option D gray fallback to warm.
            final JustThemeData seededGray = JustThemeData.fromSeed(
              const Color(0xFF808080),
              isDark: isDark,
              preset: preset,
            );
            final JustThemeData expectedWarm = JustThemeData.inkAndPaper(
              brightness: brightness,
              preset: preset,
              tint: .warm,
            );
            expect(seededGray, equals(expectedWarm));
            expect(
              identical(
                seededGray.colors,
                isDark ? JustColors.dark() : JustColors.light(),
              ),
              isTrue,
            );
          }
        }
      },
    );

    test('fromSeed accepts colorSpace and ignores it for color output', () {
      const Color seed = Color(0xFF3B82F6);
      final double hue = OklchEngine.fromColor(seed).h;
      final JustThemeData expectedLight = JustThemeData.inkAndPaper(
        brightness: .light,
        tint: JustTint.clamped(hue: hue),
      );
      final JustThemeData expectedDark = JustThemeData.inkAndPaper(
        brightness: .dark,
        tint: JustTint.clamped(hue: hue),
      );

      for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
        // ignore: deprecated_member_use_from_same_package // Tests deprecated colorSpace compatibility.
        final JustThemeData light = JustThemeData.fromSeed(
          seed,
          isDark: false,
          colorSpace: engine,
        );
        // ignore: deprecated_member_use_from_same_package // Tests deprecated colorSpace compatibility.
        final JustThemeData dark = JustThemeData.fromSeed(
          seed,
          isDark: true,
          colorSpace: engine,
        );
        expect(light, equals(expectedLight));
        expect(dark, equals(expectedDark));
      }
    });

    test(
      'ThemeData maps every FR-3.6 Material property and preserves anchor',
      () {
        final String materialSource = File(
          'lib/src/theme/theme_data_material.dart',
        ).readAsStringSync();
        expect(
          materialSource
              .split('\n')
              .contains('        // CLI:REGISTER_EXTENSIONS'),
          isTrue,
        );

        for (final JustThemeData theme in <JustThemeData>[
          JustThemeData.light,
          JustThemeData.dark,
        ]) {
          final JustColorScheme colors = theme.colors;
          final ThemeData materialTheme = theme.toThemeData();

          expect(materialTheme.colorScheme.primary, equals(colors.inverse));
          expect(materialTheme.colorScheme.secondary, equals(colors.inverse));
          expect(materialTheme.colorScheme.onPrimary, equals(colors.onInverse));
          expect(
            materialTheme.colorScheme.onSecondary,
            equals(colors.onInverse),
          );
          expect(materialTheme.colorScheme.error, equals(colors.error));
          expect(materialTheme.colorScheme.onError, equals(colors.onInverse));
          expect(materialTheme.colorScheme.surface, equals(colors.surface));
          expect(
            materialTheme.colorScheme.onSurface,
            equals(colors.textPrimary),
          );
          expect(
            materialTheme.colorScheme.outline,
            equals(colors.borderControl),
          );
          expect(
            materialTheme.colorScheme.outlineVariant,
            equals(colors.borderSubtle),
          );
          expect(
            materialTheme.colorScheme.surfaceContainerHighest,
            equals(colors.sunken),
          );
          expect(
            materialTheme.colorScheme.inverseSurface,
            equals(colors.inverse),
          );
          expect(
            materialTheme.colorScheme.onInverseSurface,
            equals(colors.onInverse),
          );
          expect(materialTheme.colorScheme.scrim, equals(colors.scrim));
          expect(
            materialTheme.colorScheme.surfaceTint,
            equals(const Color(0x00000000)),
          );

          expect(materialTheme.scaffoldBackgroundColor, equals(colors.canvas));
          expect(materialTheme.cardColor, equals(colors.surface));
          expect(
            materialTheme.dialogTheme.backgroundColor,
            equals(colors.raised),
          );
          expect(materialTheme.dividerColor, equals(colors.borderSubtle));
          expect(materialTheme.dividerTheme.thickness, equals(1.0));
          expect(materialTheme.dividerTheme.space, equals(1.0));
          expect(materialTheme.dividerTheme.color, equals(colors.borderSubtle));

          expect(
            materialTheme.textSelectionTheme.selectionColor,
            equals(colors.selection),
          );
          expect(
            materialTheme.textSelectionTheme.cursorColor,
            equals(colors.textPrimary),
          );
          expect(
            materialTheme.textSelectionTheme.selectionHandleColor,
            equals(colors.textPrimary),
          );

          expect(materialTheme.cardTheme.color, equals(colors.surface));
          expect(materialTheme.cardTheme.elevation, equals(0.0));
          final RoundedRectangleBorder? cardShape =
              materialTheme.cardTheme.shape as RoundedRectangleBorder?;
          expect(
            cardShape?.borderRadius,
            equals(BorderRadius.all(theme.radius.lg)),
          );

          expect(
            materialTheme.appBarTheme.backgroundColor,
            equals(colors.canvas),
          );
          expect(materialTheme.appBarTheme.elevation, equals(0.0));
          expect(
            materialTheme.appBarTheme.titleTextStyle?.color,
            equals(colors.textPrimary),
          );

          expect(materialTheme.inputDecorationTheme.filled, isTrue);
          expect(
            materialTheme.inputDecorationTheme.fillColor,
            equals(colors.canvas),
          );
          final OutlineInputBorder? enabledBorder =
              materialTheme.inputDecorationTheme.enabledBorder
                  as OutlineInputBorder?;
          expect(enabledBorder?.borderSide.color, equals(colors.borderControl));
          expect(enabledBorder?.borderSide.width, equals(1.0));

          final OutlineInputBorder? focusedBorder =
              materialTheme.inputDecorationTheme.focusedBorder
                  as OutlineInputBorder?;
          expect(focusedBorder?.borderSide.color, equals(colors.focusRing));
          expect(focusedBorder?.borderSide.width, equals(2.0));

          final OutlineInputBorder? errorBorder =
              materialTheme.inputDecorationTheme.errorBorder
                  as OutlineInputBorder?;
          expect(errorBorder?.borderSide.color, equals(colors.error));
          expect(errorBorder?.borderSide.width, equals(2.0));

          final OutlineInputBorder? focusedErrorBorder =
              materialTheme.inputDecorationTheme.focusedErrorBorder
                  as OutlineInputBorder?;
          expect(focusedErrorBorder?.borderSide.color, equals(colors.error));
          expect(focusedErrorBorder?.borderSide.width, equals(2.0));
        }
      },
    );

    test(
      'FluidSpacingScheme and FluidRadiusScheme scale based on screen width',
      () {
        const FluidSpacingScheme spacingSmall = FluidSpacingScheme(
          width: 320.0,
        );
        const FluidSpacingScheme spacingLarge = FluidSpacingScheme(
          width: 1024.0,
        );

        expect(spacingSmall.md, lessThan(spacingLarge.md));
        expect(spacingLarge.md, equals(12.0)); // standard md size is 12

        const FluidRadiusScheme radiusSmall = FluidRadiusScheme(width: 320.0);
        const FluidRadiusScheme radiusLarge = FluidRadiusScheme(width: 1024.0);

        expect(radiusSmall.md.x, lessThan(radiusLarge.md.x));
        expect(radiusLarge.md.x, equals(8.0)); // standard md radius is 8
      },
    );

    test('TintedShadowScheme generates tinted dual-layer shadows', () {
      const Color seed = Color(0xFF3B82F6);
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const TintedShadowScheme shadowsScheme = TintedShadowScheme(
        seedColor: seed,
        isDark: false,
      );

      final List<BoxShadow> smShadows = shadowsScheme.sm;
      expect(smShadows.length, equals(2));
      expect(
        smShadows[0].color.computeLuminance(),
        closeTo(0, 0.01),
      ); // key shadow is dark
      expect(
        HSLColor.fromColor(smShadows[1].color).hue,
        closeTo(HSLColor.fromColor(seed).hue, 0.01),
      ); // ambient shadow is tinted
    });
  });

  group('JustThemeProvider Tests', () {
    testWidgets('Initializes with default or custom theme mode', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        JustThemeProvider(
          initialThemeMode: .dark,
          child: Builder(
            builder: (BuildContext context) {
              final JustThemeProviderState state = JustThemeProvider.read(
                context,
              );
              expect(state.themeMode, equals(JustThemeMode.dark));
              expect(state.theme.colors.canvas, equals(JustBrandPalette.n155));
              return const SizedBox.shrink();
            },
          ),
        ),
      );
    });

    testWidgets(
      'Theme toggle triggers state updates and persistence callback',
      (WidgetTester tester) async {
        JustThemeMode? persistedMode;

        await tester.pumpWidget(
          Directionality(
            textDirection: .ltr,
            child: JustThemeProvider(
              initialThemeMode: .light,
              onThemeChanged: (JustThemeMode mode) {
                persistedMode = mode;
              },
              child: Builder(
                builder: (BuildContext context) {
                  return ElevatedButton(
                    onPressed: () {
                      JustThemeProvider.read(context).toggleTheme();
                    },
                    child: Text(JustThemeProvider.of(context).themeMode.name),
                  );
                },
              ),
            ),
          ),
        );

        expect(find.text('light'), findsOneWidget);
        expect(persistedMode, isNull);

        // Tap button to toggle
        await tester.tap(find.byType(ElevatedButton));
        await tester.pump();

        expect(find.text('dark'), findsOneWidget);
        expect(persistedMode, equals(JustThemeMode.dark));
      },
    );

    testWidgets('Aspect-based rebuild works correctly', (
      WidgetTester tester,
    ) async {
      int fullRebuildCount = 0;
      int colorRebuildCount = 0;
      int spacingRebuildCount = 0;
      int radiusRebuildCount = 0;

      // Set initial screen size for fluid calculations
      tester.view.physicalSize = const Size(800.0, 600.0);
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        Directionality(
          textDirection: .ltr,
          child: JustThemeProvider(
            initialThemeMode: .light,
            lightTheme: JustThemeData.light.copyWith(
              spacing: const FluidSpacingScheme(),
              radius: const FluidRadiusScheme(),
            ),
            darkTheme: .dark.copyWith(
              spacing: const FluidSpacingScheme(),
              radius: const FluidRadiusScheme(),
            ),
            child: Column(
              children: <Widget>[
                Builder(
                  builder: (BuildContext context) {
                    // Subscribes to the entire theme
                    context.justTheme;
                    fullRebuildCount++;
                    return const SizedBox.shrink();
                  },
                ),
                Builder(
                  builder: (BuildContext context) {
                    // Subscribes *only* to colors
                    context.justColors;
                    colorRebuildCount++;
                    return const SizedBox.shrink();
                  },
                ),
                Builder(
                  builder: (BuildContext context) {
                    // Subscribes *only* to spacing
                    context.justSpacing;
                    spacingRebuildCount++;
                    return const SizedBox.shrink();
                  },
                ),
                Builder(
                  builder: (BuildContext context) {
                    // Subscribes *only* to radius
                    context.justRadius;
                    radiusRebuildCount++;
                    return const SizedBox.shrink();
                  },
                ),
                Builder(
                  builder: (BuildContext context) {
                    // Reads theme without subscription
                    context.readTheme();
                    return ElevatedButton(
                      onPressed: () {
                        JustThemeProvider.read(context).setThemeMode(.dark);
                      },
                      child: const Text('Change Theme'),
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      );

      expect(fullRebuildCount, equals(1));
      expect(colorRebuildCount, equals(1));
      expect(spacingRebuildCount, equals(1));
      expect(radiusRebuildCount, equals(1));

      // 1. Trigger ThemeMode switch (light -> dark)
      // This changes colors and shadows. Spacing and radius schemes should NOT change.
      await tester.tap(find.byType(ElevatedButton));
      await tester.pump();

      expect(fullRebuildCount, equals(2));
      expect(colorRebuildCount, equals(2));
      expect(
        spacingRebuildCount,
        equals(1),
      ); // Negative validation control: spacing remains unaffected!
      expect(
        radiusRebuildCount,
        equals(1),
      ); // Negative validation control: radius remains unaffected!

      // 2. Trigger screen width change (MediaQuery change)
      // Fluid spacing/radius values scale dynamically with screen width, causing their values to change.
      // Static color scheme does NOT change.
      tester.view.physicalSize = const Size(1000.0, 600.0);
      await tester.pump();

      expect(fullRebuildCount, equals(3));
      expect(
        colorRebuildCount,
        equals(2),
      ); // Negative validation control: colors remain unaffected!
      expect(spacingRebuildCount, equals(2)); // Spacing changes, must rebuild.
      expect(radiusRebuildCount, equals(2)); // Radius changes, must rebuild.

      // Reset test view properties
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    testWidgets('Exposes transition timing and curve parameters', (
      WidgetTester tester,
    ) async {
      const Duration customDuration = Duration(milliseconds: 500);
      const Curve customCurve = Curves.bounceInOut;

      await tester.pumpWidget(
        JustThemeProvider(
          transitionDuration: customDuration,
          transitionCurve: customCurve,
          child: Builder(
            builder: (BuildContext context) {
              final JustThemeProviderState state = JustThemeProvider.read(
                context,
              );
              expect(state.transitionDuration, equals(customDuration));
              expect(state.transitionCurve, equals(customCurve));
              return const SizedBox.shrink();
            },
          ),
        ),
      );
    });

    testWidgets(
      'System theme mode adapts to platform brightness changes dynamically',
      (WidgetTester tester) async {
        tester.platformDispatcher.platformBrightnessTestValue =
            Brightness.light;

        await tester.pumpWidget(
          Directionality(
            textDirection: .ltr,
            child: JustThemeProvider(
              initialThemeMode: .system,
              child: Builder(
                builder: (BuildContext context) {
                  final bool isDark =
                      context.justTheme.colors.canvas == JustBrandPalette.n155;
                  return Text(isDark ? 'dark' : 'light');
                },
              ),
            ),
          ),
        );

        expect(find.text('light'), findsOneWidget);

        tester.platformDispatcher.platformBrightnessTestValue = .dark;
        await tester.pumpAndSettle();

        expect(find.text('dark'), findsOneWidget);

        tester.platformDispatcher.clearPlatformBrightnessTestValue();
      },
    );

    testWidgets(
      'System accessibility reduced motion settings automatically resolve the theme animations to reduced profile',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(disableAnimations: false),
            child: JustThemeProvider(
              child: Builder(
                builder: (BuildContext context) {
                  final JustMotionProfile animations = context.justAnimations;
                  expect(animations.normal, equals(JustDuration.normal));
                  expect(animations.defaultCurve, equals(JustCurves.default_));
                  return const SizedBox.shrink();
                },
              ),
            ),
          ),
        );

        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(disableAnimations: true),
            child: JustThemeProvider(
              child: Builder(
                builder: (BuildContext context) {
                  final JustMotionProfile animations = context.justAnimations;
                  expect(animations.normal, equals(Duration.zero));
                  expect(animations.defaultCurve, equals(Curves.linear));
                  return const SizedBox.shrink();
                },
              ),
            ),
          ),
        );
      },
    );

    testWidgets(
      'Changing unrelated MediaQuery properties like viewInsets does not rebuild dependents of theme spacing',
      (WidgetTester tester) async {
        int spacingRebuildCount = 0;

        final Builder builderWidget = Builder(
          builder: (BuildContext context) {
            context.justSpacing;
            spacingRebuildCount++;
            return const SizedBox.shrink();
          },
        );

        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(
              size: Size(1024.0, 768.0),
              viewInsets: .zero,
            ),
            child: JustThemeProvider(child: builderWidget),
          ),
        );

        expect(spacingRebuildCount, equals(1));

        // Pump with modified viewInsets (simulating keyboard opening)
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(
              size: Size(1024.0, 768.0),
              viewInsets: .only(bottom: 300.0),
            ),
            child: JustThemeProvider(child: builderWidget),
          ),
        );

        // Rebuild count should remain 1 because spacing has same values
        expect(spacingRebuildCount, equals(1));
      },
    );

    group('JustThemePreset Tests', () {
      test('Value equality works correctly for presets', () {
        final JustThemeData defaultTheme1 = .light;
        final JustThemeData defaultTheme2 = JustThemeData.light.copyWith();
        final JustThemeData neobrutalismTheme = .neobrutalismLight;

        expect(defaultTheme1 == defaultTheme2, isTrue);
        expect(defaultTheme1 == neobrutalismTheme, isFalse);
        expect(defaultTheme1.hashCode == neobrutalismTheme.hashCode, isFalse);
      });

      testWidgets(
        'Interactive press effects build correctly under each preset',
        (WidgetTester tester) async {
          final GlobalKey<State<StatefulWidget>> key = GlobalKey();

          // Test default preset (should use AnimatedScale)
          await tester.pumpWidget(
            JustThemeProvider(
              initialThemeMode: .light,
              child: Builder(
                builder: (BuildContext context) {
                  final JustThemeData theme = JustThemeProvider.of(context)
                      .theme;
                  return theme.buildPressEffect(
                    isPressed: true,
                    child: SizedBox(key: key, width: 100, height: 100),
                  );
                },
              ),
            ),
          );

          // Verify that AnimatedScale is present
          expect(find.byType(AnimatedScale), findsOneWidget);
          // Verify that AnimatedContainer (translation) is NOT present
          expect(find.byType(AnimatedContainer), findsNothing);

          // Test neobrutalism preset (should use AnimatedContainer for translation)
          await tester.pumpWidget(
            JustThemeProvider(
              initialThemeMode: .light,
              lightTheme: .neobrutalismLight,
              child: Builder(
                builder: (BuildContext context) {
                  final JustThemeData theme = JustThemeProvider.of(context)
                      .theme;
                  return theme.buildPressEffect(
                    isPressed: true,
                    child: SizedBox(key: key, width: 100, height: 100),
                  );
                },
              ),
            ),
          );

          // Verify that AnimatedContainer is present
          expect(find.byType(AnimatedContainer), findsOneWidget);
          // Verify that AnimatedScale is NOT present
          expect(find.byType(AnimatedScale), findsNothing);
        },
      );

      testWidgets('Changing presets dynamically triggers correct rebuilds', (
        WidgetTester tester,
      ) async {
        int rebuildCount = 0;
        late JustThemeProviderState providerState;

        await tester.pumpWidget(
          JustThemeProvider(
            initialThemeMode: .light,
            child: Builder(
              builder: (BuildContext context) {
                providerState = JustThemeProvider.read(context);
                // Subscribe to shadows aspect (which changes when preset switches)
                context.justShadows;
                rebuildCount++;
                return const SizedBox.shrink();
              },
            ),
          ),
        );

        expect(rebuildCount, equals(1));

        // Switch preset to neobrutalism (via applying a new light theme)
        providerState.applyTheme(light: .neobrutalismLight);
        await tester.pump();

        expect(rebuildCount, equals(2));
      });
    });

    group('JustPresetTokens Helpers Tests', () {
      const DefaultPresetTokens defaultTokens = DefaultPresetTokens();
      const NeobrutalismPresetTokens neobrutalismTokens =
          NeobrutalismPresetTokens();

      test('Slider track height resolution', () {
        expect(
          defaultTokens.resolveSliderTrackHeight(JustSliderSize.sm),
          equals(4.0),
        );
        expect(
          defaultTokens.resolveSliderTrackHeight(JustSliderSize.md),
          equals(6.0),
        );
        expect(
          defaultTokens.resolveSliderTrackHeight(JustSliderSize.lg),
          equals(8.0),
        );

        expect(
          neobrutalismTokens.resolveSliderTrackHeight(JustSliderSize.sm),
          equals(6.0),
        );
        expect(
          neobrutalismTokens.resolveSliderTrackHeight(JustSliderSize.md),
          equals(10.0),
        );
        expect(
          neobrutalismTokens.resolveSliderTrackHeight(JustSliderSize.lg),
          equals(14.0),
        );
      });

      test('Slider thumb size resolution', () {
        expect(
          defaultTokens.resolveSliderThumbSize(JustSliderSize.sm),
          equals(14.0),
        );
        expect(
          defaultTokens.resolveSliderThumbSize(JustSliderSize.md),
          equals(20.0),
        );
        expect(
          defaultTokens.resolveSliderThumbSize(JustSliderSize.lg),
          equals(26.0),
        );

        expect(
          neobrutalismTokens.resolveSliderThumbSize(JustSliderSize.sm),
          equals(16.0),
        );
        expect(
          neobrutalismTokens.resolveSliderThumbSize(JustSliderSize.md),
          equals(22.0),
        );
        expect(
          neobrutalismTokens.resolveSliderThumbSize(JustSliderSize.lg),
          equals(28.0),
        );
      });

      test('Slider haptic feedback default', () {
        expect(defaultTokens.sliderDefaultHaptic, isFalse);
        expect(neobrutalismTokens.sliderDefaultHaptic, isTrue);
      });

      test('Progress stroke width resolution', () {
        expect(
          defaultTokens.resolveProgressStrokeWidth(JustProgressSize.sm),
          equals(2.0),
        );
        expect(
          defaultTokens.resolveProgressStrokeWidth(JustProgressSize.md),
          equals(3.0),
        );
        expect(
          defaultTokens.resolveProgressStrokeWidth(JustProgressSize.lg),
          equals(4.0),
        );

        expect(
          neobrutalismTokens.resolveProgressStrokeWidth(JustProgressSize.sm),
          equals(3.0),
        );
        expect(
          neobrutalismTokens.resolveProgressStrokeWidth(JustProgressSize.md),
          equals(4.0),
        );
        expect(
          neobrutalismTokens.resolveProgressStrokeWidth(JustProgressSize.lg),
          equals(5.0),
        );
      });

      test('Progress label font weight resolution', () {
        expect(defaultTokens.progressLabelWeight, equals(FontWeight.w500));
        expect(neobrutalismTokens.progressLabelWeight, equals(FontWeight.w700));
      });

      test('Separator thickness resolution', () {
        expect(defaultTokens.resolveSeparatorThickness(1.0), equals(1.0));
        expect(defaultTokens.resolveSeparatorThickness(3.5), equals(3.5));

        expect(neobrutalismTokens.resolveSeparatorThickness(1.0), equals(2.0));
        expect(neobrutalismTokens.resolveSeparatorThickness(3.5), equals(3.5));
      });

      test('Tab indicator thickness resolution', () {
        expect(defaultTokens.resolveTabIndicatorThickness(null), equals(2.0));
        expect(defaultTokens.resolveTabIndicatorThickness(3.0), equals(3.0));
        expect(
          neobrutalismTokens.resolveTabIndicatorThickness(null),
          equals(4.0),
        );
        expect(
          neobrutalismTokens.resolveTabIndicatorThickness(5.0),
          equals(5.0),
        );
      });

      test('Focus transition duration resolution', () {
        final JustMotionProfile animations = JustThemeData.light.animations;
        expect(
          defaultTokens.resolveFocusTransitionDuration(animations),
          equals(animations.fast),
        );
        expect(
          neobrutalismTokens.resolveFocusTransitionDuration(animations),
          equals(animations.instant),
        );
        expect(
          defaultTokens.focusTransitionDuration,
          equals(const Duration(milliseconds: 150)),
        );
        expect(
          neobrutalismTokens.focusTransitionDuration,
          equals(const Duration(milliseconds: 50)),
        );
      });

      test('Dropdown duration resolution', () {
        final JustMotionProfile animations = JustThemeData.light.animations;
        expect(
          defaultTokens.resolveDropdownDuration(animations),
          equals(animations.fast),
        );
        expect(
          neobrutalismTokens.resolveDropdownDuration(animations),
          equals(animations.instant),
        );
        expect(
          defaultTokens.dropdownOpenDuration,
          equals(const Duration(milliseconds: 200)),
        );
        expect(
          neobrutalismTokens.dropdownOpenDuration,
          equals(const Duration(milliseconds: 80)),
        );
        expect(defaultTokens.dropdownOpenCurve, equals(Curves.easeOut));
        expect(neobrutalismTokens.dropdownOpenCurve, equals(Curves.linear));
      });

      test('Dropdown curve resolution', () {
        final JustMotionProfile animations = JustThemeData.light.animations;
        expect(
          defaultTokens.resolveDropdownCurve(animations),
          equals(animations.defaultCurve),
        );
        expect(
          neobrutalismTokens.resolveDropdownCurve(animations),
          equals(animations.defaultCurve),
        );
      });

      test('Selection haptic default resolution', () {
        expect(defaultTokens.selectionHapticDefault, isFalse);
        expect(neobrutalismTokens.selectionHapticDefault, isTrue);
      });

      test('Use pulsing skeleton resolution', () {
        expect(defaultTokens.usePulsingSkeleton, isFalse);
        expect(neobrutalismTokens.usePulsingSkeleton, isTrue);
      });

      test('JustThemePresetTokensX extension returns correct tokens', () {
        expect(JustThemePreset.default_.tokens, isA<DefaultPresetTokens>());
        expect(
          JustThemePreset.neobrutalism.tokens,
          isA<NeobrutalismPresetTokens>(),
        );
      });

      testWidgets(
        'BuildContext.justThemeExtension resolves registered extension or returns null',
        (WidgetTester tester) async {
          const JustButtonTheme customButtonTheme = JustButtonTheme(
            enableHaptic: true,
          );
          JustButtonTheme? resolvedRegistered;
          JustButtonTheme? resolvedUnregistered;

          await tester.pumpWidget(
            MaterialApp(
              theme: JustThemeData.light.toThemeData(
                additionalExtensions: const <ThemeExtension<dynamic>>[
                  customButtonTheme,
                ],
              ),
              home: Builder(
                builder: (BuildContext context) {
                  resolvedRegistered = context
                      .justThemeExtension<JustButtonTheme>();
                  return const SizedBox.shrink();
                },
              ),
            ),
          );

          expect(resolvedRegistered, same(customButtonTheme));

          await tester.pumpWidget(
            MaterialApp(
              theme: JustThemeData.light.toThemeData(),
              home: Builder(
                builder: (BuildContext context) {
                  resolvedUnregistered = context
                      .justThemeExtension<JustButtonTheme>();
                  return const SizedBox.shrink();
                },
              ),
            ),
          );
          await tester.pumpAndSettle();

          expect(resolvedUnregistered, isNull);
        },
      );
    });
  });
}
