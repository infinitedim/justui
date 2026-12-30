import 'dart:io';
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

Color _resolveRuleColor(
  String token,
  Map<String, Color> roles,
  Map<String, String> parts,
) {
  if (token.startsWith('part:')) {
    return _parseGeneratedColor(parts[token.substring(5)]!);
  }
  return roles[token]!;
}

void _expectContractRules(
  String mode,
  String presetKey,
  Map<String, Color> roles,
) {
  final Map<String, String> parts = generatedParts[presetKey]![mode]!;
  for (final Map<String, Object> rule in generatedContrastRules) {
    final List<String>? ruleModes = rule['modes'] as List<String>?;
    if (ruleModes != null && !ruleModes.contains(mode)) continue;
    final List<String>? rulePresets = rule['presets'] as List<String>?;
    if (rulePresets != null && !rulePresets.contains(presetKey)) continue;
    final String fgName = rule['fg'] as String;
    final List<String> backgrounds = rule['on'] as List<String>;
    final double min = rule['min'] as double;
    final Color fg = _resolveRuleColor(fgName, roles, parts);
    for (final String bgName in backgrounds) {
      final Color bg = _resolveRuleColor(bgName, roles, parts);
      expect(
        fg.contrastRatioWith(bg),
        greaterThanOrEqualTo(min),
        reason: '$presetKey/$mode: $fgName on $bgName must be >= $min',
      );
    }
  }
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

  test('selection keeps textPrimary >= 7.0 and locks warning ratios', () {
    final Map<String, JustColorScheme> schemes = <String, JustColorScheme>{
      'light': JustColors.light(),
      'dark': JustColors.dark(),
    };
    for (final JustThemePreset preset in JustThemePreset.values) {
      final String presetKey = _presetKey(preset);
      for (final MapEntry<String, JustColorScheme> entry in schemes.entries) {
        final JustColorScheme scheme = entry.value;
        expect(
          scheme.textPrimary.contrastRatioWith(scheme.selection),
          greaterThanOrEqualTo(7.0),
          reason: '$presetKey/${entry.key}: textPrimary on selection >= 7.0',
        );
      }
    }
    final JustColorScheme light = JustColors.light();
    final JustColorScheme dark = JustColors.dark();
    expect(
      light.textPrimary.contrastRatioWith(light.selection).toStringAsFixed(2),
      '14.30',
    );
    expect(
      dark.textPrimary.contrastRatioWith(dark.selection).toStringAsFixed(2),
      '9.98',
    );
    expect(
      dark.textSecondary.contrastRatioWith(dark.selection).toStringAsFixed(2),
      '6.40',
    );
    expect(
      light.textTertiary.contrastRatioWith(light.selection).toStringAsFixed(2),
      '6.07',
    );
    expect(
      dark.textTertiary.contrastRatioWith(dark.selection).toStringAsFixed(2),
      '5.02',
    );
    for (final (JustColorScheme scheme, String label)
        in <(JustColorScheme, String)>[(light, 'light'), (dark, 'dark')]) {
      for (final Color status in <Color>[
        scheme.error,
        scheme.success,
        scheme.warning,
      ]) {
        final double ratio = status.contrastRatioWith(scheme.selection);
        expect(ratio, inInclusiveRange(5.86, 6.95), reason: '$label status');
      }
    }
    expect(
      light.borderControl.contrastRatioWith(light.selection).toStringAsFixed(2),
      '2.97',
    );
    expect(
      dark.borderControl.contrastRatioWith(dark.selection).toStringAsFixed(2),
      '2.44',
    );
  });

  test('translucent scrim composite contrast ratios hold across surfaces', () {
    final JustColorScheme light = JustColors.light();
    final JustColorScheme dark = JustColors.dark();
    final List<Color> lightSurfaces = <Color>[
      light.canvas,
      light.surface,
      light.sunken,
      light.raised,
      light.hoverFill,
    ];
    for (final Color backdrop in lightSurfaces) {
      final Color composited = Color.alphaBlend(light.scrim, backdrop);
      final double raisedRatio = light.raised.contrastRatioWith(composited);
      expect(
        raisedRatio,
        greaterThanOrEqualTo(3.0),
        reason: 'light raised on scrim over $backdrop',
      );
      expect(raisedRatio, inInclusiveRange(3.34, 3.69));
    }

    final Map<String, Color> darkSurfaces = <String, Color>{
      'canvas': dark.canvas,
      'surface': dark.surface,
      'sunken': dark.sunken,
      'raised': dark.raised,
      'hoverFill': dark.hoverFill,
    };
    for (final MapEntry<String, Color> entry in darkSurfaces.entries) {
      final Color composited = Color.alphaBlend(dark.scrim, entry.value);
      expect(
        dark.raised.contrastRatioWith(composited),
        inInclusiveRange(1.13, 1.19),
        reason: 'dark raised on scrim over ${entry.key}',
      );
      final double subtleRatio = dark.borderSubtle.contrastRatioWith(
        composited,
      );
      final double expectedMax = entry.key == 'sunken' ? 1.41 : 1.40;
      expect(
        subtleRatio,
        inInclusiveRange(1.34, expectedMax),
        reason: 'dark borderSubtle on scrim over ${entry.key}',
      );
      expect(
        dark.borderControl.contrastRatioWith(composited),
        inInclusiveRange(4.13, 4.31),
        reason: 'dark borderControl on scrim over ${entry.key}',
      );
    }
  });

  test('prefers-contrast: more preserves textPrimary and borderControl', () {
    final String css = File('../../apps/docs/src/app/tokens.generated.css')
        .readAsStringSync();
    final int mediaStart = css.indexOf('@media (prefers-contrast: more)');
    expect(mediaStart, isNonNegative);
    final String mediaBlock = css.substring(mediaStart);
    expect(
      mediaBlock,
      contains('--just-text-secondary: var(--just-text-primary);'),
    );
    expect(
      mediaBlock,
      contains('--just-text-tertiary: var(--just-text-primary);'),
    );
    expect(
      mediaBlock,
      contains('--just-border-control: var(--just-text-primary);'),
    );
    expect(mediaBlock, contains('--just-border-subtle: #81807d;'));
    expect(mediaBlock, contains('--just-border-subtle: #767472;'));

    for (final (JustColorScheme scheme, String mode)
        in <(JustColorScheme, String)>[
          (JustColors.light(), 'light'),
          (JustColors.dark(), 'dark'),
        ]) {
      final Color hcTextSecondary = scheme.textPrimary;
      final Color hcTextTertiary = scheme.textPrimary;
      final Color hcBorderControl = scheme.textPrimary;
      final Color hcBorderSubtle = scheme.borderControl;
      final List<Color> backgrounds = <Color>[
        scheme.canvas,
        scheme.surface,
        scheme.sunken,
        scheme.raised,
        scheme.hoverFill,
        scheme.selection,
      ];
      for (final Color bg in backgrounds) {
        expect(
          hcTextSecondary.contrastRatioWith(bg),
          greaterThanOrEqualTo(7.0),
          reason: '$mode high-contrast textSecondary on $bg',
        );
        expect(
          hcTextTertiary.contrastRatioWith(bg),
          greaterThanOrEqualTo(7.0),
          reason: '$mode high-contrast textTertiary on $bg',
        );
        expect(
          hcBorderControl.contrastRatioWith(bg),
          greaterThanOrEqualTo(3.0),
          reason: '$mode high-contrast borderControl on $bg',
        );
      }
      for (final Color bg in <Color>[
        scheme.canvas,
        scheme.surface,
        scheme.sunken,
        scheme.raised,
        scheme.hoverFill,
      ]) {
        expect(
          hcBorderSubtle.contrastRatioWith(bg),
          greaterThanOrEqualTo(3.0),
          reason: '$mode high-contrast borderSubtle on $bg',
        );
      }
    }
  });
}
