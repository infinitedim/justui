import 'dart:io' show File;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:material_ui/material_ui.dart';

class _CustomTypographyScheme extends JustTypographyScheme {
  const _CustomTypographyScheme();
  @override
  TextStyle get displayLg => const TextStyle(fontSize: 48);
  @override
  TextStyle get displayMd => const TextStyle(fontSize: 36);
  @override
  TextStyle get displaySm => const TextStyle(fontSize: 30);
  @override
  TextStyle get headingLg => const TextStyle(fontSize: 24);
  @override
  TextStyle get headingMd => const TextStyle(fontSize: 20);
  @override
  TextStyle get headingSm => const TextStyle(fontSize: 18);
  @override
  TextStyle get bodyLg => const TextStyle(fontSize: 16);
  @override
  TextStyle get bodyMd => const TextStyle(fontSize: 14);
  @override
  TextStyle get bodySm => const TextStyle(fontSize: 12);
  @override
  TextStyle get caption => const TextStyle(fontSize: 10);
  @override
  TextStyle get overline => const TextStyle(fontSize: 9);
}

class _TestOverlayController extends JustOverlayController {
  bool _visible = false;
  bool disposed = false;
  bool dismissed = false;

  @override
  bool get isVisible => _visible;

  void show() => _visible = true;

  @override
  void dismiss() {
    dismissed = true;
    _visible = false;
  }

  @override
  void dispose() {
    disposed = true;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('JustRadiusScheme Tests', () {
    test('DefaultRadiusScheme returns token values', () {
      const DefaultRadiusScheme scheme = DefaultRadiusScheme();
      expect(scheme.none, equals(JustRadius.none));
      expect(scheme.xs, equals(JustRadius.xs));
      expect(scheme.sm, equals(JustRadius.sm));
      expect(scheme.md, equals(JustRadius.md));
      expect(scheme.lg, equals(JustRadius.lg));
      expect(scheme.xl, equals(JustRadius.xl));
      expect(scheme.xxl, equals(JustRadius.xxl));
      expect(scheme.full, equals(JustRadius.full));
      expect(scheme.resolve(1200), equals(scheme));
    });

    test(
      'FluidRadiusScheme calculates fluid values across viewport ranges',
      () {
        const FluidRadiusScheme minScheme = FluidRadiusScheme(
          width: 500.0,
        ); // Clamped to 640
        const FluidRadiusScheme midScheme = FluidRadiusScheme(
          width: 832.0,
        ); // Midpoint between 640 and 1024
        const FluidRadiusScheme maxScheme = FluidRadiusScheme(
          width: 1200.0,
        ); // Clamped to 1024

        expect(minScheme.none, equals(Radius.zero));
        expect(minScheme.full, equals(const Radius.circular(9999.0)));
        expect(minScheme.xs.x, closeTo(1.5, 0.01));
        expect(minScheme.sm.x, closeTo(3.0, 0.01));
        expect(minScheme.md.x, closeTo(6.0, 0.01));
        expect(minScheme.lg.x, closeTo(8.0, 0.01));
        expect(minScheme.xl.x, closeTo(12.0, 0.01));
        expect(minScheme.xxl.x, closeTo(16.0, 0.01));

        expect(maxScheme.xs.x, closeTo(2.0, 0.01));
        expect(maxScheme.sm.x, closeTo(4.0, 0.01));
        expect(maxScheme.md.x, closeTo(8.0, 0.01));
        expect(maxScheme.lg.x, closeTo(12.0, 0.01));
        expect(maxScheme.xl.x, closeTo(16.0, 0.01));
        expect(maxScheme.xxl.x, closeTo(24.0, 0.01));

        expect(midScheme.xs.x, greaterThan(minScheme.xs.x));
        expect(midScheme.xs.x, lessThan(maxScheme.xs.x));

        final JustRadiusScheme resolved = minScheme.resolve(1024.0);
        expect(resolved, isA<FluidRadiusScheme>());
        expect((resolved as FluidRadiusScheme).width, equals(1024.0));
      },
    );

    test('JustRadiusScheme equality and hashCode', () {
      const DefaultRadiusScheme scheme1 = DefaultRadiusScheme();
      const DefaultRadiusScheme scheme2 = DefaultRadiusScheme();
      const FluidRadiusScheme fluid1 = FluidRadiusScheme(width: 800.0);
      const FluidRadiusScheme fluid2 = FluidRadiusScheme(width: 800.0);
      const FluidRadiusScheme fluid3 = FluidRadiusScheme(width: 900.0);

      expect(scheme1, equals(scheme2));
      expect(scheme1.hashCode, equals(scheme2.hashCode));

      expect(fluid1, equals(fluid2));
      expect(fluid1.hashCode, equals(fluid2.hashCode));
      expect(fluid1 == fluid3, isFalse);
      expect(scheme1 == fluid1, isFalse);
    });
  });

  group('JustShadowScheme Tests', () {
    test('shadow_scheme.dart contains zero Color(0xFF000000)', () {
      final String source = File('lib/src/theme/schemes/shadow_scheme.dart')
          .readAsStringSync();
      expect(source.contains('0xFF000000'), isFalse);
      expect(source.contains('0xff000000'), isFalse);
    });

    test(
      'InkShadowScheme emits flat xs/sm and 6%/40% single-layer ink shadows',
      () {
        final JustColorScheme lightColors = JustColors.light();
        final JustColorScheme darkColors = JustColors.dark();
        final InkShadowScheme light = InkShadowScheme(lightColors, .light);
        final InkShadowScheme dark = InkShadowScheme(darkColors, .dark);

        expect(light.xs, isEmpty);
        expect(light.sm, isEmpty);
        expect(dark.xs, isEmpty);
        expect(dark.sm, isEmpty);

        final Map<List<BoxShadow>, double> lightLevels =
            <List<BoxShadow>, double>{
              light.md: 4.0,
              light.lg: 10.0,
              light.xl: 20.0,
              light.xxl: 25.0,
            };
        for (final MapEntry<List<BoxShadow>, double> entry
            in lightLevels.entries) {
          expect(entry.key.length, equals(1));
          final BoxShadow shadow = entry.key.single;
          expect(shadow.offset, equals(Offset(0.0, entry.value)));
          expect(shadow.blurRadius, equals(entry.value * 2.0));
          expect(shadow.spreadRadius, equals(0.0));
          expect(
            shadow.color,
            equals(lightColors.textPrimary.withValues(alpha: 0.06)),
          );
        }

        final Map<List<BoxShadow>, double> darkLevels =
            <List<BoxShadow>, double>{
              dark.md: 4.0,
              dark.lg: 10.0,
              dark.xl: 20.0,
              dark.xxl: 25.0,
            };
        for (final MapEntry<List<BoxShadow>, double> entry
            in darkLevels.entries) {
          expect(entry.key.length, equals(1));
          final BoxShadow shadow = entry.key.single;
          expect(shadow.offset, equals(Offset(0.0, entry.value)));
          expect(shadow.blurRadius, equals(entry.value * 2.0));
          expect(shadow.spreadRadius, equals(0.0));
          expect(
            shadow.color,
            equals(darkColors.textPrimary.withValues(alpha: 0.40)),
          );
        }

        expect(light, equals(InkShadowScheme(lightColors, .light)));
        expect(
          light.hashCode,
          equals(InkShadowScheme(lightColors, .light).hashCode),
        );
        expect(light == dark, isFalse);
        expect(light == InkShadowScheme(lightColors, .dark), isFalse);
      },
    );

    test('DefaultShadowSchemeLight and Dark return token values', () {
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const DefaultShadowSchemeLight light = DefaultShadowSchemeLight();
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const DefaultShadowSchemeDark dark = DefaultShadowSchemeDark();

      expect(light.xs, equals(JustShadows.xs));
      expect(light.sm, equals(JustShadows.sm));
      expect(light.md, equals(JustShadows.md));
      expect(light.lg, equals(JustShadows.lg));
      expect(light.xl, equals(JustShadows.xl));
      expect(light.xxl, equals(JustShadows.xxl));

      expect(dark.xs, equals(JustShadows.xsDark));
      expect(dark.sm, equals(JustShadows.smDark));
      expect(dark.md, equals(JustShadows.mdDark));
      expect(dark.lg, equals(JustShadows.lgDark));
      expect(dark.xl, equals(JustShadows.xlDark));
      expect(dark.xxl, equals(JustShadows.xxlDark));

      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme equality.
      expect(light, equals(const DefaultShadowSchemeLight()));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme equality.
      expect(dark, equals(const DefaultShadowSchemeDark()));
      expect(light == dark, isFalse);
      expect(
        light.hashCode,
        // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme hashCode.
        equals(const DefaultShadowSchemeLight().hashCode),
      );
    });

    test('TintedShadowScheme generates dynamic tinted shadows', () {
      const Color seed = Color(0xFF3B82F6);
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const TintedShadowScheme tintedLight = TintedShadowScheme(
        seedColor: seed,
        isDark: false,
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const TintedShadowScheme tintedDark = TintedShadowScheme(
        seedColor: seed,
        isDark: true,
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const TintedShadowScheme tintedSame = TintedShadowScheme(
        seedColor: seed,
        isDark: false,
      );

      expect(tintedLight.xs.isNotEmpty, isTrue);
      expect(tintedLight.sm.isNotEmpty, isTrue);
      expect(tintedLight.md.isNotEmpty, isTrue);
      expect(tintedLight.lg.isNotEmpty, isTrue);
      expect(tintedLight.xl.isNotEmpty, isTrue);
      expect(tintedLight.xxl.isNotEmpty, isTrue);

      expect(tintedLight, equals(tintedSame));
      expect(tintedLight.hashCode, equals(tintedSame.hashCode));
      expect(tintedLight == tintedDark, isFalse);
    });

    test('NeobrutalismShadowScheme produces flat solid offset shadows', () {
      final NeobrutalismShadowScheme neoLight = NeobrutalismShadowScheme(
        shadowColor: JustColors.light().textPrimary,
      );
      final NeobrutalismShadowScheme neoDark = NeobrutalismShadowScheme(
        shadowColor: JustColors.dark().textPrimary,
      );
      final NeobrutalismShadowScheme neoSame = NeobrutalismShadowScheme(
        shadowColor: JustColors.light().textPrimary,
      );

      expect(neoLight.xs.first.blurRadius, equals(0.0));
      expect(neoLight.xs.first.offset, equals(const Offset(2.0, 2.0)));
      expect(neoLight.sm.first.offset, equals(const Offset(4.0, 4.0)));
      expect(neoLight.md.first.offset, equals(const Offset(6.0, 6.0)));
      expect(neoLight.lg.first.offset, equals(const Offset(8.0, 8.0)));
      expect(neoLight.xl.first.offset, equals(const Offset(10.0, 10.0)));
      expect(neoLight.xxl.first.offset, equals(const Offset(12.0, 12.0)));

      expect(neoLight, equals(neoSame));
      expect(neoLight.hashCode, equals(neoSame.hashCode));
      expect(neoLight == neoDark, isFalse);
    });
  });

  group('JustSpacingScheme Tests', () {
    test('DefaultSpacingScheme returns token spacing values', () {
      const DefaultSpacingScheme scheme = DefaultSpacingScheme();
      expect(scheme.xxs, equals(JustSpacing.xxs));
      expect(scheme.xs, equals(JustSpacing.xs));
      expect(scheme.sm, equals(JustSpacing.sm));
      expect(scheme.md, equals(JustSpacing.md));
      expect(scheme.lg, equals(JustSpacing.lg));
      expect(scheme.xl, equals(JustSpacing.xl));
      expect(scheme.xxl, equals(JustSpacing.xxl));
      expect(scheme.xxxl, equals(JustSpacing.xxxl));
      expect(scheme.huge, equals(JustSpacing.huge));
      expect(scheme.resolve(1000), equals(scheme));
    });

    test('FluidSpacingScheme calculates fluid values smoothly', () {
      const FluidSpacingScheme minScheme = FluidSpacingScheme(
        width: 600.0,
      ); // Clamped to 640
      const FluidSpacingScheme midScheme = FluidSpacingScheme(width: 832.0);
      const FluidSpacingScheme maxScheme = FluidSpacingScheme(
        width: 1400.0,
      ); // Clamped to 1024

      expect(minScheme.xxs, closeTo(1.5, 0.01));
      expect(minScheme.xs, closeTo(3.0, 0.01));
      expect(minScheme.sm, closeTo(6.0, 0.01));
      expect(minScheme.md, closeTo(9.0, 0.01));
      expect(minScheme.lg, closeTo(12.0, 0.01));
      expect(minScheme.xl, closeTo(18.0, 0.01));
      expect(minScheme.xxl, closeTo(24.0, 0.01));
      expect(minScheme.xxxl, closeTo(36.0, 0.01));
      expect(minScheme.huge, closeTo(48.0, 0.01));

      expect(maxScheme.xxs, closeTo(2.0, 0.01));
      expect(maxScheme.xs, closeTo(4.0, 0.01));
      expect(maxScheme.sm, closeTo(8.0, 0.01));
      expect(maxScheme.md, closeTo(12.0, 0.01));
      expect(maxScheme.lg, closeTo(16.0, 0.01));
      expect(maxScheme.xl, closeTo(24.0, 0.01));
      expect(maxScheme.xxl, closeTo(32.0, 0.01));
      expect(maxScheme.xxxl, closeTo(48.0, 0.01));
      expect(maxScheme.huge, closeTo(64.0, 0.01));

      expect(midScheme.md, greaterThan(minScheme.md));
      expect(midScheme.md, lessThan(maxScheme.md));

      final JustSpacingScheme resolved = minScheme.resolve(800.0);
      expect(resolved, isA<FluidSpacingScheme>());
      expect((resolved as FluidSpacingScheme).width, equals(800.0));
    });

    test('JustSpacingScheme equality and hashCode', () {
      const DefaultSpacingScheme scheme1 = DefaultSpacingScheme();
      const DefaultSpacingScheme scheme2 = DefaultSpacingScheme();
      const FluidSpacingScheme fluid1 = FluidSpacingScheme(width: 720.0);
      const FluidSpacingScheme fluid2 = FluidSpacingScheme(width: 720.0);
      const FluidSpacingScheme fluid3 = FluidSpacingScheme(width: 900.0);

      expect(scheme1, equals(scheme2));
      expect(scheme1.hashCode, equals(scheme2.hashCode));

      expect(fluid1, equals(fluid2));
      expect(fluid1.hashCode, equals(fluid2.hashCode));
      expect(fluid1 == fluid3, isFalse);
      expect(scheme1 == fluid1, isFalse);
    });
  });

  group('JustTypographyScheme Tests', () {
    test('DefaultTypographyScheme provides complete typography styles', () {
      const DefaultTypographyScheme scheme = DefaultTypographyScheme();
      expect(scheme.displayLg.fontSize, equals(JustTypo.displayLg.fontSize));
      expect(scheme.displayMd.fontSize, equals(JustTypo.displayMd.fontSize));
      expect(scheme.displaySm.fontSize, equals(JustTypo.displaySm.fontSize));
      expect(scheme.headingLg.fontSize, equals(JustTypo.headingLg.fontSize));
      expect(scheme.headingMd.fontSize, equals(JustTypo.headingMd.fontSize));
      expect(scheme.headingSm.fontSize, equals(JustTypo.headingSm.fontSize));
      expect(scheme.bodyLg.fontSize, equals(JustTypo.bodyLg.fontSize));
      expect(scheme.bodyMd.fontSize, equals(JustTypo.bodyMd.fontSize));
      expect(scheme.bodySm.fontSize, equals(JustTypo.bodySm.fontSize));
      expect(scheme.caption.fontSize, equals(JustTypo.caption.fontSize));
      expect(scheme.overline.fontSize, equals(JustTypo.overline.fontSize));
    });

    test(
      'JustTypographyScheme.fromFontFamily creates custom font family scheme',
      () {
        const DefaultTypographyScheme customScheme = DefaultTypographyScheme(
          fontFamily: 'Inter',
          fontFamilyFallback: <String>['Roboto', 'Arial'],
          monoFontFamily: 'FiraCode',
          monoFontFamilyFallback: <String>['Courier'],
        );

        expect(customScheme.fontFamily, equals('Inter'));
        expect(
          customScheme.fontFamilyFallback,
          equals(<String>['Roboto', 'Arial']),
        );
        expect(customScheme.monoFontFamily, equals('FiraCode'));
        expect(
          customScheme.monoFontFamilyFallback,
          equals(<String>['Courier']),
        );

        expect(customScheme.bodyMd.fontFamily, equals('Inter'));
        expect(
          customScheme.bodyMd.fontFamilyFallback,
          equals(<String>['Roboto', 'Arial']),
        );

        const JustTypographyScheme factoryScheme =
            JustTypographyScheme.fromFontFamily(fontFamily: 'Poppins');
        expect(factoryScheme, isA<DefaultTypographyScheme>());
        expect(
          (factoryScheme as DefaultTypographyScheme).fontFamily,
          equals('Poppins'),
        );
      },
    );

    test('JustTypographyScheme equality and hashCode', () {
      const DefaultTypographyScheme scheme1 = DefaultTypographyScheme();
      const DefaultTypographyScheme scheme2 = DefaultTypographyScheme();
      const DefaultTypographyScheme custom1 = DefaultTypographyScheme(
        fontFamily: 'Inter',
        fontFamilyFallback: <String>['Roboto'],
      );
      const DefaultTypographyScheme custom2 = DefaultTypographyScheme(
        fontFamily: 'Inter',
        fontFamilyFallback: <String>['Roboto'],
      );
      const DefaultTypographyScheme custom3 = DefaultTypographyScheme(
        fontFamily: 'Poppins',
      );
      const _CustomTypographyScheme baseCustom1 = _CustomTypographyScheme();
      const _CustomTypographyScheme baseCustom2 = _CustomTypographyScheme();

      expect(scheme1, equals(scheme2));
      expect(scheme1.hashCode, equals(scheme2.hashCode));

      expect(custom1, equals(custom2));
      expect(custom1.hashCode, equals(custom2.hashCode));
      expect(custom1 == custom3, isFalse);

      expect(baseCustom1, equals(baseCustom2));
      expect(baseCustom1.hashCode, equals(baseCustom2.hashCode));
    });
  });

  group('JustPresetTokens Tests', () {
    test('DefaultPresetTokens properties and token contracts', () {
      const DefaultPresetTokens tokens = DefaultPresetTokens();
      const DefaultRadiusScheme radius = DefaultRadiusScheme();
      final JustColorScheme lightColors = JustColors.light();
      final InkShadowScheme shadows = InkShadowScheme(lightColors, .light);

      expect(tokens.borderWidth, equals(1.0));
      expect(tokens.emphasizedBorderWidth, equals(2.0));
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated getter until P4 removal.
      expect(tokens.showsDefaultBorder, isFalse);

      expect(
        tokens.resolveBorderRadius(radius),
        equals(BorderRadius.all(radius.md)),
      );
      expect(
        tokens.resolveBorderRadius(radius, isPill: true),
        equals(BorderRadius.all(radius.full)),
      );
      expect(
        tokens.resolveBorderRadius(radius, isCircle: true),
        equals(BorderRadius.all(radius.full)),
      );

      final List<BoxShadow> unpressedShadows = tokens.resolveShadow(
        shadows,
        JustShadowLevel.md,
        isPressed: false,
      );
      expect(unpressedShadows, equals(shadows.md));

      final List<BoxShadow> pressedShadows = tokens.resolveShadow(
        shadows,
        JustShadowLevel.md,
        isPressed: true,
      );
      expect(
        pressedShadows.first.blurRadius,
        closeTo(shadows.md.first.blurRadius * 0.6, 0.01),
      );

      expect(tokens.resolveShadow(shadows, .xs, isPressed: false), isEmpty);
      expect(tokens.resolveShadow(shadows, .sm, isPressed: false), isEmpty);
      for (final JustShadowLevel level in <JustShadowLevel>[
        .md,
        .lg,
        .xl,
        .xxl,
      ]) {
        expect(
          tokens.resolveShadow(shadows, level, isPressed: false).isNotEmpty,
          isTrue,
        );
      }

      final BoxDecoration? hoverDeco = tokens.resolveHoverDecoration(
        lightColors,
        borderRadius: BorderRadius.circular(8.0),
      );
      expect(hoverDeco, isNotNull);
      expect(hoverDeco?.color, equals(lightColors.hoverFill));
      expect(hoverDeco?.border, isNull);
      expect(hoverDeco?.borderRadius, equals(BorderRadius.circular(8.0)));

      expect(tokens.resolveSliderTrackHeight(JustSliderSize.sm), equals(4.0));
      expect(tokens.resolveSliderTrackHeight(JustSliderSize.md), equals(6.0));
      expect(tokens.resolveSliderTrackHeight(JustSliderSize.lg), equals(8.0));

      expect(tokens.resolveSliderThumbSize(JustSliderSize.sm), equals(14.0));
      expect(tokens.resolveSliderThumbSize(JustSliderSize.md), equals(20.0));
      expect(tokens.resolveSliderThumbSize(JustSliderSize.lg), equals(26.0));

      expect(tokens.sliderDefaultHaptic, isFalse);

      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.sm),
        equals(2.0),
      );
      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.md),
        equals(3.0),
      );
      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.lg),
        equals(4.0),
      );

      expect(tokens.progressLabelWeight, equals(FontWeight.w500));
      expect(tokens.resolveSeparatorThickness(1.5), equals(1.5));
      expect(tokens.resolveTabIndicatorThickness(null), equals(2.0));
      expect(tokens.resolveTabIndicatorThickness(3.5), equals(3.5));

      expect(
        tokens.resolveFocusTransitionDuration(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.fast),
      );
      expect(
        tokens.focusTransitionDuration,
        equals(const Duration(milliseconds: 150)),
      );
      expect(
        tokens.resolveDropdownDuration(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.fast),
      );
      expect(
        tokens.resolveDropdownCurve(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.defaultCurve),
      );
      expect(tokens.dropdownOpenCurve, equals(Curves.easeOut));
      expect(
        tokens.dropdownOpenDuration,
        equals(const Duration(milliseconds: 200)),
      );
      expect(tokens.selectionHapticDefault, isFalse);
      expect(tokens.usePulsingSkeleton, isFalse);
    });

    test('NeobrutalismPresetTokens properties and token contracts', () {
      const NeobrutalismPresetTokens tokens = NeobrutalismPresetTokens();
      const DefaultRadiusScheme radius = DefaultRadiusScheme();
      final JustColorScheme lightColors = JustColors.light();
      final NeobrutalismShadowScheme shadows = NeobrutalismShadowScheme(
        shadowColor: lightColors.textPrimary,
      );

      expect(tokens.borderWidth, equals(2.5));
      expect(tokens.emphasizedBorderWidth, equals(3.0));
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated getter until P4 removal.
      expect(tokens.showsDefaultBorder, isTrue);

      expect(tokens.resolveBorderRadius(radius), equals(BorderRadius.zero));
      expect(
        tokens.resolveBorderRadius(radius, isPill: true),
        equals(BorderRadius.all(radius.full)),
      );
      expect(
        tokens.resolveBorderRadius(radius, isCircle: true),
        equals(BorderRadius.all(radius.full)),
      );

      final List<BoxShadow> unpressedShadows = tokens.resolveShadow(
        shadows,
        JustShadowLevel.md,
        isPressed: false,
      );
      expect(unpressedShadows, equals(shadows.md));

      final List<BoxShadow> pressedShadows = tokens.resolveShadow(
        shadows,
        JustShadowLevel.md,
        isPressed: true,
      );
      expect(pressedShadows, isEmpty);

      for (final JustShadowLevel level in JustShadowLevel.values) {
        expect(
          tokens.resolveShadow(shadows, level, isPressed: false).isNotEmpty,
          isTrue,
        );
      }

      final BoxDecoration? hoverDeco = tokens.resolveHoverDecoration(
        lightColors,
        borderRadius: BorderRadius.circular(8.0),
      );
      expect(hoverDeco, isNotNull);
      expect(hoverDeco?.color, equals(lightColors.hoverFill));
      expect(
        hoverDeco?.border,
        equals(
          Border.all(
            color: tokens.resolveContainerBorderColor(lightColors),
            width: tokens.containerBorderWidth,
          ),
        ),
      );

      expect(tokens.resolveSliderTrackHeight(JustSliderSize.sm), equals(6.0));
      expect(tokens.resolveSliderTrackHeight(JustSliderSize.md), equals(10.0));
      expect(tokens.resolveSliderTrackHeight(JustSliderSize.lg), equals(14.0));

      expect(tokens.resolveSliderThumbSize(JustSliderSize.sm), equals(16.0));
      expect(tokens.resolveSliderThumbSize(JustSliderSize.md), equals(22.0));
      expect(tokens.resolveSliderThumbSize(JustSliderSize.lg), equals(28.0));

      expect(tokens.sliderDefaultHaptic, isTrue);

      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.sm),
        equals(3.0),
      );
      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.md),
        equals(4.0),
      );
      expect(
        tokens.resolveProgressStrokeWidth(JustProgressSize.lg),
        equals(5.0),
      );

      expect(tokens.progressLabelWeight, equals(FontWeight.w700));
      expect(
        tokens.resolveSeparatorThickness(1.0),
        equals(2.0),
      ); // minimum 2.0 in neobrutalism
      expect(tokens.resolveSeparatorThickness(3.0), equals(3.0));
      expect(tokens.resolveTabIndicatorThickness(null), equals(4.0));
      expect(tokens.resolveTabIndicatorThickness(5.0), equals(5.0));

      expect(
        tokens.resolveFocusTransitionDuration(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.instant),
      );
      expect(
        tokens.focusTransitionDuration,
        equals(const Duration(milliseconds: 50)),
      );
      expect(
        tokens.resolveDropdownDuration(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.instant),
      );
      expect(
        tokens.resolveDropdownCurve(JustMotionProfile.standard),
        equals(JustMotionProfile.standard.defaultCurve),
      );
      expect(tokens.dropdownOpenCurve, equals(Curves.linear));
      expect(
        tokens.dropdownOpenDuration,
        equals(const Duration(milliseconds: 80)),
      );
      expect(tokens.selectionHapticDefault, isTrue);
      expect(tokens.usePulsingSkeleton, isTrue);
    });

    test('FR-3.1 Ink and Paper preset members and JustPresetParts', () {
      const DefaultPresetTokens def = DefaultPresetTokens();
      const NeobrutalismPresetTokens neo = NeobrutalismPresetTokens();
      final JustColorScheme light = JustColors.light();
      final JustColorScheme dark = JustColors.dark();

      expect(def.shadowOffset, equals(Offset.zero));
      expect(neo.shadowOffset, equals(const Offset(4.0, 4.0)));

      final List<BoxShadow> sample = <BoxShadow>[
        BoxShadow(color: light.textPrimary, offset: const Offset(4.0, 4.0)),
      ];
      expect(
        def.resolvePressedShadows(sample, isPressed: true),
        equals(sample),
      );
      expect(
        neo.resolvePressedShadows(sample, isPressed: true).single.offset,
        equals(Offset.zero),
      );
      expect(
        neo.resolvePressedShadows(sample, isPressed: false),
        equals(sample),
      );

      expect(def.primaryEmphasis, equals(JustPrimaryEmphasis.inverseFill));
      expect(neo.primaryEmphasis, equals(JustPrimaryEmphasis.elevatedSurface));

      expect(
        def.resolveContainerBorderColor(light),
        equals(light.borderSubtle),
      );
      expect(neo.resolveContainerBorderColor(light), equals(light.textPrimary));
      expect(def.resolveControlBorderColor(light), equals(light.borderControl));
      expect(neo.resolveControlBorderColor(light), equals(light.textPrimary));

      expect(def.containerBorderWidth, equals(1.0));
      expect(neo.containerBorderWidth, equals(2.5));
      expect(def.focusRingWidth, equals(2.0));
      expect(neo.focusRingWidth, equals(2.5));
      expect(def.focusRingGap, equals(2.0));
      expect(neo.focusRingGap, equals(2.0));
      expect(def.errorBorderWidth, equals(2.0));
      expect(neo.errorBorderWidth, equals(3.0));

      expect(
        def.buildShadowScheme(light, .light),
        equals(InkShadowScheme(light, .light)),
      );
      expect(
        def.buildShadowScheme(dark, .dark),
        equals(InkShadowScheme(dark, .dark)),
      );
      expect(
        neo.buildShadowScheme(light, .light),
        equals(NeobrutalismShadowScheme(shadowColor: light.textPrimary)),
      );
      expect(
        neo.buildShadowScheme(dark, .dark),
        equals(NeobrutalismShadowScheme(shadowColor: dark.textPrimary)),
      );

      expect(def.defaultMotion, equals(JustMotionProfile.standard));
      expect(neo.defaultMotion, equals(JustMotionProfile.neobrutalism));
      expect(def.selectedDropsShadow, isFalse);
      expect(neo.selectedDropsShadow, isTrue);
      expect(def.secondaryShadowDepth, equals(0.0));
      expect(neo.secondaryShadowDepth, equals(2.0));
      expect(def.primaryLabelWeight, equals(FontWeight.w500));
      expect(neo.primaryLabelWeight, equals(FontWeight.w700));

      for (final JustColorScheme colors in <JustColorScheme>[light, dark]) {
        final JustPresetParts defParts = def.resolveParts(colors);
        expect(defParts.primaryBg, equals(colors.inverse));
        expect(defParts.primaryFg, equals(colors.onInverse));
        expect(defParts.primaryBorder, equals(colors.inverse));
        expect(defParts.secondaryBg, equals(const Color(0x00000000)));
        expect(defParts.secondaryBorder, equals(colors.borderControl));
        expect(defParts.containerBorder, equals(colors.borderSubtle));
        expect(defParts.controlBorder, equals(colors.borderControl));
        expect(defParts.shadowColor, equals(colors.textPrimary));
        expect(defParts.selectedBg, equals(colors.inverse));
        expect(defParts.selectedFg, equals(colors.onInverse));
        expect(defParts, equals(def.resolveParts(colors)));
        expect(defParts.hashCode, equals(def.resolveParts(colors).hashCode));

        final JustPresetParts neoParts = neo.resolveParts(colors);
        expect(neoParts.primaryBg, equals(colors.surface));
        expect(neoParts.primaryFg, equals(colors.textPrimary));
        expect(neoParts.primaryBorder, equals(colors.textPrimary));
        expect(neoParts.secondaryBg, equals(const Color(0x00000000)));
        expect(neoParts.secondaryBorder, equals(colors.textPrimary));
        expect(neoParts.containerBorder, equals(colors.textPrimary));
        expect(neoParts.controlBorder, equals(colors.textPrimary));
        expect(neoParts.shadowColor, equals(colors.textPrimary));
        expect(neoParts.selectedBg, equals(colors.inverse));
        expect(neoParts.selectedFg, equals(colors.onInverse));
        expect(defParts == neoParts, isFalse);
      }
    });

    test('JustThemePreset enum maps to corresponding tokens extension', () {
      expect(JustThemePreset.default_.tokens, isA<DefaultPresetTokens>());
      expect(
        JustThemePreset.neobrutalism.tokens,
        isA<NeobrutalismPresetTokens>(),
      );
    });

    testWidgets(
      'buildPressEffect renders correctly for default and neobrutalism tokens',
      (WidgetTester tester) async {
        const DefaultPresetTokens defaultTokens = DefaultPresetTokens();
        const NeobrutalismPresetTokens neoTokens = NeobrutalismPresetTokens();

        await tester.pumpWidget(
          Directionality(
            textDirection: TextDirection.ltr,
            child: Column(
              children: <Widget>[
                defaultTokens.buildPressEffect(
                  isPressed: true,
                  animations: JustMotionProfile.standard,
                  customScale: 0.95,
                  child: const Text('Default Pressed'),
                ),
                neoTokens.buildPressEffect(
                  isPressed: true,
                  animations: JustMotionProfile.neobrutalism,
                  customOffset: const Offset(3.0, 3.0),
                  child: const Text('Neo Pressed'),
                ),
              ],
            ),
          ),
        );

        expect(find.text('Default Pressed'), findsOneWidget);
        expect(find.text('Neo Pressed'), findsOneWidget);
      },
    );
  });

  group('JustOverlayScope and JustOverlayController Tests', () {
    test('JustOverlayController lifecycle and state', () {
      final _TestOverlayController controller = _TestOverlayController();
      expect(controller.isVisible, isFalse);
      expect(controller.dismissed, isFalse);
      expect(controller.disposed, isFalse);

      controller.show();
      expect(controller.isVisible, isTrue);

      controller.dismiss();
      expect(controller.isVisible, isFalse);
      expect(controller.dismissed, isTrue);

      controller.dispose();
      expect(controller.disposed, isTrue);
    });

    testWidgets('JustOverlayScope exposes controller and handles updates', (
      WidgetTester tester,
    ) async {
      final _TestOverlayController controller1 = _TestOverlayController();
      final _TestOverlayController controller2 = _TestOverlayController();

      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: JustOverlayScope<_TestOverlayController>(
            controller: controller1,
            child: Builder(
              builder: (BuildContext context) {
                final _TestOverlayController retrieved =
                    JustOverlayScope.of<_TestOverlayController>(context);
                return Text(
                  'Controller matches: ${identical(retrieved, controller1)}',
                );
              },
            ),
          ),
        ),
      );

      expect(find.text('Controller matches: true'), findsOneWidget);

      final JustOverlayScope<_TestOverlayController> scope =
          JustOverlayScope<_TestOverlayController>(
            controller: controller1,
            child: const SizedBox.shrink(),
          );
      final JustOverlayScope<_TestOverlayController> sameScope =
          JustOverlayScope<_TestOverlayController>(
            controller: controller1,
            child: const SizedBox.shrink(),
          );
      final JustOverlayScope<_TestOverlayController> differentScope =
          JustOverlayScope<_TestOverlayController>(
            controller: controller2,
            child: const SizedBox.shrink(),
          );

      expect(scope.updateShouldNotify(sameScope), isFalse);
      expect(scope.updateShouldNotify(differentScope), isTrue);
    });

    testWidgets('JustOverlayScope.of throws assertion error when not found', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        Builder(
          builder: (BuildContext context) {
            expect(
              () => JustOverlayScope.of<_TestOverlayController>(context),
              throwsAssertionError,
            );
            return const SizedBox.shrink();
          },
        ),
      );
    });
  });

  group('JustThemeData & Context Extension Tests', () {
    test('Pre-built themes initialization and equality', () {
      final JustThemeData light = .light;
      final JustThemeData dark = .dark;
      final JustThemeData neoLight = .neobrutalismLight;
      final JustThemeData neoDark = .neobrutalismDark;

      expect(light.preset, equals(JustThemePreset.default_));
      expect(dark.preset, equals(JustThemePreset.default_));
      expect(neoLight.preset, equals(JustThemePreset.neobrutalism));
      expect(neoDark.preset, equals(JustThemePreset.neobrutalism));

      expect(light.presetTokens, isA<DefaultPresetTokens>());
      expect(neoLight.presetTokens, isA<NeobrutalismPresetTokens>());

      expect(light.shadowOffset, equals(Offset.zero));
      expect(neoLight.shadowOffset, equals(const Offset(4.0, 4.0)));

      // resolveShadows
      final List<BoxShadow> shadows = <BoxShadow>[
        const BoxShadow(offset: Offset(2.0, 2.0)),
      ];
      expect(light.resolveShadows(shadows, isPressed: true), equals(shadows));
      expect(
        neoLight.resolveShadows(shadows, isPressed: true).first.offset,
        equals(Offset.zero),
      );
      expect(
        neoLight.resolveShadows(shadows, isPressed: false).first.offset,
        equals(const Offset(2.0, 2.0)),
      );
    });

    test('JustThemeData.copyWith updates all fields properly', () {
      final JustThemeData base = .light;
      final JustColorScheme customColors = JustColors.dark();
      const _CustomTypographyScheme customTypo = _CustomTypographyScheme();
      const DefaultSpacingScheme customSpacing = DefaultSpacingScheme();
      const DefaultRadiusScheme customRadius = DefaultRadiusScheme();
      // ignore: deprecated_member_use_from_same_package // Tests deprecated shadow scheme compatibility.
      const DefaultShadowSchemeDark customShadows = DefaultShadowSchemeDark();
      const JustMotionProfile customAnimations = .reduced;
      const JustThemePreset customPreset = .neobrutalism;

      final JustThemeData updated = base.copyWith(
        colors: customColors,
        typography: customTypo,
        spacing: customSpacing,
        radius: customRadius,
        shadows: customShadows,
        animations: customAnimations,
        preset: customPreset,
      );

      expect(updated.colors, equals(customColors));
      expect(updated.typography, equals(customTypo));
      expect(updated.spacing, equals(customSpacing));
      expect(updated.radius, equals(customRadius));
      expect(updated.shadows, equals(customShadows));
      expect(updated.animations, equals(customAnimations));
      expect(updated.preset, equals(customPreset));

      // Equality and hashCode
      final JustThemeData updated2 = base.copyWith(
        colors: customColors,
        typography: customTypo,
        spacing: customSpacing,
        radius: customRadius,
        shadows: customShadows,
        animations: customAnimations,
        preset: customPreset,
      );
      expect(updated, equals(updated2));
      expect(updated.hashCode, equals(updated2.hashCode));
      expect(base == updated, isFalse);
    });

    test('JustThemeData.fromSeed works with different presets and modes', () {
      const Color seed = Color(0xFF6366F1); // Indigo
      // ignore: deprecated_member_use_from_same_package // Tests deprecated fromSeed compatibility.
      final JustThemeData seedLight = .fromSeed(seed, isDark: false);
      // ignore: deprecated_member_use_from_same_package // Tests deprecated fromSeed compatibility.
      final JustThemeData seedDark = .fromSeed(seed, isDark: true);
      // ignore: deprecated_member_use_from_same_package // Tests deprecated fromSeed compatibility.
      final JustThemeData seedNeoLight = .fromSeed(
        seed,
        isDark: false,
        preset: .neobrutalism,
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated fromSeed compatibility.
      final JustThemeData seedNeoDark = .fromSeed(
        seed,
        isDark: true,
        preset: .neobrutalism,
      );

      expect(seedLight.shadows, isA<InkShadowScheme>());
      expect(seedDark.shadows, isA<InkShadowScheme>());
      expect(seedNeoLight.shadows, isA<NeobrutalismShadowScheme>());
      expect(seedNeoDark.shadows, isA<NeobrutalismShadowScheme>());

      expect(seedNeoLight.animations, equals(JustMotionProfile.neobrutalism));
    });

    test(
      'applyHighContrastOverrides preserves canvases and collapses hierarchy',
      () {
        for (final JustThemeData base in <JustThemeData>[
          .light,
          .dark,
          .neobrutalismLight,
          .neobrutalismDark,
        ]) {
          final JustThemeData hc = base.applyHighContrastOverrides();

          expect(hc.colors.canvas, equals(base.colors.canvas));
          expect(hc.colors.surface, equals(base.colors.surface));
          expect(hc.colors.raised, equals(base.colors.raised));
          expect(hc.colors.sunken, equals(base.colors.sunken));
          expect(hc.colors.error, equals(base.colors.error));
          expect(hc.colors.errorHover, equals(base.colors.errorHover));
          expect(hc.colors.errorTint, equals(base.colors.errorTint));
          expect(hc.colors.success, equals(base.colors.success));
          expect(hc.colors.successTint, equals(base.colors.successTint));
          expect(hc.colors.warning, equals(base.colors.warning));
          expect(hc.colors.warningTint, equals(base.colors.warningTint));

          expect(hc.colors.textPrimary, equals(base.colors.textPrimary));
          expect(hc.colors.textSecondary, equals(base.colors.textPrimary));
          expect(hc.colors.textTertiary, equals(base.colors.textPrimary));
          expect(hc.colors.borderSubtle, equals(base.colors.borderControl));
          expect(hc.colors.borderControl, equals(base.colors.textPrimary));
          expect(hc.colors.inverseHover, equals(base.colors.inverse));
          expect(hc.colors.inversePressed, equals(base.colors.inverse));
          expect(hc.colors.canvas, isNot(equals(const Color(0xFF000000))));
          expect(hc.colors.canvas, isNot(equals(const Color(0xFFFFFFFF))));
        }
      },
    );

    testWidgets(
      'buildPressEffect helper returns interactive animation widgets',
      (WidgetTester tester) async {
        final JustThemeData light = .light;
        final JustThemeData neo = .neobrutalismLight;

        await tester.pumpWidget(
          Directionality(
            textDirection: .ltr,
            child: Column(
              children: <Widget>[
                light.buildPressEffect(
                  isPressed: true,
                  child: const Text('Light Effect'),
                ),
                neo.buildPressEffect(
                  isPressed: true,
                  child: const Text('Neo Effect'),
                ),
              ],
            ),
          ),
        );

        expect(find.text('Light Effect'), findsOneWidget);
        expect(find.text('Neo Effect'), findsOneWidget);
      },
    );

    test(
      'JustThemeData.buildPressEffect matches the preset token implementation',
      () {
        for (final JustThemeData theme in <JustThemeData>[
          .light,
          .neobrutalismLight,
        ]) {
          const Text child = Text('child');
          final Widget fromTheme = theme.buildPressEffect(
            isPressed: true,
            child: child,
          );
          final Widget fromTokens = theme.presetTokens.buildPressEffect(
            isPressed: true,
            animations: theme.animations,
            child: child,
          );

          expect(fromTheme.runtimeType, fromTokens.runtimeType);
          if (fromTheme is AnimatedScale && fromTokens is AnimatedScale) {
            expect(fromTheme.scale, fromTokens.scale);
            expect(fromTheme.scale, 0.97);
            expect(fromTheme.duration, theme.animations.instant);
          } else if (fromTheme is AnimatedContainer &&
              fromTokens is AnimatedContainer) {
            expect(fromTheme.transform, fromTokens.transform);
            expect(
              fromTheme.transform,
              Matrix4.translationValues(4.0, 4.0, 0.0),
            );
            expect(fromTheme.duration, theme.animations.instant);
          } else {
            fail('Unexpected press effect widget: ${fromTheme.runtimeType}');
          }
        }
      },
    );

    testWidgets(
      'JustThemeContext extension getters subscribe to correct aspects',
      (WidgetTester tester) async {
        late JustThemeData theme;
        late JustColorScheme colors;
        late JustTypographyScheme typo;
        late JustSpacingScheme spacing;
        late JustRadiusScheme radius;
        late JustShadowScheme shadows;
        late JustMotionProfile animations;
        late JustMotionProfile motion;
        late JustPresetTokens presetTokens;
        late JustThemePreset preset;
        late bool isDark;
        late JustThemeData readDirect;

        await tester.pumpWidget(
          JustThemeProvider(
            lightTheme: .light,
            child: Builder(
              builder: (BuildContext context) {
                theme = context.justTheme;
                colors = context.justColors;
                typo = context.justTypo;
                spacing = context.justSpacing;
                radius = context.justRadius;
                shadows = context.justShadows;
                animations = context.justAnimations;
                motion = context.justMotion;
                presetTokens = context.justPresetTokens;
                preset = context.justPreset;
                isDark = context.isDarkMode;
                readDirect = context.readTheme();
                return const SizedBox.shrink();
              },
            ),
          ),
        );

        expect(theme, equals(JustThemeData.light));
        expect(colors, equals(JustThemeData.light.colors));
        expect(typo, equals(JustThemeData.light.typography));
        expect(spacing, equals(JustThemeData.light.spacing));
        expect(radius, equals(JustThemeData.light.radius));
        expect(shadows, equals(JustThemeData.light.shadows));
        expect(animations, equals(JustThemeData.light.animations));
        expect(motion, isNotNull);
        expect(presetTokens, isA<DefaultPresetTokens>());
        expect(preset, equals(JustThemePreset.default_));
        expect(isDark, isFalse);
        expect(readDirect, equals(JustThemeData.light));
      },
    );
  });
}
