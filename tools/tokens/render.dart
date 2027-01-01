import 'source.dart';

part 'render_flutter.dart';

const String sourcePath = 'packages/tokens/design/ink_and_paper.tokens.json';
const String header =
    'GENERATED FILE. Do not edit. Source: $sourcePath. '
    'Regenerate: dart run tools/generate_tokens.dart';

String _kebab(String name) => name.replaceAllMapped(
  RegExp(r'[A-Z]'),
  (Match match) => '-${match.group(0)!.toLowerCase()}',
);

String renderPalette(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n')
    ..writeln("import 'package:flutter/painting.dart' show Color;")
    ..writeln()
    ..writeln('/// Generated Ink and Paper primitive colors.')
    ..writeln('abstract final class JustBrandPalette {');
  final Map<String, dynamic> neutrals = source.section('neutral');
  for (final String name in neutrals.keys.toList()..sort()) {
    final String hex =
        (neutrals[name] as Map<String, dynamic>)['\$value'] as String;
    buffer.writeln(
      '  static const Color $name = Color(0xFF${hex.substring(1).toUpperCase()});',
    );
  }
  final Map<String, dynamic> statuses = source.section('status');
  for (final String name in statuses.keys.toList()..sort()) {
    final Map<String, dynamic> pair = statuses[name] as Map<String, dynamic>;
    for (final String mode in modes) {
      final String hex =
          (pair[mode] as Map<String, dynamic>)['\$value'] as String;
      final String suffix = mode[0].toUpperCase() + mode.substring(1);
      buffer.writeln(
        '  static const Color $name$suffix = Color(0xFF${hex.substring(1).toUpperCase()});',
      );
    }
  }
  final (int r, int g, int b) = _rgbFromRef(source, '{neutral.n174}');
  final Map<String, dynamic> inkShadowDark =
      (source.section('alpha')['inkShadow'] as Map<String, dynamic>)['dark']
          as Map<String, dynamic>;
  final (int dr, int dg, int db) = _rgbFromRef(
    source,
    inkShadowDark['base'] as String,
  );
  final double darkAlpha = (inkShadowDark['alpha'] as num).toDouble();
  buffer
    ..writeln(
      '  static const Color inkShadowLight = Color.fromRGBO($r, $g, $b, 0.06);',
    )
    ..writeln(
      '  static const Color inkShadowDark = Color.fromRGBO($dr, $dg, $db, $darkAlpha);',
    );
  buffer.writeln(
    '  static const Map<String, double> neutralLightness = <String, double>{',
  );
  for (final String name in neutrals.keys.toList()..sort()) {
    final num lightness =
        (neutrals[name] as Map<String, dynamic>)['oklchL'] as num;
    buffer.writeln("    '$name': $lightness,");
  }
  buffer.writeln('  };\n}');
  return buffer.toString();
}

(int, int, int) _rgbFromRef(TokenSource source, String reference) {
  final String hex = source.resolve(reference);
  return (
    int.parse(hex.substring(1, 3), radix: 16),
    int.parse(hex.substring(3, 5), radix: 16),
    int.parse(hex.substring(5, 7), radix: 16),
  );
}

const Map<String, String> _legacySemanticAliases = <String, String>{
  'background': 'canvas',
  'borderDefault': 'borderControl',
  'borderError': 'error',
  'borderFocus': 'inverse',
  'card': 'surface',
  'elevated': 'raised',
  'info': 'textPrimary',
  'muted': 'sunken',
  'overlay': 'scrim',
  'textInverse': 'onInverse',
};

String _dartSemanticColorRef(TokenSource source, String reference) {
  if (!reference.startsWith('{') || !reference.endsWith('}')) {
    throw TokenFailure('Expected reference, got: $reference');
  }
  final List<String> parts = reference
      .substring(1, reference.length - 1)
      .split('.');
  if (parts.length == 2 && parts[0] == 'neutral') {
    final String name = parts[1];
    source.resolve(reference);
    return 'JustBrandPalette.$name';
  }
  if (parts.length == 3 && parts[0] == 'status') {
    final String name = parts[1];
    final String mode = parts[2];
    source.resolve(reference);
    final String suffix = mode[0].toUpperCase() + mode.substring(1);
    return 'JustBrandPalette.$name$suffix';
  }
  if (parts.length == 3 && parts[0] == 'alpha') {
    final Map<String, dynamic> group =
        source.section('alpha')[parts[1]] as Map<String, dynamic>;
    final Map<String, dynamic> entry = group[parts[2]] as Map<String, dynamic>;
    final (int r, int g, int b) = _rgbFromRef(source, entry['base'] as String);
    final double alpha = (entry['alpha'] as num).toDouble();
    return 'Color.fromRGBO($r, $g, $b, $alpha)';
  }
  throw TokenFailure(
    'Unsupported role reference for Dart emission: $reference',
  );
}

void _writeSemanticClass(
  StringBuffer buffer,
  TokenSource source,
  String mode,
  String className,
) {
  final Map<String, dynamic> roles =
      source.section('roles')[mode] as Map<String, dynamic>;
  final List<String> names = roles.keys.toList()..sort();
  buffer
    ..writeln()
    ..writeln('/// Generated Ink and Paper semantic colors for $mode mode.')
    ..writeln('abstract final class $className {');
  for (final String name in names) {
    final String expr = _dartSemanticColorRef(source, roles[name] as String);
    buffer.writeln('  static const Color $name = $expr;');
  }
  for (final MapEntry<String, String> alias in _legacySemanticAliases.entries) {
    buffer.writeln(
      "  @Deprecated('Use ${alias.value} instead. Removed in the next minor release.')",
    );
    buffer.writeln('  static const Color ${alias.key} = ${alias.value};');
  }
  buffer.writeln('}');
}

String renderSemantic(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n')
    ..writeln("import 'package:flutter/painting.dart' show Color;")
    ..writeln()
    ..writeln("import 'brand_palette.dart';");
  _writeSemanticClass(buffer, source, 'light', 'JustColorSemanticLight');
  _writeSemanticClass(buffer, source, 'dark', 'JustColorSemanticDark');
  return buffer.toString();
}

String renderCss(TokenSource source) {
  final StringBuffer buffer = StringBuffer('/* $header */\n');
  final Map<String, dynamic> roles =
      source.section('roles')['light'] as Map<String, dynamic>;
  final List<String> names = roles.keys.toList()..sort();
  void block(
    String selector,
    String mode,
    String preset, {
    String? oppositeMode,
  }) {
    buffer.writeln('${selector.replaceAll(', ', ',\n')} {');
    for (final String name in names) {
      buffer.writeln(
        '  --just-${_kebab(name)}: ${source.role(mode, name, preset)};',
      );
    }
    if (oppositeMode != null) {
      buffer.writeln(
        '  --just-opposite-canvas: ${source.role(oppositeMode, 'canvas', preset)};',
      );
      buffer.writeln(
        '  --just-opposite-ink: ${source.role(oppositeMode, 'textPrimary', preset)};',
      );
    }
    for (final String name in partNames.toList()..sort()) {
      buffer.writeln(
        '  --just-part-${_kebab(name)}: ${source.part(mode, preset, name)};',
      );
    }
    buffer.writeln('}\n');
  }

  block(
    ':root, .preset-default, .dark .ink-paper .ink-paper-invert',
    'light',
    'default',
    oppositeMode: 'dark',
  );
  block(
    '.dark, .dark .preset-default, .ink-paper .ink-paper-invert',
    'dark',
    'default',
    oppositeMode: 'light',
  );
  block('.theme-neobrutalism', 'light', 'neobrutalism', oppositeMode: 'dark');
  block(
    '.dark.theme-neobrutalism, .dark .theme-neobrutalism',
    'dark',
    'neobrutalism',
    oppositeMode: 'light',
  );
  final Iterable<String> extraPresets = source.presets.where(
    (String preset) => preset != 'default' && preset != 'neobrutalism',
  );
  for (final String preset in extraPresets) {
    block('.theme-$preset', 'light', preset, oppositeMode: 'dark');
    block(
      '.dark.theme-$preset, .dark .theme-$preset',
      'dark',
      preset,
      oppositeMode: 'light',
    );
  }
  buffer.writeln('@media (prefers-contrast: more) {');
  for (final String mode in modes) {
    final String selector = mode == 'light'
        ? ':root,\n  .preset-default,\n  .theme-neobrutalism,\n  .dark .ink-paper .ink-paper-invert'
        : '.dark,\n  .dark .preset-default,\n  .dark.theme-neobrutalism,\n  .dark .theme-neobrutalism,\n  .ink-paper .ink-paper-invert';
    buffer.writeln('  $selector {');
    for (final String role in <String>[
      'textSecondary',
      'textTertiary',
      'borderControl',
    ]) {
      buffer.writeln('    --just-${_kebab(role)}: var(--just-text-primary);');
    }
    buffer.writeln(
      '    --just-border-subtle: ${source.role(mode, 'borderControl')};',
    );
    for (final String role in <String>['inverseHover', 'inversePressed']) {
      buffer.writeln('    --just-${_kebab(role)}: var(--just-inverse);');
    }
    buffer.writeln('  }');
  }
  buffer.writeln('}');
  return buffer.toString();
}

String renderTs(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n');
  buffer.writeln('export const roles = {');
  for (final String mode in modes) {
    buffer.writeln('  $mode: {');
    final List<String> names =
        (source.section('roles')[mode] as Map<String, dynamic>).keys.toList()
          ..sort();
    for (final String name in names) {
      buffer.writeln("    $name: '${source.role(mode, name)}',");
    }
    buffer.writeln('  },');
  }
  buffer.writeln('} as const;');
  buffer.writeln('export const parts = {');
  for (final String preset in source.presets) {
    buffer.writeln('  $preset: {');
    for (final String mode in modes) {
      buffer.writeln('    $mode: {');
      for (final String name in partNames.toList()..sort()) {
        buffer.writeln("      $name: '${source.part(mode, preset, name)}',");
      }
      buffer.writeln('    },');
    }
    buffer.writeln('  },');
  }
  buffer.writeln('} as const;');
  buffer.writeln('export const contrastRules = [');
  for (final Object? rule in source.data['contrast'] as List<Object?>) {
    final Map<String, dynamic> item = rule as Map<String, dynamic>;
    final List<String> names = (item['on'] as List<Object?>).cast<String>();
    final num rawMin = item['min'] as num;
    final double min = rawMin.toDouble();
    final String minText = rawMin is int || min == min.roundToDouble()
        ? min.toStringAsFixed(1)
        : min.toString();
    final List<String>? ruleModes = (item['modes'] as List<Object?>?)
        ?.cast<String>();
    final List<String>? rulePresets = (item['presets'] as List<Object?>?)
        ?.cast<String>();
    buffer.writeln('  {');
    buffer.writeln("    fg: '${item['fg']}',");
    buffer.writeln(
      "    on: [${names.map((String name) => "'$name'").join(', ')}],",
    );
    buffer.writeln('    min: $minText,');
    if (ruleModes != null) {
      buffer.writeln(
        "    modes: [${ruleModes.map((String mode) => "'$mode'").join(', ')}],",
      );
    }
    if (rulePresets != null) {
      buffer.writeln(
        "    presets: [${rulePresets.map((String preset) => "'$preset'").join(', ')}],",
      );
    }
    buffer.writeln('  },');
  }
  buffer.writeln('] as const;');
  final Map<String, dynamic> neutrals = source.section('neutral');
  buffer.writeln('export const neutralLightness = {');
  for (final String name in neutrals.keys.toList()..sort()) {
    buffer.writeln(
      '  $name: ${(neutrals[name] as Map<String, dynamic>)['oklchL']},',
    );
  }
  buffer.writeln('} as const;');
  return buffer.toString();
}

String renderContract(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n');
  buffer.writeln('const Map<String, Map<String, String>> generatedRoles =');
  buffer.writeln('    <String, Map<String, String>>{');
  for (final String mode in modes) {
    buffer.writeln("      '$mode': <String, String>{");
    final List<String> names =
        (source.section('roles')[mode] as Map<String, dynamic>).keys.toList()
          ..sort();
    for (final String name in names) {
      buffer.writeln("        '$name': '${source.role(mode, name)}',");
    }
    buffer.writeln('      },');
  }
  buffer.writeln('    };');
  buffer.writeln(
    'const Map<String, Map<String, Map<String, String>>> generatedParts =',
  );
  buffer.writeln('    <String, Map<String, Map<String, String>>>{');
  for (final String preset in source.presets) {
    buffer.writeln("      '$preset': <String, Map<String, String>>{");
    for (final String mode in modes) {
      buffer.writeln("        '$mode': <String, String>{");
      for (final String name in partNames.toList()..sort()) {
        buffer.writeln(
          "          '$name': '${source.part(mode, preset, name)}',",
        );
      }
      buffer.writeln('        },');
    }
    buffer.writeln('      },');
  }
  buffer.writeln('    };');
  _writeContrastRules(buffer, source);
  return buffer.toString();
}

void _writeStringListField(
  StringBuffer buffer,
  String key,
  List<String> values,
) {
  final String items = values.map((String v) => "'$v'").join(', ');
  final String inline = "    '$key': <String>[$items],";
  if (inline.length <= 80) {
    buffer.writeln(inline);
    return;
  }
  buffer.writeln("    '$key': <String>[");
  for (final String value in values) {
    buffer.writeln("      '$value',");
  }
  buffer.writeln('    ],');
}

void _writeContrastRules(StringBuffer buffer, TokenSource source) {
  buffer.writeln(
    'const List<Map<String, Object>> generatedContrastRules = <Map<String, Object>>[',
  );
  for (final Object? rule in source.data['contrast'] as List<Object?>) {
    final Map<String, dynamic> item = rule as Map<String, dynamic>;
    final String fg = item['fg'] as String;
    final List<String> on = (item['on'] as List<Object?>).cast<String>();
    final double min = (item['min'] as num).toDouble();
    final List<String>? ruleModes = (item['modes'] as List<Object?>?)
        ?.cast<String>();
    final List<String>? rulePresets = (item['presets'] as List<Object?>?)
        ?.cast<String>();
    buffer.writeln('  <String, Object>{');
    buffer.writeln("    'fg': '$fg',");
    _writeStringListField(buffer, 'on', on);
    buffer.writeln("    'min': $min,");
    if (ruleModes != null) {
      _writeStringListField(buffer, 'modes', ruleModes);
    }
    if (rulePresets != null) {
      _writeStringListField(buffer, 'presets', rulePresets);
    }
    buffer.writeln('  },');
  }
  buffer.writeln('];');
}
