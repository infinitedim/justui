import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import 'contrast_contract_generated.dart';

Color _parseGeneratedColor(String value) {
  if (value == 'transparent') return const Color(0x00000000);
  if (value.startsWith('#')) {
    return Color(int.parse('FF${value.substring(1)}', radix: 16));
  }
  final RegExpMatch? match = RegExp(
    r'^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([0-9.]+)\)$',
  ).firstMatch(value);
  if (match == null) {
    throw FormatException('Unsupported generated color format: $value');
  }
  return Color.fromRGBO(
    int.parse(match.group(1)!),
    int.parse(match.group(2)!),
    int.parse(match.group(3)!),
    double.parse(match.group(4)!),
  );
}

Map<String, Color> _rolesAsMap(JustColorScheme scheme) => <String, Color>{
  'canvas': scheme.canvas,
  'surface': scheme.surface,
  'raised': scheme.raised,
  'sunken': scheme.sunken,
  'hoverFill': scheme.hoverFill,
  'scrim': scheme.scrim,
  'selection': scheme.selection,
  'textPrimary': scheme.textPrimary,
  'textSecondary': scheme.textSecondary,
  'textTertiary': scheme.textTertiary,
  'textDisabled': scheme.textDisabled,
  'onInverse': scheme.onInverse,
  'borderSubtle': scheme.borderSubtle,
  'borderControl': scheme.borderControl,
  'focusRing': scheme.focusRing,
  'inverse': scheme.inverse,
  'inverseHover': scheme.inverseHover,
  'inversePressed': scheme.inversePressed,
  'error': scheme.error,
  'errorHover': scheme.errorHover,
  'errorTint': scheme.errorTint,
  'success': scheme.success,
  'successTint': scheme.successTint,
  'warning': scheme.warning,
  'warningTint': scheme.warningTint,
};

String _presetKey(JustThemePreset preset) => switch (preset) {
  .default_ => 'default',
  .neobrutalism => 'neobrutalism',
};

void _expectGeneratedParity(
  String mode,
  String presetKey,
  Map<String, Color> schemeRoles,
) {
  final Map<String, String> expectedRoles = generatedRoles[mode]!;
  expect(schemeRoles.keys.toSet(), equals(expectedRoles.keys.toSet()));
  for (final MapEntry<String, String> entry in expectedRoles.entries) {
    final Color generated = _parseGeneratedColor(entry.value);
    expect(
      schemeRoles[entry.key],
      equals(generated),
      reason: '$mode.$presetKey.${entry.key} does not match generated role',
    );
  }
}

void _expectPartRules(String mode, String presetKey) {
  final Map<String, String> parts = generatedParts[presetKey]![mode]!;
  final Color primaryFg = _parseGeneratedColor(parts['primaryFg']!);
  final Color primaryBg = _parseGeneratedColor(parts['primaryBg']!);
  expect(primaryFg.isAccessibleAaaWith(primaryBg), isTrue);

  final Color selectedFg = _parseGeneratedColor(parts['selectedFg']!);
  final Color selectedBg = _parseGeneratedColor(parts['selectedBg']!);
  expect(selectedFg.isAccessibleAaaWith(selectedBg), isTrue);
}

void _expectTextAndStatusRules(Map<String, Color> roles) {
  const List<String> allSurfaces = <String>[
    'canvas',
    'surface',
    'sunken',
    'raised',
    'hoverFill',
  ];
  for (final String fg in <String>[
    'textPrimary',
    'textSecondary',
    'textTertiary',
  ]) {
    for (final String bg in allSurfaces) {
      expect(roles[fg]!.isAccessibleAaaWith(roles[bg]!), isTrue);
    }
  }
  for (final String tint in <String>[
    'selection',
    'errorTint',
    'successTint',
    'warningTint',
  ]) {
    expect(roles['textPrimary']!.isAccessibleAaaWith(roles[tint]!), isTrue);
  }
  for (final String fill in <String>[
    'inverse',
    'inverseHover',
    'inversePressed',
    'error',
    'errorHover',
  ]) {
    expect(roles['onInverse']!.isAccessibleAaaWith(roles[fill]!), isTrue);
  }
  for (final (String status, String tint) in <(String, String)>[
    ('error', 'errorTint'),
    ('success', 'successTint'),
    ('warning', 'warningTint'),
  ]) {
    for (final String bg in <String>[
      'canvas',
      'surface',
      'sunken',
      'raised',
      tint,
    ]) {
      expect(roles[status]!.isAccessibleAaaWith(roles[bg]!), isTrue);
    }
  }
}

void _expectBoundaryRules(Map<String, Color> roles) {
  for (final String bg in <String>[
    'canvas',
    'surface',
    'sunken',
    'raised',
    'hoverFill',
  ]) {
    expect(
      roles['borderControl']!.contrastRatioWith(roles[bg]!),
      greaterThanOrEqualTo(3.0),
    );
  }
  for (final String bg in <String>['canvas', 'surface', 'sunken', 'raised']) {
    expect(
      roles['focusRing']!.contrastRatioWith(roles[bg]!),
      greaterThanOrEqualTo(3.0),
    );
    expect(
      roles['inverse']!.contrastRatioWith(roles[bg]!),
      greaterThanOrEqualTo(3.0),
    );
  }
}

void _expectContractRules(
  String mode,
  String presetKey,
  Map<String, Color> roles,
) {
  _expectPartRules(mode, presetKey);
  _expectTextAndStatusRules(roles);
  _expectBoundaryRules(roles);
}

void _expectHandwrittenFloors(String mode, JustColorScheme scheme) {
  final List<Color> surfaces = <Color>[
    scheme.canvas,
    scheme.surface,
    scheme.raised,
    scheme.sunken,
    scheme.hoverFill,
  ];
  for (final Color bg in surfaces) {
    expect(
      scheme.textPrimary.contrastRatioWith(bg),
      greaterThanOrEqualTo(14.0),
      reason: '$mode textPrimary floor',
    );
    expect(
      scheme.textSecondary.contrastRatioWith(bg),
      greaterThanOrEqualTo(9.0),
      reason: '$mode textSecondary floor',
    );
    expect(
      scheme.textTertiary.contrastRatioWith(bg),
      greaterThanOrEqualTo(7.0),
      reason: '$mode textTertiary floor',
    );
    expect(
      scheme.borderControl.contrastRatioWith(bg),
      greaterThanOrEqualTo(3.4),
      reason: '$mode borderControl floor',
    );
    expect(
      scheme.error.contrastRatioWith(bg),
      greaterThanOrEqualTo(7.0),
      reason: '$mode error floor',
    );
    expect(
      scheme.success.contrastRatioWith(bg),
      greaterThanOrEqualTo(7.0),
      reason: '$mode success floor',
    );
    expect(
      scheme.warning.contrastRatioWith(bg),
      greaterThanOrEqualTo(7.0),
      reason: '$mode warning floor',
    );
  }
  expect(
    scheme.onInverse.contrastRatioWith(scheme.inverse),
    greaterThanOrEqualTo(17.0),
    reason: '$mode onInverse on inverse floor',
  );
}

void main() {
  test('generated contrast contract holds for all presets and modes', () {
    final Map<String, JustColorScheme> schemes = <String, JustColorScheme>{
      'light': JustColors.light(),
      'dark': JustColors.dark(),
    };
    for (final JustThemePreset preset in JustThemePreset.values) {
      final String presetKey = _presetKey(preset);
      for (final MapEntry<String, JustColorScheme> entry in schemes.entries) {
        final Map<String, Color> roles = _rolesAsMap(entry.value);
        _expectGeneratedParity(entry.key, presetKey, roles);
        _expectContractRules(entry.key, presetKey, roles);
      }
    }
  });

  test('hand-written contrast floor table holds independently', () {
    _expectHandwrittenFloors('light', JustColors.light());
    _expectHandwrittenFloors('dark', JustColors.dark());
  });

  test('isAccessibleAaaWith enforces 7.0 normal and 4.5 large thresholds', () {
    const Color canvas = JustBrandPalette.n985;
    expect(JustBrandPalette.n431.isAccessibleAaaWith(canvas), isTrue);
    expect(JustBrandPalette.n600.isAccessibleAaaWith(canvas), isFalse);
    const Color midGray = Color(0xFF737270);
    expect(midGray.isAccessibleAaaWith(canvas), isFalse);
    expect(midGray.isAccessibleAaaWith(canvas, largeText: true), isTrue);
  });
}
