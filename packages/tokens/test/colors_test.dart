import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Raw Color Palette & Static Tokens', () {
    test(
      'Raw palette colors and JustColors static constants are valid ARGB',
      _testRawPaletteColors,
    );
    test(
      'JustColors factory methods return correct scheme instances',
      _testJustColorsFactories,
    );
  });
}

void _testRawPaletteColors() {
  final List<(Color, Color)> pairs = _allLegacyPalettePairs();
  expect(pairs, hasLength(68));
  for (final (Color alias, Color raw) in pairs) {
    expect(raw.toARGB32(), greaterThanOrEqualTo(0x00000000));
    expect(raw.toARGB32(), lessThanOrEqualTo(0xFFFFFFFF));
    expect(alias, equals(raw));
  }
}

void _testJustColorsFactories() {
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
  expect(JustColors.neobrutalismLightScheme, equals(JustColors.lightScheme));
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
}

List<(Color, Color)> _baseAndNeutralPalettePairs() => <(Color, Color)>[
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
];

List<(Color, Color)> _primaryPalettePairs() => <(Color, Color)>[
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
];

List<(Color, Color)> _successAndWarningPalettePairs() => <(Color, Color)>[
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
];

List<(Color, Color)> _errorAndInfoPalettePairs() => <(Color, Color)>[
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

List<(Color, Color)> _allLegacyPalettePairs() => <(Color, Color)>[
  ..._baseAndNeutralPalettePairs(),
  ..._primaryPalettePairs(),
  ..._successAndWarningPalettePairs(),
  ..._errorAndInfoPalettePairs(),
];
