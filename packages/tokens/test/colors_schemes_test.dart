import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Semantic Colors & Color Scheme Validation', () {
    test('Light and Dark semantic schemes match specification', () {
      _expectLightSemanticRoles();
      _expectLightDeprecatedSemanticAliases();
      _expectDarkSemanticRoles();
      _expectDarkDeprecatedSemanticAliases();
    });

    test('CustomColorScheme constructor and resolveSemantic factory', () {
      _expectLegacyCustomColorScheme();
      _expectResolveSemanticPresetAgnostic(isDark: false);
      _expectResolveSemanticPresetAgnostic(isDark: true);
    });

    test(
      'JustColorScheme operator == exercises all 25 role inequality branches',
      () {
        final JustColorScheme light = JustColors.light();
        final CustomColorScheme base = _copyRoleScheme(light);
        expect(base == light, isTrue);
        expect(light == base, isTrue);
        expect(base == Object(), isFalse);

        const Color diff = Color(0xFF123456);
        for (final CustomColorScheme variant in _roleInequalityVariants(
          base,
          diff,
        )) {
          expect(light == variant, isFalse);
        }
      },
    );
  });
}

void _expectLightSemanticRoles() {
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
  expect(JustColorSemanticLight.textSecondary, equals(JustBrandPalette.n376));
  expect(JustColorSemanticLight.textTertiary, equals(JustBrandPalette.n431));
  expect(JustColorSemanticLight.textDisabled, equals(JustBrandPalette.n660));
  expect(JustColorSemanticLight.onInverse, equals(JustBrandPalette.n985));
  expect(JustColorSemanticLight.borderSubtle, equals(JustBrandPalette.n905));
  expect(JustColorSemanticLight.borderControl, equals(JustBrandPalette.n600));
  expect(JustColorSemanticLight.focusRing, equals(JustBrandPalette.n174));
  expect(JustColorSemanticLight.inverse, equals(JustBrandPalette.n174));
  expect(JustColorSemanticLight.inverseHover, equals(JustBrandPalette.n285));
  expect(JustColorSemanticLight.inversePressed, equals(JustBrandPalette.n349));
  expect(JustColorSemanticLight.error, equals(JustBrandPalette.errorLight));
  expect(
    JustColorSemanticLight.errorHover,
    equals(JustBrandPalette.errorHoverLight),
  );
  expect(
    JustColorSemanticLight.errorTint,
    equals(JustBrandPalette.errorTintLight),
  );
  expect(JustColorSemanticLight.success, equals(JustBrandPalette.successLight));
  expect(
    JustColorSemanticLight.successTint,
    equals(JustBrandPalette.successTintLight),
  );
  expect(JustColorSemanticLight.warning, equals(JustBrandPalette.warningLight));
  expect(
    JustColorSemanticLight.warningTint,
    equals(JustBrandPalette.warningTintLight),
  );
}

void _expectLightDeprecatedSemanticAliases() {
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.background, equals(JustBrandPalette.n985));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.card, equals(JustBrandPalette.n1000));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.elevated, equals(JustBrandPalette.n1000));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.muted, equals(JustBrandPalette.n959));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.overlay, equals(JustColorSemanticLight.scrim));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.textInverse, equals(JustBrandPalette.n985));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.borderDefault, equals(JustBrandPalette.n600));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.borderFocus, equals(JustBrandPalette.n174));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(
    JustColorSemanticLight.borderError,
    equals(JustBrandPalette.errorLight),
  );
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticLight.info, equals(JustBrandPalette.n174));
}

void _expectDarkSemanticRoles() {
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
  expect(JustColorSemanticDark.textSecondary, equals(JustBrandPalette.n815));
  expect(JustColorSemanticDark.textTertiary, equals(JustBrandPalette.n745));
  expect(JustColorSemanticDark.textDisabled, equals(JustBrandPalette.n500));
  expect(JustColorSemanticDark.onInverse, equals(JustBrandPalette.n155));
  expect(JustColorSemanticDark.borderSubtle, equals(JustBrandPalette.n285));
  expect(JustColorSemanticDark.borderControl, equals(JustBrandPalette.n560));
  expect(JustColorSemanticDark.focusRing, equals(JustBrandPalette.n955));
  expect(JustColorSemanticDark.inverse, equals(JustBrandPalette.n955));
  expect(JustColorSemanticDark.inverseHover, equals(JustBrandPalette.n861));
  expect(JustColorSemanticDark.inversePressed, equals(JustBrandPalette.n799));
  expect(JustColorSemanticDark.error, equals(JustBrandPalette.errorDark));
  expect(
    JustColorSemanticDark.errorHover,
    equals(JustBrandPalette.errorHoverDark),
  );
  expect(
    JustColorSemanticDark.errorTint,
    equals(JustBrandPalette.errorTintDark),
  );
  expect(JustColorSemanticDark.success, equals(JustBrandPalette.successDark));
  expect(
    JustColorSemanticDark.successTint,
    equals(JustBrandPalette.successTintDark),
  );
  expect(JustColorSemanticDark.warning, equals(JustBrandPalette.warningDark));
  expect(
    JustColorSemanticDark.warningTint,
    equals(JustBrandPalette.warningTintDark),
  );
}

void _expectDarkDeprecatedSemanticAliases() {
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.background, equals(JustBrandPalette.n155));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.card, equals(JustBrandPalette.n192));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.elevated, equals(JustBrandPalette.n227));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.muted, equals(JustBrandPalette.n135));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.overlay, equals(JustColorSemanticDark.scrim));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.textInverse, equals(JustBrandPalette.n155));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.borderDefault, equals(JustBrandPalette.n560));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.borderFocus, equals(JustBrandPalette.n955));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.borderError, equals(JustBrandPalette.errorDark));
  // ignore: deprecated_member_use_from_same_package // Tests deprecated semantic alias.
  expect(JustColorSemanticDark.info, equals(JustBrandPalette.n955));
}

void _expectLegacyCustomColorScheme() {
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
}

CustomColorScheme _resolveLegacySemantic(
  JustThemePreset preset, {
  required bool isDark,
}) {
  // ignore: deprecated_member_use_from_same_package // Tests deprecated resolveSemantic compatibility.
  return CustomColorScheme.resolveSemantic(
    background: isDark
        ? JustColorSemanticDark.canvas
        : JustColorSemanticLight.canvas,
    card: isDark
        ? JustColorSemanticDark.surface
        : JustColorSemanticLight.surface,
    elevated: isDark
        ? JustColorSemanticDark.raised
        : JustColorSemanticLight.raised,
    muted: isDark
        ? JustColorSemanticDark.sunken
        : JustColorSemanticLight.sunken,
    overlay: isDark
        ? JustColorSemanticDark.scrim
        : JustColorSemanticLight.scrim,
    borderFocus: isDark
        ? JustColorSemanticDark.inverse
        : JustColorSemanticLight.inverse,
    success: isDark
        ? JustColorSemanticDark.success
        : JustColorSemanticLight.success,
    warning: isDark
        ? JustColorSemanticDark.warning
        : JustColorSemanticLight.warning,
    error: isDark ? JustColorSemanticDark.error : JustColorSemanticLight.error,
    info: isDark
        ? JustColorSemanticDark.textPrimary
        : JustColorSemanticLight.textPrimary,
    isDark: isDark,
    preset: preset,
  );
}

void _expectResolveSemanticPresetAgnostic({required bool isDark}) {
  final CustomColorScheme defaultResolved = _resolveLegacySemantic(
    .default_,
    isDark: isDark,
  );
  final CustomColorScheme neoResolved = _resolveLegacySemantic(
    .neobrutalism,
    isDark: isDark,
  );
  expect(neoResolved, equals(defaultResolved));
  expect(
    defaultResolved.textPrimary,
    equals(
      isDark
          ? JustColorSemanticDark.textPrimary
          : JustColorSemanticLight.textPrimary,
    ),
  );
  expect(
    defaultResolved.onInverse,
    equals(
      isDark
          ? JustColorSemanticDark.onInverse
          : JustColorSemanticLight.onInverse,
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

CustomColorScheme _copyRoleScheme(JustColorScheme source) =>
    CustomColorScheme.roles(
      canvas: source.canvas,
      surface: source.surface,
      raised: source.raised,
      sunken: source.sunken,
      hoverFill: source.hoverFill,
      scrim: source.scrim,
      selection: source.selection,
      textPrimary: source.textPrimary,
      textSecondary: source.textSecondary,
      textTertiary: source.textTertiary,
      textDisabled: source.textDisabled,
      onInverse: source.onInverse,
      borderSubtle: source.borderSubtle,
      borderControl: source.borderControl,
      focusRing: source.focusRing,
      inverse: source.inverse,
      inverseHover: source.inverseHover,
      inversePressed: source.inversePressed,
      error: source.error,
      errorHover: source.errorHover,
      errorTint: source.errorTint,
      success: source.success,
      successTint: source.successTint,
      warning: source.warning,
      warningTint: source.warningTint,
    );

List<CustomColorScheme> _roleInequalityVariants(
  CustomColorScheme base,
  Color diff,
) => <CustomColorScheme>[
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
