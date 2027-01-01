import 'dart:io';

import 'package:flutter/painting.dart' show Color, Offset;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:material_ui/material_ui.dart'
    show Brightness, ColorScheme, OutlineInputBorder, ThemeData;

void _expectContrastContract(JustColorScheme c, JustPresetTokens tokens) {
  final List<Color> surfaces = <Color>[c.canvas, c.surface, c.sunken, c.raised];
  for (final Color bg in <Color>[...surfaces, c.hoverFill]) {
    expect(c.textPrimary.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.textSecondary.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.textTertiary.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.borderControl.contrastRatioWith(bg), greaterThanOrEqualTo(3.0));
  }
  for (final Color bg in <Color>[
    c.selection,
    c.errorTint,
    c.successTint,
    c.warningTint,
  ]) {
    expect(c.textPrimary.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
  }
  for (final Color bg in <Color>[
    c.inverse,
    c.inverseHover,
    c.inversePressed,
    c.error,
    c.errorHover,
  ]) {
    expect(c.onInverse.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
  }
  for (final Color bg in surfaces) {
    expect(c.error.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.success.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.warning.contrastRatioWith(bg), greaterThanOrEqualTo(7.0));
    expect(c.focusRing.contrastRatioWith(bg), greaterThanOrEqualTo(3.0));
    expect(c.inverse.contrastRatioWith(bg), greaterThanOrEqualTo(3.0));
  }
  expect(c.error.contrastRatioWith(c.errorTint), greaterThanOrEqualTo(7.0));
  expect(c.success.contrastRatioWith(c.successTint), greaterThanOrEqualTo(7.0));
  expect(c.warning.contrastRatioWith(c.warningTint), greaterThanOrEqualTo(7.0));
  final JustPresetParts p = tokens.resolveParts(c);
  expect(p.primaryFg.contrastRatioWith(p.primaryBg), greaterThanOrEqualTo(7.0));
  expect(
    p.selectedFg.contrastRatioWith(p.selectedBg),
    greaterThanOrEqualTo(7.0),
  );
}

CustomColorScheme _distinctDarkRoles() => const CustomColorScheme.roles(
  canvas: Color(0xFF101112),
  surface: Color(0xFFE1E2E3),
  raised: Color(0xFFD2D3D4),
  sunken: Color(0xFFC3C4C5),
  hoverFill: Color(0xFFB4B5B6),
  scrim: Color(0x88121314),
  selection: Color(0xFFA5A6A7),
  textPrimary: Color(0xFF212223),
  textSecondary: Color(0xFF313233),
  textTertiary: Color(0xFF414243),
  textDisabled: Color(0xFF515253),
  onInverse: Color(0xFFFAF9F8),
  borderSubtle: Color(0xFF616263),
  borderControl: Color(0xFF717273),
  focusRing: Color(0xFF818283),
  inverse: Color(0xFF191A1B),
  inverseHover: Color(0xFF292A2B),
  inversePressed: Color(0xFF393A3B),
  error: Color(0xFF901114),
  errorHover: Color(0xFF9A1F1D),
  errorTint: Color(0xFFFEF0EE),
  success: Color(0xFF115629),
  successTint: Color(0xFFEDF6EE),
  warning: Color(0xFF723F00),
  warningTint: Color(0xFFFAF2E9),
);

void _verifyTint() {
  expect(const JustTint(), equals(JustTint.warm));
  expect(JustTint.warm.hue, 80.0);
  expect(JustTint.warm.chroma, 0.0035);
  expect(JustTint.graphite.hue, 260.0);
  expect(() => JustTint(hue: -0.01), throwsAssertionError);
  expect(() => JustTint(hue: 360.0), throwsAssertionError);
  expect(() => JustTint(hue: double.nan), throwsAssertionError);
  expect(() => JustTint(chroma: -0.001), throwsAssertionError);
  expect(() => JustTint(chroma: 0.011), throwsAssertionError);
  expect(() => JustTint(chroma: double.nan), throwsAssertionError);
  expect(
    JustTint.clamped(hue: -10.0, chroma: -1.0),
    equals(const JustTint(hue: 350.0, chroma: 0.0)),
  );
  expect(
    JustTint.clamped(hue: 360.0, chroma: 0.5),
    equals(const JustTint(hue: 0.0, chroma: 0.010)),
  );
  expect(
    JustTint.clamped(hue: double.infinity, chroma: double.infinity),
    equals(const JustTint(hue: 80.0, chroma: 0.010)),
  );
  expect(JustTint.clamped(chroma: double.negativeInfinity).chroma, 0.0);
  expect(JustTint.clamped(hue: -1e-17).hue, inInclusiveRange(0.0, 359.999999));
  final JustTint nanTint = JustTint.clamped(
    hue: double.nan,
    chroma: double.nan,
  );
  expect(nanTint.hue.isFinite && nanTint.chroma.isFinite, isTrue);
  const JustTint posZero = JustTint(hue: 0.0, chroma: 0.0);
  const JustTint negZero = JustTint(hue: 0.0, chroma: -0.0);
  expect(negZero, equals(posZero));
  expect(negZero.hashCode, equals(posZero.hashCode));
  expect(
    File('lib/just_ui_core.dart').readAsStringSync().contains('tint.dart'),
    isFalse,
  );
  expect(
    File('lib/src/theme/theme_data.dart')
        .readAsStringSync()
        .contains("export 'tint.dart';"),
    isTrue,
  );
}

void _verifyInkAndPaperVariants() {
  final String themeSrc = File('lib/src/theme/theme_data.dart')
      .readAsStringSync();
  expect(themeSrc.contains('preset =='), isFalse);
  expect(JustThemeData.light.shadowOffset, Offset.zero);
  expect(JustThemeData.neobrutalismLight.shadowOffset, const Offset(4.0, 4.0));
  for (final Brightness b in Brightness.values) {
    for (final JustThemePreset p in JustThemePreset.values) {
      final JustThemeData warm = JustThemeData.inkAndPaper(
        brightness: b,
        preset: p,
      );
      final JustColorScheme expectedBase = b == Brightness.light
          ? JustColors.light()
          : JustColors.dark();
      expect(identical(warm.colors, expectedBase), isTrue);
      expect(warm.animations, equals(p.tokens.defaultMotion));
      _expectContrastContract(warm.colors, p.tokens);
      final JustThemeData graphite = JustThemeData.inkAndPaper(
        brightness: b,
        preset: p,
        tint: JustTint.graphite,
      );
      expect(graphite.colors.error, expectedBase.error);
      expect(graphite.colors.success, expectedBase.success);
      expect(graphite.colors.warning, expectedBase.warning);
      if (b == Brightness.light) {
        expect(graphite.colors.surface, const Color(0xFFFFFFFF));
        expect(graphite.colors.raised, const Color(0xFFFFFFFF));
      }
      expect(
        graphite.colors.canvas,
        equals(
          OklchEngine.toColor(
            OklchColor(b == Brightness.light ? 0.985 : 0.155, 0.0035, 260.0),
          ),
        ),
      );
      _expectContrastContract(graphite.colors, p.tokens);
    }
  }
  final JustThemeData reduced = JustThemeData.inkAndPaper(
    brightness: Brightness.light,
    preset: JustThemePreset.neobrutalism,
    animations: JustMotionProfile.reduced,
  );
  expect(reduced.animations, JustMotionProfile.reduced);
}

void _verifyHueSweepAndFromSeed() {
  for (final double chroma in <double>[0.0, 0.0035, 0.006, 0.010]) {
    for (int hue = 0; hue < 360; hue += 5) {
      for (final Brightness b in Brightness.values) {
        final JustThemeData t = JustThemeData.inkAndPaper(
          brightness: b,
          tint: JustTint(hue: hue.toDouble(), chroma: chroma),
        );
        _expectContrastContract(t.colors, t.presetTokens);
      }
    }
  }
  // ignore: deprecated_member_use_from_same_package // Testing deprecated Option D behavior.
  final JustThemeData blue = JustThemeData.fromSeed(
    const Color(0xFF3B82F6),
    preset: JustThemePreset.neobrutalism,
    colorSpace: JustColorSpaceEngine.hsluv,
  );
  final double blueHue = OklchEngine.fromColor(const Color(0xFF3B82F6)).h;
  expect(
    blue,
    equals(
      JustThemeData.inkAndPaper(
        brightness: Brightness.light,
        preset: JustThemePreset.neobrutalism,
        tint: JustTint(hue: blueHue),
      ),
    ),
  );
  // ignore: deprecated_member_use_from_same_package // Testing deprecated Option D neutral fallback.
  expect(
    JustThemeData.fromSeed(const Color(0xFF808080), isDark: true),
    equals(
      JustThemeData.inkAndPaper(
        brightness: Brightness.dark,
        tint: JustTint.warm,
      ),
    ),
  );
  // ignore: deprecated_member_use_from_same_package // Testing reduced motion preservation.
  final JustThemeData reducedSeed = JustThemeData.fromSeed(
    const Color(0xFF3B82F6),
    preset: JustThemePreset.neobrutalism,
    animations: JustMotionProfile.reduced,
  );
  expect(reducedSeed.animations, JustMotionProfile.reduced);
}

void _verifyHighContrast() {
  for (final JustThemeData base in <JustThemeData>[
    JustThemeData.light,
    JustThemeData.dark,
    JustThemeData.neobrutalismLight,
    JustThemeData.neobrutalismDark,
  ]) {
    final JustThemeData hc = base.applyHighContrastOverrides();
    expect(hc.colors.canvas, base.colors.canvas);
    expect(hc.colors.surface, base.colors.surface);
    expect(hc.colors.raised, base.colors.raised);
    expect(hc.colors.sunken, base.colors.sunken);
    expect(hc.colors.error, base.colors.error);
    expect(hc.colors.success, base.colors.success);
    expect(hc.colors.warning, base.colors.warning);
    expect(hc.colors.textSecondary, base.colors.textPrimary);
    expect(hc.colors.textTertiary, base.colors.textPrimary);
    expect(hc.colors.borderSubtle, base.colors.borderControl);
    expect(hc.colors.borderControl, base.colors.textPrimary);
    expect(hc.colors.inverseHover, base.colors.inverse);
    expect(hc.colors.inversePressed, base.colors.inverse);
    expect(hc.colors.canvas, isNot(const Color(0xFF000000)));
    expect(hc.colors.canvas, isNot(const Color(0xFFFFFFFF)));
    expect(hc.preset, base.preset);
  }
}

void _verifyMaterialBridge() {
  final CustomColorScheme c = _distinctDarkRoles();
  final ThemeData m = JustThemeData(
    colors: c,
    shadows: InkShadowScheme(c, Brightness.dark),
  ).toThemeData();
  final ColorScheme cs = m.colorScheme;
  expect(cs.primary, c.inverse);
  expect(cs.secondary, c.inverse);
  expect(cs.onPrimary, c.onInverse);
  expect(cs.onSecondary, c.onInverse);
  expect(cs.error, c.error);
  expect(cs.onError, c.onInverse);
  expect(cs.surface, c.surface);
  expect(cs.onSurface, c.textPrimary);
  expect(cs.outline, c.borderControl);
  expect(cs.outlineVariant, c.borderSubtle);
  expect(cs.surfaceContainerHighest, c.sunken);
  expect(cs.inverseSurface, c.inverse);
  expect(cs.onInverseSurface, c.onInverse);
  expect(cs.scrim, c.scrim);
  expect(cs.surfaceTint, const Color(0x00000000));
  expect(m.scaffoldBackgroundColor, c.canvas);
  expect(m.cardColor, c.surface);
  expect(m.dialogTheme.backgroundColor, c.raised);
  expect(m.dividerColor, c.borderSubtle);
  expect(m.textSelectionTheme.selectionColor, c.selection);
  expect(m.textSelectionTheme.cursorColor, c.textPrimary);
  expect(m.textSelectionTheme.selectionHandleColor, c.textPrimary);
  final OutlineInputBorder enabled =
      m.inputDecorationTheme.enabledBorder! as OutlineInputBorder;
  expect(enabled.borderSide.color, c.borderControl);
  expect(enabled.borderSide.width, 1.0);
  final OutlineInputBorder focused =
      m.inputDecorationTheme.focusedBorder! as OutlineInputBorder;
  expect(focused.borderSide.color, c.focusRing);
  expect(focused.borderSide.width, 2.0);
  final OutlineInputBorder err =
      m.inputDecorationTheme.errorBorder! as OutlineInputBorder;
  expect(err.borderSide.color, c.error);
  expect(err.borderSide.width, 2.0);
  expect(
    File('lib/src/theme/theme_data_material.dart')
        .readAsLinesSync()
        .contains('        // CLI:REGISTER_EXTENSIONS'),
    isTrue,
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test('legacy const shadow constructor uses the light ink token', () {
    const NeobrutalismShadowScheme shadows = NeobrutalismShadowScheme();
    expect(shadows.md.single.color, JustBrandPalette.n174);
    final JustThemeData dark = JustThemeData.inkAndPaper(
      brightness: .dark,
      preset: .neobrutalism,
    );
    expect(dark.shadows.md.single.color, dark.colors.textPrimary);
  });
  test(
    'AC-P3.4 JustTint constants, assertions, clamping, and equality',
    _verifyTint,
  );
  test(
    'AC-P3.5 inkAndPaper variants and warm zero-alloc',
    _verifyInkAndPaperVariants,
  );
  test('AC-P3.5 Hue sweep and fromSeed Option D', _verifyHueSweepAndFromSeed);
  test('AC-P3.6 applyHighContrastOverrides Spec 5.6', _verifyHighContrast);
  test('AC-P3.7 Material bridge FR-3.6 and CLI anchor', _verifyMaterialBridge);
}
