import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

// ignore: deprecated_member_use_from_same_package // Verifies const-ness of deprecated legacy constructor.
const CustomColorScheme _constLegacyLight = CustomColorScheme(
  background: JustBrandPalette.n985,
  card: JustBrandPalette.n1000,
  elevated: JustBrandPalette.n1000,
  muted: JustBrandPalette.n959,
  overlay: Color.fromRGBO(17, 16, 15, 0.48),
  textPrimary: JustBrandPalette.n174,
  textSecondary: JustBrandPalette.n376,
  textDisabled: JustBrandPalette.n660,
  textInverse: JustBrandPalette.n985,
  borderDefault: JustBrandPalette.n600,
  borderFocus: JustBrandPalette.n174,
  borderError: JustBrandPalette.errorLight,
  success: JustBrandPalette.successLight,
  warning: JustBrandPalette.warningLight,
  error: JustBrandPalette.errorLight,
  info: JustBrandPalette.n174,
);

const CustomColorScheme _constRolesLight = CustomColorScheme.roles(
  canvas: JustBrandPalette.n985,
  surface: JustBrandPalette.n1000,
  raised: JustBrandPalette.n1000,
  sunken: JustBrandPalette.n959,
  hoverFill: JustBrandPalette.n959,
  scrim: Color.fromRGBO(17, 16, 15, 0.48),
  selection: JustBrandPalette.n905,
  textPrimary: JustBrandPalette.n174,
  textSecondary: JustBrandPalette.n376,
  textTertiary: JustBrandPalette.n431,
  textDisabled: JustBrandPalette.n660,
  onInverse: JustBrandPalette.n985,
  borderSubtle: JustBrandPalette.n905,
  borderControl: JustBrandPalette.n600,
  focusRing: JustBrandPalette.n174,
  inverse: JustBrandPalette.n174,
  inverseHover: JustBrandPalette.n285,
  inversePressed: JustBrandPalette.n349,
  error: JustBrandPalette.errorLight,
  errorHover: JustBrandPalette.errorHoverLight,
  errorTint: JustBrandPalette.errorTintLight,
  success: JustBrandPalette.successLight,
  successTint: JustBrandPalette.successTintLight,
  warning: JustBrandPalette.warningLight,
  warningTint: JustBrandPalette.warningTintLight,
);

void main() {
  group('CustomColorScheme', () {
    test('const legacy constructor maps direct Ink and Paper roles', () {
      expect(_constLegacyLight.canvas, equals(JustBrandPalette.n985));
      expect(_constLegacyLight.surface, equals(JustBrandPalette.n1000));
      expect(_constLegacyLight.raised, equals(JustBrandPalette.n1000));
      expect(_constLegacyLight.sunken, equals(JustBrandPalette.n959));
      expect(_constLegacyLight.hoverFill, equals(JustBrandPalette.n959));
      expect(
        _constLegacyLight.scrim,
        equals(const Color.fromRGBO(17, 16, 15, 0.48)),
      );
      expect(_constLegacyLight.selection, equals(JustBrandPalette.n600));
      expect(_constLegacyLight.textPrimary, equals(JustBrandPalette.n174));
      expect(_constLegacyLight.textSecondary, equals(JustBrandPalette.n376));
      expect(_constLegacyLight.textTertiary, equals(JustBrandPalette.n376));
      expect(_constLegacyLight.textDisabled, equals(JustBrandPalette.n660));
      expect(_constLegacyLight.onInverse, equals(JustBrandPalette.n985));
      expect(_constLegacyLight.borderSubtle, equals(JustBrandPalette.n600));
      expect(_constLegacyLight.borderControl, equals(JustBrandPalette.n600));
      expect(_constLegacyLight.focusRing, equals(JustBrandPalette.n174));
      expect(_constLegacyLight.inverse, equals(JustBrandPalette.n174));
    });

    test('const legacy constructor derives hover, pressed, and tint roles', () {
      final double canvasL = OklchEngine.fromColor(_constLegacyLight.canvas).l;
      final double inverseL = OklchEngine.fromColor(_constLegacyLight.inverse)
          .l;
      final double inverseHoverL = OklchEngine.fromColor(
        _constLegacyLight.inverseHover,
      ).l;
      final double inversePressedL = OklchEngine.fromColor(
        _constLegacyLight.inversePressed,
      ).l;
      final double errorL = OklchEngine.fromColor(_constLegacyLight.error).l;
      final double errorHoverL = OklchEngine.fromColor(
        _constLegacyLight.errorHover,
      ).l;

      expect(inverseL < canvasL, isTrue);
      expect(inverseHoverL - inverseL, closeTo(0.10, 0.01));
      expect(inversePressedL - inverseL, closeTo(0.18, 0.01));
      expect(errorHoverL - errorL, closeTo(0.04, 0.01));

      expect(
        _constLegacyLight.errorTint,
        equals(
          Color.alphaBlend(
            JustBrandPalette.errorLight.withValues(alpha: 0.08),
            JustBrandPalette.n985,
          ),
        ),
      );
      expect(
        _constLegacyLight.successTint,
        equals(
          Color.alphaBlend(
            JustBrandPalette.successLight.withValues(alpha: 0.08),
            JustBrandPalette.n985,
          ),
        ),
      );
      expect(
        _constLegacyLight.warningTint,
        equals(
          Color.alphaBlend(
            JustBrandPalette.warningLight.withValues(alpha: 0.08),
            JustBrandPalette.n985,
          ),
        ),
      );
    });

    test('legacy constructor shifts toward dark canvas in dark mode', () {
      // ignore: deprecated_member_use_from_same_package // Tests legacy dark shift math.
      const CustomColorScheme legacyDark = CustomColorScheme(
        background: JustBrandPalette.n155,
        card: JustBrandPalette.n192,
        elevated: JustBrandPalette.n227,
        muted: JustBrandPalette.n135,
        overlay: Color.fromRGBO(9, 8, 7, 0.72),
        textPrimary: JustBrandPalette.n955,
        textSecondary: JustBrandPalette.n815,
        textDisabled: JustBrandPalette.n500,
        textInverse: JustBrandPalette.n155,
        borderDefault: JustBrandPalette.n560,
        borderFocus: JustBrandPalette.n955,
        borderError: JustBrandPalette.errorDark,
        success: JustBrandPalette.successDark,
        warning: JustBrandPalette.warningDark,
        error: JustBrandPalette.errorDark,
        info: JustBrandPalette.n955,
      );

      final double inverseL = OklchEngine.fromColor(legacyDark.inverse).l;
      final double hoverL = OklchEngine.fromColor(legacyDark.inverseHover).l;
      final double pressedL = OklchEngine.fromColor(legacyDark.inversePressed)
          .l;
      final double errorL = OklchEngine.fromColor(legacyDark.error).l;
      final double errorHoverL = OklchEngine.fromColor(legacyDark.errorHover).l;

      expect(inverseL - hoverL, closeTo(0.10, 0.01));
      expect(inverseL - pressedL, closeTo(0.18, 0.01));
      expect(errorL - errorHoverL, closeTo(0.04, 0.01));

      // Clamping: when inverse/error lightness is closer than delta to canvas.
      // ignore: deprecated_member_use_from_same_package // Tests legacy clamp when near canvas lightness.
      const CustomColorScheme nearCanvas = CustomColorScheme(
        background: JustBrandPalette.n500,
        card: JustBrandPalette.n192,
        elevated: JustBrandPalette.n227,
        muted: JustBrandPalette.n135,
        overlay: Color.fromRGBO(9, 8, 7, 0.72),
        textPrimary: JustBrandPalette.n955,
        textSecondary: JustBrandPalette.n815,
        textDisabled: JustBrandPalette.n500,
        textInverse: JustBrandPalette.n155,
        borderDefault: JustBrandPalette.n560,
        borderFocus: JustBrandPalette.n560,
        borderError: JustBrandPalette.n560,
        success: JustBrandPalette.successDark,
        warning: JustBrandPalette.warningDark,
        error: JustBrandPalette.n500,
        info: JustBrandPalette.n955,
      );
      final double nearCanvasL = OklchEngine.fromColor(nearCanvas.canvas).l;
      final double clampedHoverL = OklchEngine.fromColor(
        nearCanvas.inverseHover,
      ).l;
      expect(clampedHoverL, closeTo(nearCanvasL, 0.01));
    });

    test('roles constructor matches light scheme and defaults scrim from textPrimary', () {
      expect(_constRolesLight, equals(JustColors.light()));
      expect(_constRolesLight.hashCode, equals(JustColors.light().hashCode));

      const CustomColorScheme omittedScrim = CustomColorScheme.roles(
        canvas: JustBrandPalette.n985,
        surface: JustBrandPalette.n1000,
        raised: JustBrandPalette.n1000,
        sunken: JustBrandPalette.n959,
        hoverFill: JustBrandPalette.n959,
        selection: JustBrandPalette.n905,
        textPrimary: JustBrandPalette.n174,
        textSecondary: JustBrandPalette.n376,
        textTertiary: JustBrandPalette.n431,
        textDisabled: JustBrandPalette.n660,
        onInverse: JustBrandPalette.n985,
        borderSubtle: JustBrandPalette.n905,
        borderControl: JustBrandPalette.n600,
        focusRing: JustBrandPalette.n174,
        inverse: JustBrandPalette.n174,
        inverseHover: JustBrandPalette.n285,
        inversePressed: JustBrandPalette.n349,
        error: JustBrandPalette.errorLight,
        errorHover: JustBrandPalette.errorHoverLight,
        errorTint: JustBrandPalette.errorTintLight,
        success: JustBrandPalette.successLight,
        successTint: JustBrandPalette.successTintLight,
        warning: JustBrandPalette.warningLight,
        warningTint: JustBrandPalette.warningTintLight,
      );
      expect(
        omittedScrim.scrim,
        equals(JustBrandPalette.n174.withValues(alpha: 0.48)),
      );
    });

    test('roles constructor defaults scrim to dark ink on dark canvas', () {
      const CustomColorScheme omittedDarkScrim = CustomColorScheme.roles(
        canvas: JustBrandPalette.n155,
        surface: JustBrandPalette.n192,
        raised: JustBrandPalette.n227,
        sunken: JustBrandPalette.n135,
        hoverFill: JustBrandPalette.n227,
        selection: JustBrandPalette.n349,
        textPrimary: JustBrandPalette.n955,
        textSecondary: JustBrandPalette.n815,
        textTertiary: JustBrandPalette.n745,
        textDisabled: JustBrandPalette.n500,
        onInverse: JustBrandPalette.n155,
        borderSubtle: JustBrandPalette.n285,
        borderControl: JustBrandPalette.n560,
        focusRing: JustBrandPalette.n955,
        inverse: JustBrandPalette.n955,
        inverseHover: JustBrandPalette.n861,
        inversePressed: JustBrandPalette.n799,
        error: JustBrandPalette.errorDark,
        errorHover: JustBrandPalette.errorHoverDark,
        errorTint: JustBrandPalette.errorTintDark,
        success: JustBrandPalette.successDark,
        successTint: JustBrandPalette.successTintDark,
        warning: JustBrandPalette.warningDark,
        warningTint: JustBrandPalette.warningTintDark,
      );
      expect(omittedDarkScrim.scrim, equals(JustColorSemanticDark.scrim));
    });

    test('copyWith recomputes derived roles on legacy scheme', () {
      const Color newCanvas = Color(0xFF102030);
      const Color newError = Color(0xFFCC3344);
      final CustomColorScheme updated = _constLegacyLight.copyWith(
        canvas: newCanvas,
        error: newError,
      );

      expect(
        updated.errorTint,
        equals(Color.alphaBlend(newError.withValues(alpha: 0.08), newCanvas)),
      );
      expect(
        updated.successTint,
        equals(
          Color.alphaBlend(
            JustBrandPalette.successLight.withValues(alpha: 0.08),
            newCanvas,
          ),
        ),
      );
      expect(
        updated.warningTint,
        equals(
          Color.alphaBlend(
            JustBrandPalette.warningLight.withValues(alpha: 0.08),
            newCanvas,
          ),
        ),
      );
      expect(updated.errorHover, isNot(equals(_constLegacyLight.errorHover)));
      expect(
        updated.inverseHover,
        isNot(equals(_constLegacyLight.inverseHover)),
      );
    });

    test('toString returns ASCII summary', () {
      final String s = _constRolesLight.toString();
      expect(s, contains('CustomColorScheme('));
      expect(s.codeUnits.every((int unit) => unit <= 127), isTrue);
    });

    test('copyWith updates any individual role and preserves all others', () {
      const Color override = Color(0xFF234567);
      expect(_constRolesLight.copyWith(), equals(_constRolesLight));

      final List<CustomColorScheme> variants = <CustomColorScheme>[
        _constRolesLight.copyWith(canvas: override),
        _constRolesLight.copyWith(surface: override),
        _constRolesLight.copyWith(raised: override),
        _constRolesLight.copyWith(sunken: override),
        _constRolesLight.copyWith(hoverFill: override),
        _constRolesLight.copyWith(scrim: override),
        _constRolesLight.copyWith(selection: override),
        _constRolesLight.copyWith(textPrimary: override),
        _constRolesLight.copyWith(textSecondary: override),
        _constRolesLight.copyWith(textTertiary: override),
        _constRolesLight.copyWith(textDisabled: override),
        _constRolesLight.copyWith(onInverse: override),
        _constRolesLight.copyWith(borderSubtle: override),
        _constRolesLight.copyWith(borderControl: override),
        _constRolesLight.copyWith(focusRing: override),
        _constRolesLight.copyWith(inverse: override),
        _constRolesLight.copyWith(inverseHover: override),
        _constRolesLight.copyWith(inversePressed: override),
        _constRolesLight.copyWith(error: override),
        _constRolesLight.copyWith(errorHover: override),
        _constRolesLight.copyWith(errorTint: override),
        _constRolesLight.copyWith(success: override),
        _constRolesLight.copyWith(successTint: override),
        _constRolesLight.copyWith(warning: override),
        _constRolesLight.copyWith(warningTint: override),
      ];

      expect(variants[0].canvas, equals(override));
      expect(variants[0].surface, equals(_constRolesLight.surface));
      expect(variants[24].warningTint, equals(override));
      expect(variants[24].warning, equals(_constRolesLight.warning));
      for (final CustomColorScheme variant in variants) {
        expect(variant == _constRolesLight, isFalse);
      }
    });

    test('equality and hashCode ignore deprecated constructor parameters', () {
      // ignore: deprecated_member_use_from_same_package // Tests equality ignores deprecated inputs.
      const CustomColorScheme variant = CustomColorScheme(
        background: JustBrandPalette.n985,
        card: JustBrandPalette.n1000,
        elevated: JustBrandPalette.n1000,
        muted: JustBrandPalette.n959,
        overlay: Color.fromRGBO(17, 16, 15, 0.48),
        textPrimary: JustBrandPalette.n174,
        textSecondary: JustBrandPalette.n376,
        textDisabled: JustBrandPalette.n660,
        textInverse: JustBrandPalette.n985,
        borderDefault: JustBrandPalette.n600,
        borderFocus: JustBrandPalette.n174,
        borderError: Color(0xFF112233),
        success: JustBrandPalette.successLight,
        warning: JustBrandPalette.warningLight,
        error: JustBrandPalette.errorLight,
        info: Color(0xFF445566),
      );

      expect(_constLegacyLight, equals(variant));
      expect(_constLegacyLight.hashCode, equals(variant.hashCode));
    });

    test('resolveSemantic ignores preset and uses Ink and Paper roles', () {
      for (final bool isDark in <bool>[false, true]) {
        final CustomColorScheme defaultResolved = _resolveFor(
          isDark,
          .default_,
          const Color(0xFF123456),
        );
        final CustomColorScheme neoResolved = _resolveFor(
          isDark,
          .neobrutalism,
          const Color(0xFF654321),
        );

        expect(defaultResolved, equals(neoResolved));
        expect(
          defaultResolved.textPrimary,
          equals(
            isDark
                ? JustColorSemanticDark.textPrimary
                : JustColorSemanticLight.textPrimary,
          ),
        );
        expect(
          defaultResolved.borderControl,
          equals(
            isDark
                ? JustColorSemanticDark.borderControl
                : JustColorSemanticLight.borderControl,
          ),
        );
      }
    });
  });
}

CustomColorScheme _resolveFor(bool isDark, JustThemePreset preset, Color info) {
  // ignore: deprecated_member_use_from_same_package // Verifies deprecated resolveSemantic ignores preset.
  return CustomColorScheme.resolveSemantic(
    background: isDark ? JustBrandPalette.n155 : JustBrandPalette.n985,
    card: isDark ? JustBrandPalette.n192 : JustBrandPalette.n1000,
    elevated: isDark ? JustBrandPalette.n227 : JustBrandPalette.n1000,
    muted: isDark ? JustBrandPalette.n135 : JustBrandPalette.n959,
    overlay: isDark
        ? JustColorSemanticDark.scrim
        : JustColorSemanticLight.scrim,
    borderFocus: isDark ? JustBrandPalette.n955 : JustBrandPalette.n174,
    success: isDark
        ? JustBrandPalette.successDark
        : JustBrandPalette.successLight,
    warning: isDark
        ? JustBrandPalette.warningDark
        : JustBrandPalette.warningLight,
    error: isDark ? JustBrandPalette.errorDark : JustBrandPalette.errorLight,
    info: info,
    isDark: isDark,
    preset: preset,
  );
}
