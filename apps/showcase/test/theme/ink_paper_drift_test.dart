import 'dart:io';
import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:showcase/theme/ink_paper_theme.dart';
import 'package:showcase/theme/ink_paper_tokens.dart';

const String _lightOpen =
    ':root,\n.preset-default,\n.dark .ink-paper .ink-paper-invert {';
const String _darkOpen =
    '.dark,\n.dark .preset-default,\n.ink-paper .ink-paper-invert {';

Map<String, Color> _parseRoles(String css, String open) {
  final int start = css.indexOf(open);
  expect(start, isNonNegative, reason: 'Missing selector block: $open');
  final int end = css.indexOf('}', start);
  final RegExp declarations = RegExp(
    r'--just-([a-z-]+):\s*(?:#([0-9a-f]{6})|rgba\((\d+), (\d+), (\d+), ([\d.]+)\));',
  );
  return <String, Color>{
    for (final RegExpMatch match in declarations.allMatches(
      css.substring(start, end),
    ))
      if (!match[1]!.startsWith('part-') && !match[1]!.startsWith('opposite-'))
        match[1]!: match[2] != null
            ? Color(int.parse('FF${match[2]}', radix: 16))
            : Color.fromRGBO(
                int.parse(match[3]!),
                int.parse(match[4]!),
                int.parse(match[5]!),
                double.parse(match[6]!),
              ),
  };
}

void main() {
  final String css = File('../docs/src/app/tokens.generated.css')
      .readAsStringSync();

  for (final InkPaperMode mode in InkPaperMode.values) {
    for (final JustThemePreset preset in JustThemePreset.values) {
      test('${mode.name} ${preset.name} matches the generated CSS roles', () {
        final JustThemeData theme = InkPaperTheme.build(preset, mode);
        final String selector = mode == .light ? _lightOpen : _darkOpen;
        expect(inkPaperRoleColors(theme.colors), _parseRoles(css, selector));
        expect(InkPaperTheme.roles(mode).colors, theme.colors);
      });
    }
  }
}
