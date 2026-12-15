import 'source.dart';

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
  buffer.writeln(
    '  static const Map<String, double> neutralLightness = <String, double>{',
  );
  for (final String name in neutrals.keys.toList()..sort()) {
    final lightness = (neutrals[name] as Map<String, dynamic>)['oklchL'];
    buffer.writeln("    '$name': $lightness,");
  }
  buffer.writeln('  };\n}');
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
  block('.theme-neobrutalism', 'light', 'neobrutalism');
  block(
    '.dark.theme-neobrutalism, .dark .theme-neobrutalism',
    'dark',
    'neobrutalism',
  );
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
  for (final String preset in presets) {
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
  for (final rule in source.data['contrast'] as List) {
    final Map<String, dynamic> item = rule as Map<String, dynamic>;
    final List<String> names = (item['on'] as List).cast<String>();
    buffer.writeln('  {');
    buffer.writeln("    fg: '${item['fg']}',");
    buffer.writeln(
      "    on: [${names.map((String name) => "'$name'").join(', ')}],",
    );
    buffer.writeln("    min: ${(item['min'] as num).toStringAsFixed(1)},");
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
  for (final String preset in presets) {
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
  return buffer.toString();
}
