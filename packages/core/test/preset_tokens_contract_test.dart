import 'dart:io';

import 'package:flutter/painting.dart'
    show
        Border,
        BorderRadius,
        BoxDecoration,
        BoxShadow,
        Color,
        FontWeight,
        Offset;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:material_ui/material_ui.dart' show Brightness;

CustomColorScheme _distinctRoles() => const CustomColorScheme.roles(
  canvas: Color(0xFFF0F1F2),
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

void _verifyDefaultPreset() {
  const JustPresetTokens t = DefaultPresetTokens();
  final CustomColorScheme c = _distinctRoles();
  const List<BoxShadow> base = <BoxShadow>[
    BoxShadow(
      offset: Offset(0.0, 4.0),
      blurRadius: 8.0,
      color: Color(0x11000000),
    ),
  ];
  expect(t.shadowOffset, Offset.zero);
  expect(t.resolvePressedShadows(base, isPressed: true), equals(base));
  expect(
    t.resolvePressedShadows(const <BoxShadow>[], isPressed: true),
    isEmpty,
  );
  expect(t.primaryEmphasis, JustPrimaryEmphasis.inverseFill);
  expect(t.resolveContainerBorderColor(c), c.borderSubtle);
  expect(t.resolveControlBorderColor(c), c.borderControl);
  expect(t.containerBorderWidth, 1.0);
  expect(t.focusRingWidth, 2.0);
  expect(t.focusRingGap, 2.0);
  expect(t.errorBorderWidth, 2.0);
  expect(t.defaultMotion, JustMotionProfile.standard);
  expect(t.selectedDropsShadow, isFalse);
  expect(t.usesHardOffsetShadows, isFalse);
  expect(t.usesSharpGeometry, isFalse);
  expect(t.usesSolidSelectedBorder, isFalse);
  expect(
    t.resolveControlTransitionDuration(JustMotionProfile.standard),
    JustMotionProfile.standard.fast,
  );
  expect(
    t.resolveControlTransitionDuration(JustMotionProfile.neobrutalism),
    JustMotionProfile.neobrutalism.fast,
  );
  expect(
    t.resolveSurfaceShadows(base, surfaceColor: c.inverse, colors: c),
    equals(base),
  );
  expect(
    t.resolveSurfaceShadows(base, surfaceColor: c.surface, colors: c),
    equals(base),
  );
  expect(t.secondaryShadowDepth, 0.0);
  expect(t.primaryLabelWeight, FontWeight.w500);
  // ignore: deprecated_member_use_from_same_package // Verifying deprecated bridge behavior.
  expect(t.showsDefaultBorder, isFalse);
  final JustPresetParts expected = JustPresetParts(
    primaryBg: c.inverse,
    primaryFg: c.onInverse,
    primaryBorder: c.inverse,
    secondaryBg: const Color(0x00000000),
    secondaryBorder: c.borderControl,
    containerBorder: c.borderSubtle,
    controlBorder: c.borderControl,
    shadowColor: c.textPrimary,
    selectedBg: c.inverse,
    selectedFg: c.onInverse,
  );
  expect(t.resolveParts(c), equals(expected));
  expect(t.resolveParts(c).hashCode, equals(expected.hashCode));
  expect(t.resolveHoverDecoration(c)?.color, c.hoverFill);
  expect(t.buildShadowScheme(c, Brightness.light), isA<InkShadowScheme>());
}

void _verifyNeobrutalismPreset() {
  const JustPresetTokens t = NeobrutalismPresetTokens();
  final CustomColorScheme c = _distinctRoles();
  const List<BoxShadow> base = <BoxShadow>[
    BoxShadow(offset: Offset(4.0, 4.0), color: Color(0xFF11100F)),
  ];
  expect(t.shadowOffset, const Offset(4.0, 4.0));
  expect(t.resolvePressedShadows(base, isPressed: false), equals(base));
  final List<BoxShadow> pressed = t.resolvePressedShadows(
    base,
    isPressed: true,
  );
  expect(pressed.single.offset, Offset.zero);
  expect(pressed.single.color, base.single.color);
  expect(t.primaryEmphasis, JustPrimaryEmphasis.elevatedSurface);
  expect(t.resolveContainerBorderColor(c), c.textPrimary);
  expect(t.resolveControlBorderColor(c), c.textPrimary);
  expect(t.containerBorderWidth, 2.5);
  expect(t.focusRingWidth, 2.5);
  expect(t.focusRingGap, 2.0);
  expect(t.errorBorderWidth, 3.0);
  expect(t.defaultMotion, JustMotionProfile.neobrutalism);
  expect(t.selectedDropsShadow, isTrue);
  expect(t.usesHardOffsetShadows, isTrue);
  expect(t.usesSharpGeometry, isTrue);
  expect(t.usesSolidSelectedBorder, isTrue);
  expect(
    t.resolveControlTransitionDuration(JustMotionProfile.neobrutalism),
    JustMotionProfile.neobrutalism.instant,
  );
  expect(
    t.resolveControlTransitionDuration(JustMotionProfile.standard),
    JustMotionProfile.standard.instant,
  );
  expect(
    t.resolveSurfaceShadows(base, surfaceColor: c.inverse, colors: c),
    isEmpty,
  );
  expect(
    t.resolveSurfaceShadows(base, surfaceColor: c.surface, colors: c),
    equals(base),
  );
  expect(t.secondaryShadowDepth, 2.0);
  expect(t.primaryLabelWeight, FontWeight.w700);
  // ignore: deprecated_member_use_from_same_package // Verifying deprecated bridge behavior.
  expect(t.showsDefaultBorder, isTrue);
  final JustPresetParts expected = JustPresetParts(
    primaryBg: c.surface,
    primaryFg: c.textPrimary,
    primaryBorder: c.textPrimary,
    secondaryBg: const Color(0x00000000),
    secondaryBorder: c.textPrimary,
    containerBorder: c.textPrimary,
    controlBorder: c.textPrimary,
    shadowColor: c.textPrimary,
    selectedBg: c.inverse,
    selectedFg: c.onInverse,
  );
  expect(t.resolveParts(c), equals(expected));
  final BoxDecoration? hover = t.resolveHoverDecoration(
    c,
    borderRadius: BorderRadius.zero,
  );
  expect(hover?.color, c.hoverFill);
  expect((hover?.border as Border?)?.top.color, c.textPrimary);
  expect((hover?.border as Border?)?.top.width, 2.5);
  expect(
    t.buildShadowScheme(c, Brightness.dark),
    equals(NeobrutalismShadowScheme(shadowColor: c.textPrimary)),
  );
}

void _verifyInkShadows() {
  final CustomColorScheme c = _distinctRoles();
  final InkShadowScheme light = InkShadowScheme(c, Brightness.light);
  final InkShadowScheme dark = InkShadowScheme(c, Brightness.dark);
  expect(<Object>[light.xs, light.sm, dark.xs, dark.sm], everyElement(isEmpty));
  for (final (List<BoxShadow> list, double elev) in <(List<BoxShadow>, double)>[
    (light.md, 4.0),
    (light.lg, 10.0),
    (light.xl, 20.0),
    (light.xxl, 25.0),
  ]) {
    expect(list.single.color, c.textPrimary.withValues(alpha: 0.06));
    expect(list.single.blurRadius, closeTo(elev * 2.0, 1e-6));
    expect(list.single.spreadRadius, 0.0);
  }
  for (final (List<BoxShadow> list, double elev) in <(List<BoxShadow>, double)>[
    (dark.md, 4.0),
    (dark.lg, 10.0),
    (dark.xl, 20.0),
    (dark.xxl, 25.0),
  ]) {
    expect(list.single.color, JustBrandPalette.inkShadowDark);
    expect(list.single.blurRadius, closeTo(elev * 2.0, 1e-6));
    expect(list.single.spreadRadius, 0.0);
  }
  expect(light == dark, isFalse);
  expect(light, equals(InkShadowScheme(c, Brightness.light)));
}

void _verifyNeoAndDeprecatedShadows() {
  // ignore: deprecated_member_use_from_same_package // Checking equality symmetry with legacy scheme.
  const DefaultShadowSchemeLight defLight = DefaultShadowSchemeLight();
  final InkShadowScheme inkLight = InkShadowScheme(
    JustColors.light(),
    Brightness.light,
  );
  expect(inkLight == defLight, isFalse);
  expect(defLight == inkLight, isFalse);
  const NeobrutalismShadowScheme neo = NeobrutalismShadowScheme(
    shadowColor: Color(0xFF11100F),
  );
  expect(
    <Offset>[
      neo.xs.single.offset,
      neo.sm.single.offset,
      neo.md.single.offset,
      neo.lg.single.offset,
      neo.xl.single.offset,
      neo.xxl.single.offset,
    ],
    const <Offset>[
      Offset(2, 2),
      Offset(4, 4),
      Offset(6, 6),
      Offset(8, 8),
      Offset(10, 10),
      Offset(12, 12),
    ],
  );
  // ignore: deprecated_member_use_from_same_package // Verifying deprecated compatibility.
  expect(defLight.md, equals(JustShadows.md));
  // ignore: deprecated_member_use_from_same_package // Verifying deprecated compatibility.
  expect(const DefaultShadowSchemeDark().md, equals(JustShadows.mdDark));
  // ignore: deprecated_member_use_from_same_package // Verifying deprecated compatibility.
  expect(
    const TintedShadowScheme(seedColor: Color(0xFF3B82F6), isDark: false).md,
    isNotEmpty,
  );
  final String src = File('lib/src/theme/schemes/shadow_scheme.dart')
      .readAsStringSync();
  expect(src.contains('0xFF000000'), isFalse);
}

/// Synthetic preset decoupling sharp geometry and solid selected borders from
/// hard-offset shadows and instant control transitions.
class _FlatSharpPresetTokens extends DefaultPresetTokens {
  const _FlatSharpPresetTokens();

  @override
  bool get usesSharpGeometry => true;

  @override
  bool get usesSolidSelectedBorder => true;

  @override
  BorderRadius resolveBorderRadius(
    JustRadiusScheme radius, {
    bool isPill = false,
    bool isCircle = false,
  }) => (isPill || isCircle) ? .all(radius.full) : .zero;
}

/// Synthetic preset proving a non-zero [shadowOffset] and [selectedDropsShadow]
/// remain decoupled from [usesHardOffsetShadows] and corner/selection flags.
class _SoftOffsetPresetTokens extends DefaultPresetTokens {
  const _SoftOffsetPresetTokens();

  @override
  Offset get shadowOffset => const Offset(0.0, 4.0);

  @override
  bool get selectedDropsShadow => true;
}

void _verifyDecoupledSyntheticPresets() {
  final CustomColorScheme c = _distinctRoles();
  const List<BoxShadow> base = <BoxShadow>[
    BoxShadow(offset: Offset(0.0, 4.0), color: Color(0xFF11100F)),
  ];

  const JustPresetTokens flatSharp = _FlatSharpPresetTokens();
  expect(flatSharp.shadowOffset, Offset.zero);
  expect(flatSharp.usesHardOffsetShadows, isFalse);
  expect(flatSharp.usesSharpGeometry, isTrue);
  expect(flatSharp.usesSolidSelectedBorder, isTrue);
  expect(
    flatSharp.resolveControlTransitionDuration(JustMotionProfile.standard),
    JustMotionProfile.standard.fast,
  );
  expect(
    flatSharp.resolveSurfaceShadows(base, surfaceColor: c.inverse, colors: c),
    equals(base),
  );

  const JustPresetTokens softOffset = _SoftOffsetPresetTokens();
  expect(softOffset.shadowOffset, const Offset(0.0, 4.0));
  expect(softOffset.usesHardOffsetShadows, isFalse);
  expect(softOffset.usesSharpGeometry, isFalse);
  expect(softOffset.usesSolidSelectedBorder, isFalse);
  expect(
    softOffset.resolveControlTransitionDuration(JustMotionProfile.standard),
    JustMotionProfile.standard.fast,
  );
  expect(
    softOffset.resolveSurfaceShadows(base, surfaceColor: c.inverse, colors: c),
    isEmpty,
  );
  expect(
    softOffset.resolveSurfaceShadows(base, surfaceColor: c.surface, colors: c),
    equals(base),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test('AC-P3.1 & AC-P3.2 DefaultPresetTokens', _verifyDefaultPreset);
  test('AC-P3.1 & AC-P3.2 NeobrutalismPresetTokens', _verifyNeobrutalismPreset);
  test('Decoupled semantic preset behaviors', _verifyDecoupledSyntheticPresets);
  test('AC-P3.3 InkShadowScheme', _verifyInkShadows);
  test(
    'AC-P3.3 Neobrutalism and deprecated shadow schemes',
    _verifyNeoAndDeprecatedShadows,
  );
}
