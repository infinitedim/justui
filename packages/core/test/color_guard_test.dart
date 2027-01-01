import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// Exact counts lock the migration baseline and shrink as components move to roles.
final Map<String, (RegExp, Map<String, int>)> guards =
    <String, (RegExp, Map<String, int>)>{
      'CG-1': (
        RegExp(r'Color\(0x(?:FF|ff)[0-9A-Fa-f]{6}\)'),
        <String, int>{
          // ShaderMask uses opaque white for its alpha mask, not widget paint.
          'scroll/just_scroll_area.dart': 6,
        },
      ),
      'CG-2': (RegExp(r'JustColorPalette\.'), <String, int>{}),
      'CG-3': (
        RegExp(
          r'(?:==|!=)\s*(?:JustThemePreset)?\.neobrutalism|case\s+(?:JustThemePreset)?\.neobrutalism',
        ),
        <String, int>{},
      ),
      'CG-4': (RegExp(r'showsDefaultBorder'), <String, int>{}),
      'CG-5': (
        RegExp(r'colors\.(?:warning|success|info)\b'),
        <String, int>{'toast/just_toast.dart': 2},
      ),
      'CG-6': (RegExp(r'\.borderFocus\b'), <String, int>{}),
      'CG-7': (
        RegExp(r'withValues\(alpha:'),
        <String, int>{
          // Transparent endpoint for the optional fade overlay.
          'scroll/just_scroll_area.dart': 1,
          // The painter animates the opacity of the focus role.
          'shared/_shared_focus_indicator.dart': 1,
        },
      ),
      'Deprecated color getters': (
        RegExp(
          r'\b(?:colors|scheme|justColors)\s*\.\s*'
          r'(?:background|card|elevated|muted|overlay|textInverse|borderDefault|borderFocus|borderError|info)\b',
        ),
        <String, int>{},
      ),
    };

void main() {
  final Directory root = Directory('lib/src/components');
  final List<File> files = root
      .listSync(recursive: true)
      .whereType<File>()
      .where((File file) => file.path.endsWith('.dart'))
      .toList();

  test(
    'component color migration counts only decrease with updated allowances',
    () {
      expect(files, isNotEmpty);
      for (final MapEntry<String, (RegExp, Map<String, int>)> guard
          in guards.entries) {
        final RegExp pattern = guard.value.$1;
        final Map<String, int> allowed = guard.value.$2;
        final Map<String, int> actual = <String, int>{};
        for (final File file in files) {
          final String path = file.path
              .substring(root.path.length + 1)
              .replaceAll('\\', '/');
          final int count = pattern.allMatches(file.readAsStringSync()).length;
          if (count > 0) actual[path] = count;
        }
        for (final String path in <String>{...actual.keys, ...allowed.keys}) {
          final int found = actual[path] ?? 0;
          final int allowance = allowed[path] ?? 0;
          expect(
            found,
            allowance,
            reason:
                '${guard.key} $path: found $found, allowed $allowance. '
                'Lower stale allowances after migrating a use.',
          );
        }
      }
    },
  );
}
