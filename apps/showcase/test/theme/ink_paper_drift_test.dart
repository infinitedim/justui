import 'dart:io';
import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:showcase/theme/ink_paper_tokens.dart';

/// The generated docs token stylesheet the bridge colors must match.
final File _css = File('../docs/src/app/tokens.generated.css');

/// Selector that opens the light and the dark Ink and Paper role block.
const String _lightOpen =
    ':root,\n.preset-default,\n.dark .ink-paper .ink-paper-invert {';
const String _darkOpen =
    '.dark,\n.dark .preset-default,\n.ink-paper .ink-paper-invert {';

/// Hex roles in tokens.generated.css that InkPaperTokens does not mirror.
const Set<String> _ignoredJustRoles = <String>{
  '--just-focus-ring',
  '--just-opposite-canvas',
  '--just-opposite-ink',
};

String _justKeyForIp(String ipKey) {
  if (ipKey == '--ip-hover') return '--just-hover-fill';
  return ipKey.replaceFirst('--ip-', '--just-');
}

/// Every `--just-*: #rrggbb;` declaration of the block that starts at [open].
Map<String, Color> parseBlock(String css, String open) {
  final int start = css.indexOf(open);
  expect(
    start,
    isNonNegative,
    reason: 'block "$open" not found in tokens.generated.css',
  );
  final int end = css.indexOf('}', start);
  final RegExp decl = RegExp(r'(--just-[a-z-]+):\s*#([0-9a-fA-F]{6});');
  return <String, Color>{
    for (final RegExpMatch m in decl.allMatches(css.substring(start, end)))
      m.group(1)!: Color(int.parse('FF${m.group(2)!}', radix: 16)),
  };
}

void expectSame(Map<String, Color> dart, Map<String, Color> css) {
  final Set<String> mappedJustKeys = <String>{};
  for (final MapEntry<String, Color> role in dart.entries) {
    final String justKey = _justKeyForIp(role.key);
    mappedJustKeys.add(justKey);
    expect(
      css[justKey],
      role.value,
      reason: '${role.key} ($justKey) differs from tokens.generated.css',
    );
  }
  final Set<String> missing =
      css.keys.where((String key) => !key.startsWith('--just-part-')).toSet()
        ..removeAll(mappedJustKeys)
        ..removeAll(_ignoredJustRoles);
  expect(
    missing,
    isEmpty,
    reason: 'roles in tokens.generated.css with no Dart value',
  );
}

void main() {
  final String css = _css.readAsStringSync();

  test('light roles match tokens.generated.css', () {
    expectSame(InkPaperTokens.light, parseBlock(css, _lightOpen));
  });

  test('dark roles match tokens.generated.css', () {
    expectSame(InkPaperTokens.dark, parseBlock(css, _darkOpen));
  });
}
