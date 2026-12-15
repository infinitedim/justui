import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Raw Color Palette & Static Tokens', () {
    test(
      'Raw palette colors and JustColors static constants are valid ARGB',
      () {
        final List<(Color, Color)> pairs = <(Color, Color)>[
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.white, JustColorPalette.white),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.black, JustColorPalette.black),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral50, JustColorPalette.neutral50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral100, JustColorPalette.neutral100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral200, JustColorPalette.neutral200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral300, JustColorPalette.neutral300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral400, JustColorPalette.neutral400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral500, JustColorPalette.neutral500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral600, JustColorPalette.neutral600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral700, JustColorPalette.neutral700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral800, JustColorPalette.neutral800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral900, JustColorPalette.neutral900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.neutral950, JustColorPalette.neutral950),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary50, JustColorPalette.primary50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary100, JustColorPalette.primary100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary200, JustColorPalette.primary200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary300, JustColorPalette.primary300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary400, JustColorPalette.primary400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary500, JustColorPalette.primary500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary600, JustColorPalette.primary600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary700, JustColorPalette.primary700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary800, JustColorPalette.primary800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary900, JustColorPalette.primary900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.primary950, JustColorPalette.primary950),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success50, JustColorPalette.success50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success100, JustColorPalette.success100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success200, JustColorPalette.success200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success300, JustColorPalette.success300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success400, JustColorPalette.success400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success500, JustColorPalette.success500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success600, JustColorPalette.success600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success700, JustColorPalette.success700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success800, JustColorPalette.success800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success900, JustColorPalette.success900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.success950, JustColorPalette.success950),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning50, JustColorPalette.warning50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning100, JustColorPalette.warning100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning200, JustColorPalette.warning200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning300, JustColorPalette.warning300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning400, JustColorPalette.warning400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning500, JustColorPalette.warning500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning600, JustColorPalette.warning600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning700, JustColorPalette.warning700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning800, JustColorPalette.warning800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning900, JustColorPalette.warning900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.warning950, JustColorPalette.warning950),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error50, JustColorPalette.error50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error100, JustColorPalette.error100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error200, JustColorPalette.error200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error300, JustColorPalette.error300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error400, JustColorPalette.error400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error500, JustColorPalette.error500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error600, JustColorPalette.error600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error700, JustColorPalette.error700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error800, JustColorPalette.error800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error900, JustColorPalette.error900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.error950, JustColorPalette.error950),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info50, JustColorPalette.info50),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info100, JustColorPalette.info100),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info200, JustColorPalette.info200),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info300, JustColorPalette.info300),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info400, JustColorPalette.info400),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info500, JustColorPalette.info500),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info600, JustColorPalette.info600),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info700, JustColorPalette.info700),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info800, JustColorPalette.info800),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info900, JustColorPalette.info900),
          // ignore: deprecated_member_use_from_same_package // Tests deprecated palette compatibility.
          (JustColors.info950, JustColorPalette.info950),
        ];

        expect(pairs, hasLength(68));
        for (final (Color alias, Color raw) in pairs) {
          expect(raw.toARGB32(), greaterThanOrEqualTo(0x00000000));
          expect(raw.toARGB32(), lessThanOrEqualTo(0xFFFFFFFF));
          expect(alias, equals(raw));
        }
      },
    );
  });

  group('Semantic Colors & Color Scheme Validation', () {
    test('Light and Dark semantic schemes match specification', () {
      expect(JustColorSemanticLight.canvas, equals(JustBrandPalette.n985));
      expect(JustColorSemanticLight.surface, equals(JustBrandPalette.n1000));
      expect(JustColorSemanticLight.raised, equals(JustBrandPalette.n1000));
      expect(JustColorSemanticLight.sunken, equals(JustBrandPalette.n959));
      expect(JustColorSemanticLight.hoverFill, equals(JustBrandPalette.n959));
      expect(
        JustColorSemanticLight.scrim,
        equals(const Color.fromRGBO(17, 16, 15, 0.48)),
      );
      expect(JustColorSemanticLight.selection, equals(JustBrandPalette.n905));
      expect(JustColorSemanticLight.textPrimary, equals(JustBrandPalette.n174));
      expect(
        JustColorSemanticLight.textSecondary,
        equals(JustBrandPalette.n376),
      );
      expect(
        JustColorSemanticLight.textTertiary,
        equals(JustBrandPalette.n431),
      );
      expect(
        JustColorSemanticLight.textDisabled,
        equals(JustBrandPalette.n660),
      );
      expect(JustColorSemanticLight.onInverse, equals(JustBrandPalette.n985));
      expect(
        JustColorSemanticLight.borderSubtle,
        equals(JustBrandPalette.n905),
      );
      expect(
        JustColorSemanticLight.borderControl,
        equals(JustBrandPalette.n600),
      );
      expect(JustColorSemanticLight.focusRing, equals(JustBrandPalette.n174));
      expect(JustColorSemanticLight.inverse, equals(JustBrandPalette.n174));
      expect(
        JustColorSemanticLight.inverseHover,
        equals(JustBrandPalette.n285),
      );
      expect(
        JustColorSemanticLight.inversePressed,
        equals(JustBrandPalette.n349),
      );
      expect(JustColorSemanticLight.error, equals(JustBrandPalette.errorLight));
      expect(
        JustColorSemanticLight.errorHover,
        equals(JustBrandPalette.errorHoverLight),
      );
      expect(
        JustColorSemanticLight.errorTint,
        equals(JustBrandPalette.errorTintLight),
      );
      expect(
        JustColorSemanticLight.success,
        equals(JustBrandPalette.successLight),
      );
      expect(
        JustColorSemanticLight.successTint,
        equals(JustBrandPalette.successTintLight),
      );
      expect(
        JustColorSemanticLight.warning,
        equals(JustBrandPalette.warningLight),
      );
      expect(
        JustColorSemanticLight.warningTint,
        equals(JustBrandPalette.warningTintLight),
      );

      // Deprecated forwarding constants in JustColorSemanticLight.
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.background, equals(JustBrandPalette.n985));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.card, equals(JustBrandPalette.n1000));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.elevated, equals(JustBrandPalette.n1000));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.muted, equals(JustBrandPalette.n959));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticLight.overlay,
        equals(JustColorSemanticLight.scrim),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.textInverse, equals(JustBrandPalette.n985));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticLight.borderDefault,
        equals(JustBrandPalette.n600),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.borderFocus, equals(JustBrandPalette.n174));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticLight.borderError,
        equals(JustBrandPalette.errorLight),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticLight.info, equals(JustBrandPalette.n174));

      expect(JustColorSemanticDark.canvas, equals(JustBrandPalette.n155));
      expect(JustColorSemanticDark.surface, equals(JustBrandPalette.n192));
      expect(JustColorSemanticDark.raised, equals(JustBrandPalette.n227));
      expect(JustColorSemanticDark.sunken, equals(JustBrandPalette.n135));
      expect(JustColorSemanticDark.hoverFill, equals(JustBrandPalette.n227));
      expect(
        JustColorSemanticDark.scrim,
        equals(const Color.fromRGBO(9, 8, 7, 0.72)),
      );
      expect(JustColorSemanticDark.selection, equals(JustBrandPalette.n349));
      expect(JustColorSemanticDark.textPrimary, equals(JustBrandPalette.n955));
      expect(
        JustColorSemanticDark.textSecondary,
        equals(JustBrandPalette.n815),
      );
      expect(JustColorSemanticDark.textTertiary, equals(JustBrandPalette.n745));
      expect(JustColorSemanticDark.textDisabled, equals(JustBrandPalette.n500));
      expect(JustColorSemanticDark.onInverse, equals(JustBrandPalette.n155));
      expect(JustColorSemanticDark.borderSubtle, equals(JustBrandPalette.n285));
      expect(
        JustColorSemanticDark.borderControl,
        equals(JustBrandPalette.n560),
      );
      expect(JustColorSemanticDark.focusRing, equals(JustBrandPalette.n955));
      expect(JustColorSemanticDark.inverse, equals(JustBrandPalette.n955));
      expect(JustColorSemanticDark.inverseHover, equals(JustBrandPalette.n861));
      expect(
        JustColorSemanticDark.inversePressed,
        equals(JustBrandPalette.n799),
      );
      expect(JustColorSemanticDark.error, equals(JustBrandPalette.errorDark));
      expect(
        JustColorSemanticDark.errorHover,
        equals(JustBrandPalette.errorHoverDark),
      );
      expect(
        JustColorSemanticDark.errorTint,
        equals(JustBrandPalette.errorTintDark),
      );
      expect(
        JustColorSemanticDark.success,
        equals(JustBrandPalette.successDark),
      );
      expect(
        JustColorSemanticDark.successTint,
        equals(JustBrandPalette.successTintDark),
      );
      expect(
        JustColorSemanticDark.warning,
        equals(JustBrandPalette.warningDark),
      );
      expect(
        JustColorSemanticDark.warningTint,
        equals(JustBrandPalette.warningTintDark),
      );

      // Deprecated forwarding constants in JustColorSemanticDark.
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.background, equals(JustBrandPalette.n155));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.card, equals(JustBrandPalette.n192));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.elevated, equals(JustBrandPalette.n227));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.muted, equals(JustBrandPalette.n135));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticDark.overlay,
        equals(JustColorSemanticDark.scrim),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.textInverse, equals(JustBrandPalette.n155));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticDark.borderDefault,
        equals(JustBrandPalette.n560),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.borderFocus, equals(JustBrandPalette.n955));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(
        JustColorSemanticDark.borderError,
        equals(JustBrandPalette.errorDark),
      );
      // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
      expect(JustColorSemanticDark.info, equals(JustBrandPalette.n955));
    });

    test('JustColors factory methods return correct scheme instances', () {
      final JustColorScheme light = JustColors.light();
      final JustColorScheme dark = JustColors.dark();
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated neobrutalism alias equals light().
      final JustColorScheme neoLight = JustColors.neobrutalismLight();
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated neobrutalism alias equals dark().
      final JustColorScheme neoDark = JustColors.neobrutalismDark();

      expect(light, equals(JustColors.lightScheme));
      expect(dark, equals(JustColors.darkScheme));
      expect(neoLight, equals(light));
      expect(neoDark, equals(dark));
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated scheme field alias.
      expect(
        JustColors.neobrutalismLightScheme,
        equals(JustColors.lightScheme),
      );
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated scheme field alias.
      expect(JustColors.neobrutalismDarkScheme, equals(JustColors.darkScheme));

      // Deprecated forwarding getters on JustColorScheme.
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.background, equals(light.canvas));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.card, equals(light.surface));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.elevated, equals(light.raised));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.muted, equals(light.sunken));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.overlay, equals(light.scrim));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.textInverse, equals(light.onInverse));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.borderDefault, equals(light.borderControl));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.borderFocus, equals(light.inverse));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.borderError, equals(light.error));
      // ignore: deprecated_member_use_from_same_package // Tests deprecated scheme getter forwarding.
      expect(light.info, equals(light.textPrimary));
    });

    test('CustomColorScheme constructor and resolveSemantic factory', () {
      // ignore: deprecated_member_use_from_same_package // Tests deprecated constructor forwarding.
      const CustomColorScheme custom = CustomColorScheme(
        background: Color(0xFF111111),
        card: Color(0xFF222222),
        elevated: Color(0xFF333333),
        muted: Color(0xFF444444),
        overlay: Color(0xFF555555),
        textPrimary: Color(0xFF666666),
        textSecondary: Color(0xFF777777),
        textDisabled: Color(0xFF888888),
        textInverse: Color(0xFF999999),
        borderDefault: Color(0xFFAAAAAA),
        borderFocus: Color(0xFFBBBBBB),
        borderError: Color(0xFFCCCCCC),
        success: Color(0xFFDDDDDD),
        warning: Color(0xFFEEEEEE),
        error: Color(0xFFFFFFFF),
        info: Color(0xFF000000),
      );

      expect(custom.canvas, equals(const Color(0xFF111111)));
      expect(custom.surface, equals(const Color(0xFF222222)));
      expect(custom.raised, equals(const Color(0xFF333333)));
      expect(custom.sunken, equals(const Color(0xFF444444)));
      expect(custom.scrim, equals(const Color(0xFF555555)));
      expect(custom.textPrimary, equals(const Color(0xFF666666)));
      expect(custom.textSecondary, equals(const Color(0xFF777777)));
      expect(custom.textTertiary, equals(const Color(0xFF777777)));
      expect(custom.textDisabled, equals(const Color(0xFF888888)));
      expect(custom.onInverse, equals(const Color(0xFF999999)));
      expect(custom.borderControl, equals(const Color(0xFFAAAAAA)));
      expect(custom.borderSubtle, equals(const Color(0xFFAAAAAA)));
      expect(custom.inverse, equals(const Color(0xFFBBBBBB)));
      expect(custom.focusRing, equals(const Color(0xFFBBBBBB)));
      expect(custom.success, equals(const Color(0xFFDDDDDD)));
      expect(custom.warning, equals(const Color(0xFFEEEEEE)));
      expect(custom.error, equals(const Color(0xFFFFFFFF)));
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated forwarding getter on legacy CustomColorScheme.
      expect(custom.borderError, equals(const Color(0xFFFFFFFF)));
      // ignore: deprecated_member_use_from_same_package // Verifies deprecated forwarding getter on legacy CustomColorScheme.
      expect(custom.info, equals(const Color(0xFF666666)));

      // resolveSemantic ignores preset and uses Ink and Paper semantic tokens.
      // ignore: deprecated_member_use_from_same_package // Tests deprecated resolveSemantic compatibility.
      final CustomColorScheme neoLightResolved =
          CustomColorScheme.resolveSemantic(
            background: JustColorSemanticLight.canvas,
            card: JustColorSemanticLight.surface,
            elevated: JustColorSemanticLight.raised,
            muted: JustColorSemanticLight.sunken,
            overlay: JustColorSemanticLight.scrim,
            borderFocus: JustColorSemanticLight.inverse,
            success: JustColorSemanticLight.success,
            warning: JustColorSemanticLight.warning,
            error: JustColorSemanticLight.error,
            info: JustColorSemanticLight.textPrimary,
            isDark: false,
            preset: JustThemePreset.neobrutalism,
          );
      expect(
        neoLightResolved.textPrimary,
        equals(JustColorSemanticLight.textPrimary),
      );
      expect(
        neoLightResolved.onInverse,
        equals(JustColorSemanticLight.onInverse),
      );
      expect(
        neoLightResolved.borderControl,
        equals(JustColorSemanticLight.borderControl),
      );

      // ignore: deprecated_member_use_from_same_package // Tests deprecated resolveSemantic compatibility.
      final CustomColorScheme stdLightResolved =
          CustomColorScheme.resolveSemantic(
            background: JustColorSemanticLight.canvas,
            card: JustColorSemanticLight.surface,
            elevated: JustColorSemanticLight.raised,
            muted: JustColorSemanticLight.sunken,
            overlay: JustColorSemanticLight.scrim,
            borderFocus: JustColorSemanticLight.inverse,
            success: JustColorSemanticLight.success,
            warning: JustColorSemanticLight.warning,
            error: JustColorSemanticLight.error,
            info: JustColorSemanticLight.textPrimary,
            isDark: false,
            preset: JustThemePreset.default_,
          );
      expect(neoLightResolved, equals(stdLightResolved));

      // ignore: deprecated_member_use_from_same_package // Tests deprecated resolveSemantic compatibility.
      final CustomColorScheme darkResolved = CustomColorScheme.resolveSemantic(
        background: JustColorSemanticDark.canvas,
        card: JustColorSemanticDark.surface,
        elevated: JustColorSemanticDark.raised,
        muted: JustColorSemanticDark.sunken,
        overlay: JustColorSemanticDark.scrim,
        borderFocus: JustColorSemanticDark.inverse,
        success: JustColorSemanticDark.success,
        warning: JustColorSemanticDark.warning,
        error: JustColorSemanticDark.error,
        info: JustColorSemanticDark.textPrimary,
        isDark: true,
        preset: JustThemePreset.default_,
      );
      expect(
        darkResolved.textPrimary,
        equals(JustColorSemanticDark.textPrimary),
      );
    });

    test(
      'JustColorScheme operator == exercises all 25 role inequality branches',
      () {
        final JustColorScheme light = JustColors.light();
        final CustomColorScheme base = CustomColorScheme.roles(
          canvas: light.canvas,
          surface: light.surface,
          raised: light.raised,
          sunken: light.sunken,
          hoverFill: light.hoverFill,
          scrim: light.scrim,
          selection: light.selection,
          textPrimary: light.textPrimary,
          textSecondary: light.textSecondary,
          textTertiary: light.textTertiary,
          textDisabled: light.textDisabled,
          onInverse: light.onInverse,
          borderSubtle: light.borderSubtle,
          borderControl: light.borderControl,
          focusRing: light.focusRing,
          inverse: light.inverse,
          inverseHover: light.inverseHover,
          inversePressed: light.inversePressed,
          error: light.error,
          errorHover: light.errorHover,
          errorTint: light.errorTint,
          success: light.success,
          successTint: light.successTint,
          warning: light.warning,
          warningTint: light.warningTint,
        );
        expect(base == light, isTrue);
        expect(light == base, isTrue);
        expect(base == Object(), isFalse);

        const Color diff = Color(0xFF123456);
        final List<CustomColorScheme> variants = <CustomColorScheme>[
          base.copyWith(canvas: diff),
          base.copyWith(surface: diff),
          base.copyWith(raised: diff),
          base.copyWith(sunken: diff),
          base.copyWith(hoverFill: diff),
          base.copyWith(scrim: diff),
          base.copyWith(selection: diff),
          base.copyWith(textPrimary: diff),
          base.copyWith(textSecondary: diff),
          base.copyWith(textTertiary: diff),
          base.copyWith(textDisabled: diff),
          base.copyWith(onInverse: diff),
          base.copyWith(borderSubtle: diff),
          base.copyWith(borderControl: diff),
          base.copyWith(focusRing: diff),
          base.copyWith(inverse: diff),
          base.copyWith(inverseHover: diff),
          base.copyWith(inversePressed: diff),
          base.copyWith(error: diff),
          base.copyWith(errorHover: diff),
          base.copyWith(errorTint: diff),
          base.copyWith(success: diff),
          base.copyWith(successTint: diff),
          base.copyWith(warning: diff),
          base.copyWith(warningTint: diff),
        ];
        for (final CustomColorScheme variant in variants) {
          expect(light == variant, isFalse);
        }
      },
    );
  });

  group('Accessibility Contrast & Dynamic Scaling Validation', () {
    test('Contrast ratio calculation and WCAG AA/AAA compliance', () {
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
      expect(
        lowContrastText.isAccessibleWith(white, isLargeText: false),
        isFalse,
      );
      expect(lowContrastText.isAccessibleAaaWith(white), isFalse);
      expect(
        lowContrastText.isAccessibleAaaWith(white, largeText: true),
        isFalse,
      );

      // ~5.74:1 on white: passes AA normal and AAA large (>= 4.5), fails AAA normal (< 7.0).
      const Color midContrastText = Color(0xFF666666);
      expect(midContrastText.isAccessibleWith(white), isTrue);
      expect(midContrastText.isAccessibleAaaWith(white), isFalse);
      expect(
        midContrastText.isAccessibleAaaWith(white, largeText: true),
        isTrue,
      );
    });

    test('JustColorScale generates complete 11-step scale from seed across engines', () {
      const Color seed = Color(0xFF3B82F6);

      for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
        final JustColorScale scale = JustColorScale.fromSeed(
          seed,
          engine: engine,
        );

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
    });

    test(
      'OKLCH engine handles conversions, roundtrips, and chroma pre-damping',
      () {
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
      },
    );

    test('HSLuv engine handles conversions, roundtrips, and max chroma', () {
      const Color seed = Color(0xFF3B82F6);
      final HsluvColor hsluv = HsluvEngine.fromColor(seed);

      expect(hsluv.l, inInclusiveRange(0.0, 100.0));
      expect(hsluv.s, inInclusiveRange(0.0, 100.0));
      expect(hsluv.h, inInclusiveRange(0.0, 360.0));

      final Color roundtrip = HsluvEngine.toColor(hsluv);
      expect(roundtrip.r, closeTo(seed.r, 0.02));
      expect(roundtrip.g, closeTo(seed.g, 0.02));
      expect(roundtrip.b, closeTo(seed.b, 0.02));
    });

    test('Yellow seed scale does not produce grayish dark shades in OKLCH', () {
      const Color yellowSeed = Color(0xFFF59E0B);
      final JustColorScale scale = JustColorScale.fromSeed(
        yellowSeed,
        engine: JustColorSpaceEngine.oklch,
      );

      expect(scale.c500, equals(yellowSeed));
      final OklchColor c900Oklch = OklchEngine.fromColor(scale.c900);
      expect(c900Oklch.c, greaterThan(0.005));
    });

    test('adjustLightnessForContrast covers early return and dark/light background branches across engines', () {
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
        expect(
          darkerResult.contrastRatioWith(lightBg),
          greaterThanOrEqualTo(4.5),
        );

        final Color lighterResult = lowContrastGrey.adjustLightnessForContrast(
          background: darkBg,
          targetRatio: 4.5,
          engine: engine,
        );
        expect(
          lighterResult.contrastRatioWith(darkBg),
          greaterThanOrEqualTo(4.5),
        );
      }
    });

    test('JustDynamicSurfaces.generateDarkSurface produces dark tinted surfaces across engines', () {
      const Color seed = Color(0xFF3B82F6);

      for (final JustColorSpaceEngine engine in JustColorSpaceEngine.values) {
        final Color darkSurface = JustDynamicSurfaces.generateDarkSurface(
          seed,
          lightness: 0.05,
          engine: engine,
        );

        expect(darkSurface.computeLuminance(), lessThan(0.05));
      }
    });

    // =========================================================
    // --- Tier 1: CSS-4 Gamut Mapping Tests ---
    // =========================================================

    test('gamutMap preserves hue for out-of-gamut vivid colors', () {
      // Highly saturated OKLCH colors that are outside sRGB gamut
      const List<OklchColor> vividColors = <OklchColor>[
        OklchColor(0.7, 0.35, 30.0), // vivid red-orange
        OklchColor(0.7, 0.35, 150.0), // vivid green
        OklchColor(0.5, 0.35, 270.0), // vivid blue-purple
        OklchColor(0.85, 0.30, 90.0), // vivid yellow
      ];

      for (final OklchColor oklch in vividColors) {
        final Color mapped = OklchEngine.gamutMap(oklch);
        final OklchColor roundtrip = OklchEngine.fromColor(mapped);

        // Hue must not drift more than 2° after gamut mapping
        double hueDiff = (roundtrip.h - oklch.h).abs();
        if (hueDiff > 180.0) hueDiff = 360.0 - hueDiff;
        expect(
          hueDiff,
          lessThan(2.0),
          reason:
              'Hue drifted ${hueDiff.toStringAsFixed(2)}° for OKLCH(${oklch.l}, ${oklch.c}, ${oklch.h})',
        );

        // Lightness must be preserved within tolerance
        expect(
          roundtrip.l,
          closeTo(oklch.l, 0.02),
          reason:
              'Lightness drifted for OKLCH(${oklch.l}, ${oklch.c}, ${oklch.h})',
        );
      }
    });

    test('gamutMap returns identical color for in-gamut inputs', () {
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
    });

    test('toColor uses gamutMap (not raw clamping)', () {
      // A color that is clearly out of gamut
      const OklchColor outOfGamut = OklchColor(0.7, 0.40, 150.0);
      final Color viaToColor = OklchEngine.toColor(outOfGamut);
      final Color viaGamutMap = OklchEngine.gamutMap(outOfGamut);

      expect(viaToColor.r, equals(viaGamutMap.r));
      expect(viaToColor.g, equals(viaGamutMap.g));
      expect(viaToColor.b, equals(viaGamutMap.b));
    });

    test('toRawColor preserves backward-compatible clamping behavior', () {
      const OklchColor oklch = OklchColor(0.7, 0.35, 150.0);
      final Color raw = OklchEngine.toRawColor(oklch);

      // Raw clamping must produce valid sRGB values
      expect(raw.r, inInclusiveRange(0.0, 1.0));
      expect(raw.g, inInclusiveRange(0.0, 1.0));
      expect(raw.b, inInclusiveRange(0.0, 1.0));
    });

    // =========================================================
    // --- Tier 2: Hue-Aware Chroma Damping Tests ---
    // =========================================================

    test('maxChromaForLH returns positive values for mid-lightness', () {
      // Test across 12 hue angles
      for (double h = 0.0; h < 360.0; h += 30.0) {
        final double maxC = OklchEngine.maxChromaForLH(0.5, h);
        expect(
          maxC,
          greaterThan(0.01),
          reason: 'maxChroma at L=0.5, H=$h should be > 0.01, got $maxC',
        );

        // Verify the returned chroma is actually in-gamut
        final Color color = OklchEngine.toRawColor(OklchColor(0.5, maxC, h));
        expect(color.r, inInclusiveRange(0.0, 1.0));
        expect(color.g, inInclusiveRange(0.0, 1.0));
        expect(color.b, inInclusiveRange(0.0, 1.0));
      }
    });

    test('maxChromaForLH returns 0 at extreme lightness', () {
      expect(OklchEngine.maxChromaForLH(0.0, 180.0), equals(0.0));
      expect(OklchEngine.maxChromaForLH(1.0, 180.0), equals(0.0));
    });

    test('maxChromaForLH varies by hue (yellow > blue at high lightness)', () {
      // Yellow (H≈90°) has wider gamut at high lightness than blue (H≈265°)
      final double maxYellow = OklchEngine.maxChromaForLH(0.85, 90.0);
      final double maxBlue = OklchEngine.maxChromaForLH(0.85, 265.0);

      expect(
        maxYellow,
        greaterThan(maxBlue),
        reason: 'Yellow should have wider gamut at L=0.85 than blue',
      );
    });

    test(
      'dampChromaHueAware preserves more chroma than legacy for yellow lights',
      () {
        const double yellowHue = 90.0;
        const double seedChroma = 0.18;
        const double lightTargetL = 0.85;

        final double legacy = OklchEngine.dampChroma(seedChroma, lightTargetL);
        final double hueAware = OklchEngine.dampChromaHueAware(
          seedChroma,
          lightTargetL,
          yellowHue,
        );

        // Hue-aware should preserve more chroma for yellow at light lightness
        // because yellow's gamut boundary is wider than the blind heuristic assumes
        expect(
          hueAware,
          greaterThan(legacy),
          reason:
              'Hue-aware damping should preserve more chroma for yellow lights '
              '(hueAware=$hueAware vs legacy=$legacy)',
        );
      },
    );

    test(
      'Yellow seed scale with hue-aware damping produces richer dark shades',
      () {
        const Color yellowSeed = Color(0xFFF59E0B);
        final JustColorScale scale = JustColorScale.fromSeed(
          yellowSeed,
          engine: JustColorSpaceEngine.oklch,
        );

        // c900 and c950 should have meaningful chroma (not grayish)
        final OklchColor c900Oklch = OklchEngine.fromColor(scale.c900);
        final OklchColor c950Oklch = OklchEngine.fromColor(scale.c950);

        expect(
          c900Oklch.c,
          greaterThan(0.01),
          reason:
              'Yellow c900 should be chromatic, not gray (c=${c900Oklch.c})',
        );
        expect(
          c950Oklch.c,
          greaterThan(0.005),
          reason: 'Yellow c950 should retain some warmth (c=${c950Oklch.c})',
        );
      },
    );

    // =========================================================
    // --- Tier 3: OKLCH Interpolation Tests ---
    // =========================================================

    test('OklchEngine.lerp avoids dead gray zone between blue and yellow', () {
      const Color blue = Color(0xFF2563EB);
      const Color yellow = Color(0xFFFBBF24);

      final Color midpoint = OklchEngine.lerp(blue, yellow, 0.5);
      final OklchColor midOklch = OklchEngine.fromColor(midpoint);

      // The midpoint must have significant chroma (not gray/muddy)
      expect(
        midOklch.c,
        greaterThan(0.05),
        reason:
            'OKLCH lerp midpoint between blue and yellow should be vibrant, '
            'not gray (c=${midOklch.c})',
      );
    });

    test('OklchEngine.lerp edge cases: t=0 returns a, t=1 returns b', () {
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
    });

    test('OklchEngine.lerp uses shortest-arc hue interpolation', () {
      // Red (H≈29°) to Magenta (H≈328°): shortest arc goes backward (29→0→328)
      const Color red = Color(0xFFFF0000);
      const Color magenta = Color(0xFFFF00FF);

      final OklchColor redOklch = OklchEngine.fromColor(red);
      final OklchColor magentaOklch = OklchEngine.fromColor(magenta);

      final Color midpoint = OklchEngine.lerp(red, magenta, 0.5);
      final OklchColor midOklch = OklchEngine.fromColor(midpoint);

      // The hue should be near 0/360° (passing through red), not near 180° (going through cyan)
      // Since shortest arc crosses 0°, the midpoint hue should be < 30 or > 330
      final bool isNearZero = midOklch.h < 40.0 || midOklch.h > 320.0;
      expect(
        isNearZero,
        isTrue,
        reason:
            'Shortest-arc hue interpolation: expected hue near 0/360°, '
            'got ${midOklch.h}° (red=${redOklch.h}°, magenta=${magentaOklch.h}°)',
      );
    });

    test('OklchEngine.lerp interpolates alpha correctly', () {
      final Color a = const Color(0xFFFF0000).withValues(alpha: 0.2);
      final Color b = const Color(0xFF0000FF).withValues(alpha: 0.8);

      final Color mid = OklchEngine.lerp(a, b, 0.5);
      expect(mid.a, closeTo(0.5, 0.01));
    });

    test(
      'Color.lerpToOklch extension works identically to OklchEngine.lerp',
      () {
        const Color a = Color(0xFF3B82F6);
        const Color b = Color(0xFFF59E0B);

        final Color viaStatic = OklchEngine.lerp(a, b, 0.5);
        final Color viaExtension = a.lerpToOklch(b, 0.5);

        expect(viaExtension.r, equals(viaStatic.r));
        expect(viaExtension.g, equals(viaStatic.g));
        expect(viaExtension.b, equals(viaStatic.b));
      },
    );

    test('OklchColorTween produces correct interpolation', () {
      final OklchColorTween tween = OklchColorTween(
        begin: const Color(0xFF2563EB),
        end: const Color(0xFFFBBF24),
      );

      final Color atZero = tween.transform(0.0);
      final Color atMid = tween.transform(0.5);
      final Color atOne = tween.transform(1.0);

      expect(atZero.r, closeTo(const Color(0xFF2563EB).r, 0.01));
      expect(atOne.r, closeTo(const Color(0xFFFBBF24).r, 0.01));

      // Midpoint should be vibrant
      final OklchColor midOklch = OklchEngine.fromColor(atMid);
      expect(midOklch.c, greaterThan(0.05));
    });

    // =========================================================
    // --- Phase A: Analytical Gamut Mapping + Premultiplied Alpha ---
    // =========================================================

    test('analytical maxChromaForLH produces colors AT the gamut boundary', () {
      // The analytical result should be right at the boundary —
      // the maxC color should be in-gamut, but maxC+epsilon should NOT.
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
        final double maxC = OklchEngine.maxChromaForLH(tp.l, tp.h);

        // maxC itself must produce an in-gamut color
        final (double rL, double gL, double bL) = _oklchToLinearRgbForTest(
          tp.l,
          maxC,
          tp.h,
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
          reason:
              'maxChromaForLH(${tp.l}, ${tp.h}) = $maxC should be in-gamut '
              '(r=$rL, g=$gL, b=$bL)',
        );

        // maxC + small epsilon should be OUT of gamut (proving we're at the boundary)
        if (maxC > 0.001) {
          final (double rO, double gO, double bO) = _oklchToLinearRgbForTest(
            tp.l,
            maxC + 0.01,
            tp.h,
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
            reason:
                'maxChroma + 0.01 at L=${tp.l}, H=${tp.h} should be out-of-gamut '
                '(r=$rO, g=$gO, b=$bO)',
          );
        }
      }
    });

    test('analytical maxChromaForLH is symmetric at achromatic boundaries', () {
      // Very dark and very light: chroma should approach 0
      expect(OklchEngine.maxChromaForLH(0.001, 180.0), lessThan(0.01));
      expect(OklchEngine.maxChromaForLH(0.999, 180.0), lessThan(0.01));
    });

    test('premultiplied alpha lerp: no halo during fade-out', () {
      // Opaque cyan fading to fully transparent
      const Color opaque = Color(0xFF00BCD4);
      final Color transparent = const Color(0xFF00BCD4).withValues(alpha: 0.0);

      // Sample 10 points along the transition
      for (double t = 0.1; t < 1.0; t += 0.1) {
        final Color mid = OklchEngine.lerp(opaque, transparent, t);
        final OklchColor midOklch = OklchEngine.fromColor(mid);

        // With premultiplied alpha, the visible color should stay cyan —
        // NOT drift toward gray/black (which is the "halo" artifact)
        if (mid.a > 0.1) {
          final OklchColor opaqueOklch = OklchEngine.fromColor(opaque);
          // Lightness should stay close to the opaque color's lightness
          expect(
            midOklch.l,
            closeTo(opaqueOklch.l, 0.15),
            reason:
                'At t=$t, lightness should not drift during fade-out '
                '(expected ~${opaqueOklch.l}, got ${midOklch.l})',
          );
        }
      }
    });

    test('premultiplied alpha lerp: fully transparent returns transparent', () {
      final Color a = const Color(0xFFFF0000).withValues(alpha: 0.0);
      final Color b = const Color(0xFF0000FF).withValues(alpha: 0.0);

      final Color mid = OklchEngine.lerp(a, b, 0.5);
      expect(mid.a, closeTo(0.0, 0.01));
    });

    test('lerp achromatic hue handling: gray to color uses color hue', () {
      const Color gray = Color(0xFF808080); // achromatic, c ≈ 0
      const Color blue = Color(0xFF2563EB); // chromatic

      final Color mid = OklchEngine.lerp(gray, blue, 0.5);
      final OklchColor midOklch = OklchEngine.fromColor(mid);
      final OklchColor blueOklch = OklchEngine.fromColor(blue);

      // The hue of the midpoint should be close to blue's hue (not 0°)
      if (midOklch.c > 0.01) {
        double hueDiff = (midOklch.h - blueOklch.h).abs();
        if (hueDiff > 180.0) hueDiff = 360.0 - hueDiff;
        expect(
          hueDiff,
          lessThan(15.0),
          reason:
              'Gray-to-blue midpoint hue should follow blue hue '
              '(mid=${midOklch.h}°, blue=${blueOklch.h}°)',
        );
      }
    });

    // =========================================================
    // --- HSLuv Engine Enhancement Tests ---
    // =========================================================

    test('HSLuv engine high-precision roundtrip with D65 illuminant', () {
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
    });

    test(
      'HSLuv maxChromaForLH returns strictly 0 at extreme lightness boundaries',
      () {
        for (double h = 0.0; h < 360.0; h += 45.0) {
          expect(HsluvEngine.maxChromaForLH(0.0, h), equals(0.0));
          expect(HsluvEngine.maxChromaForLH(1e-7, h), equals(0.0));
          expect(HsluvEngine.maxChromaForLH(100.0, h), equals(0.0));
          expect(HsluvEngine.maxChromaForLH(99.9999999, h), equals(0.0));
        }
      },
    );

    test(
      'HSLuv maxChromaForLH returns positive finite chroma for mid-lightness',
      () {
        for (double h = 0.0; h < 360.0; h += 30.0) {
          final double maxC = HsluvEngine.maxChromaForLH(50.0, h);
          expect(maxC, greaterThan(1.0));
          expect(maxC.isFinite, isTrue);
        }
      },
    );

    test('HsluvEngine.lerp edge cases: t=0 returns a, t=1 returns b', () {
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
    });

    test(
      'HsluvEngine.lerp produces smooth midpoint without wibbly-wobbly jumps',
      () {
        const Color blue = Color(0xFF2563EB);
        const Color yellow = Color(0xFFFBBF24);

        final Color midpoint = HsluvEngine.lerp(blue, yellow, 0.5);

        // Verify midpoint values are valid and in sRGB gamut
        expect(midpoint.r, inInclusiveRange(0.0, 1.0));
        expect(midpoint.g, inInclusiveRange(0.0, 1.0));
        expect(midpoint.b, inInclusiveRange(0.0, 1.0));

        // In CIELUV space, midpoint lightness must be between blue and yellow lightness
        final HsluvColor luvBlue = HsluvEngine.fromColor(blue);
        final HsluvColor luvYellow = HsluvEngine.fromColor(yellow);
        final HsluvColor luvMid = HsluvEngine.fromColor(midpoint);

        final double minL = math.min(luvBlue.l, luvYellow.l);
        final double maxL = math.max(luvBlue.l, luvYellow.l);
        expect(luvMid.l, inInclusiveRange(minL - 5.0, maxL + 5.0));
      },
    );

    test('HsluvEngine.lerp premultiplied alpha: no halo during fade-out', () {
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
    });

    test('HsluvEngine.lerp fully transparent returns transparent', () {
      final Color a = const Color(0xFFFF0000).withValues(alpha: 0.0);
      final Color b = const Color(0xFF0000FF).withValues(alpha: 0.0);

      final Color mid = HsluvEngine.lerp(a, b, 0.5);
      expect(mid.a, closeTo(0.0, 0.01));
    });

    test(
      'Color.lerpToHsluv extension works identically to HsluvEngine.lerp',
      () {
        const Color a = Color(0xFF3B82F6);
        const Color b = Color(0xFFF59E0B);

        final Color viaStatic = HsluvEngine.lerp(a, b, 0.5);
        final Color viaExtension = a.lerpToHsluv(b, 0.5);

        expect(viaExtension.r, equals(viaStatic.r));
        expect(viaExtension.g, equals(viaStatic.g));
        expect(viaExtension.b, equals(viaStatic.b));
        expect(viaExtension.a, equals(viaStatic.a));
      },
    );

    test('HsluvColorTween produces correct interpolation', () {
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
    });
  });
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
