import 'dart:convert';
import 'dart:io';

import '../tokens/render.dart'
    show renderContract, renderFlutterParts, renderFlutterRoles;
import '../tokens/source.dart';

const String sourcePath = 'packages/tokens/design/ink_and_paper.tokens.json';
const List<String> outputPaths = <String>[
  'packages/tokens/lib/src/colors/brand_palette.dart',
  'packages/tokens/lib/src/colors/color_semantic.dart',
  'packages/core/lib/src/theme/ink_paper_roles.g.dart',
  'packages/core/lib/src/theme/ink_paper_parts.g.dart',
  'packages/tokens/test/contrast_contract_generated.dart',
  'apps/docs/src/app/tokens.generated.css',
  'apps/docs/src/lib/tokens.generated.ts',
];

void check(bool condition, String name) {
  if (!condition) throw StateError(name);
  stdout.writeln('PASS $name');
}

void rejects(void Function() action, String expected, String name) {
  try {
    action();
  } on TokenFailure catch (error) {
    check(error.message.contains(expected), name);
    return;
  }
  throw StateError('$name did not fail');
}

Map<String, dynamic> clone(Map<String, dynamic> value) =>
    jsonDecode(jsonEncode(value)) as Map<String, dynamic>;

void testSource(TokenSource source) {
  source.validate();
  check(source.role('light', 'canvas') == '#fbfaf8', 'reference resolution');
  rejects(
    () => source.resolve('{neutral.missing}'),
    'Unknown reference',
    'unknown reference',
  );

  final Map<String, dynamic> cyclic = clone(source.data);
  final Map<String, dynamic> light =
      (cyclic['roles'] as Map<String, dynamic>)['light']
          as Map<String, dynamic>;
  light['canvas'] = '{roles.light.surface}';
  light['surface'] = '{roles.light.canvas}';
  rejects(
    () => TokenSource(cyclic).validate(),
    'Reference cycle',
    'reference cycle',
  );

  final Map<String, dynamic> driftOne = clone(source.data);
  final Map<String, dynamic> neutralOne =
      (driftOne['neutral'] as Map<String, dynamic>)['n1000']
          as Map<String, dynamic>;
  neutralOne['\$value'] = '#feffff';
  TokenSource(driftOne).validate();
  check(true, 'one-channel unit drift accepted');

  final Map<String, dynamic> driftTwo = clone(source.data);
  final Map<String, dynamic> neutralTwo =
      (driftTwo['neutral'] as Map<String, dynamic>)['n1000']
          as Map<String, dynamic>;
  neutralTwo['\$value'] = '#fdffff';
  rejects(
    () => TokenSource(driftTwo).validate(),
    'OKLCH drift',
    'two-channel unit drift rejected',
  );

  final Map<String, dynamic> override = clone(source.data);
  final Map<String, dynamic> preset =
      (override['presets'] as Map<String, dynamic>)['default']
          as Map<String, dynamic>;
  (preset['roleOverrides'] as Map<String, dynamic>)['canvas'] = '#000000';
  rejects(
    () => TokenSource(override).validate(),
    'Invalid role override',
    'raw role override rejected',
  );

  final Map<String, dynamic> expanded = clone(source.data);
  final Map<String, dynamic> presetMap =
      expanded['presets'] as Map<String, dynamic>;
  final Map<String, dynamic> example = clone(
    presetMap['default'] as Map<String, dynamic>,
  );
  (example['parts'] as Map<String, dynamic>)['shadowColor'] = 'textPrimary';
  (example['roleOverrides'] as Map<String, dynamic>)['focusRing'] =
      '{neutral.n600}';
  presetMap['example'] = example;
  final TokenSource withExample = TokenSource(expanded)..validate();
  check(
    withExample.part('dark', 'example', 'primaryBg') ==
        source.part('dark', 'default', 'primaryBg'),
    'new preset uses validated JSON mappings',
  );
  final String generated = renderFlutterRoles(withExample);
  check(
    generated.contains(
          "('example', .light) => const CustomColorScheme.roles(",
        ) &&
        generated.contains("    'example' => step('n600'),") &&
        renderFlutterParts(withExample).contains("('example', .primaryBg)"),
    'Dart runtime emits parts and warm and tinted overrides for new preset',
  );
  presetMap['invalid name'] = presetMap['default'];
  rejects(
    withExample.validate,
    'Invalid preset name',
    'unsafe preset names are rejected',
  );

  final Map<String, dynamic> badStatus = clone(source.data);
  final Map<String, dynamic> error =
      (badStatus['status'] as Map<String, dynamic>)['error']
          as Map<String, dynamic>;
  (error['light'] as Map<String, dynamic>)['\$value'] = 'red';
  rejects(
    () => TokenSource(badStatus).validate(),
    'Invalid status error.light',
    'invalid status color rejected',
  );

  final Map<String, dynamic> badContrast = clone(source.data);
  (badContrast['contrast'] as List<Object?>).add(<String, Object>{
    'fg': 'textDisabled',
    'on': <String>['canvas'],
    'min': 7.0,
  });
  rejects(
    () => TokenSource(badContrast).validate(),
    'CONTRAST FAIL default/light: textDisabled on canvas',
    'contrast failure names pair',
  );
}

void testContrast() {
  check(
    contrastRatio('#11100f', '#fbfaf8').toStringAsFixed(2) == '18.22',
    'primary contrast',
  );
  check(
    contrastRatio('#51504d', '#f3f1ef').toStringAsFixed(2) == '7.16',
    'tertiary contrast',
  );
  check(
    contrastRatio('#81807d', '#f3f1ef').toStringAsFixed(2) == '3.51',
    'control border contrast',
  );
}

void testCheckMode() {
  final Directory root = Directory.systemTemp.createTempSync('justui-tokens-');
  try {
    for (final String path in <String>[sourcePath, ...outputPaths]) {
      final File target = File('${root.path}/$path');
      target.parent.createSync(recursive: true);
      File(path).copySync(target.path);
    }
    final String script = File('tools/generate_tokens.dart').absolute.path;
    ProcessResult run([List<String> flags = const <String>['--check']]) =>
        Process.runSync(Platform.resolvedExecutable, <String>[
          script,
          ...flags,
        ], workingDirectory: root.path);
    final ProcessResult clean = run();
    check(clean.exitCode == 0, 'clean --check succeeds');
    final File drifted = File('${root.path}/${outputPaths.first}');
    drifted.writeAsStringSync('${drifted.readAsStringSync()}x');
    final ProcessResult drift = run();
    check(
      drift.exitCode == 1 &&
          drift.stderr.toString().contains('Token output drift'),
      'one-character drift fails --check',
    );
    check(
      run(<String>['--only=css', '--check']).exitCode == 0,
      'targeted check ignores unrelated output drift',
    );
    check(
      run(<String>['--dry-run']).exitCode == 0 &&
          drifted.readAsStringSync().endsWith('x'),
      'dry run leaves outputs untouched',
    );
    check(
      run(<String>['--only=unknown']).exitCode == 2,
      'invalid target is a usage error',
    );
  } finally {
    root.deleteSync(recursive: true);
  }
}

void testContrastRulesEmission(TokenSource source) {
  final String contract = renderContract(source);
  final List<Object?> rules = source.data['contrast'] as List<Object?>;
  check(
    contract.contains('const List<Map<String, Object>> generatedContrastRules'),
    'renderContract emits generatedContrastRules declaration',
  );
  final List<String> blocks = RegExp(r'<String, Object>\{[\s\S]*?\n  \},')
      .allMatches(contract)
      .map((Match match) => match.group(0)!)
      .toList();
  check(
    blocks.length == rules.length,
    'renderContract emits ${rules.length} rule blocks (got ${blocks.length})',
  );
  for (int i = 0; i < rules.length; i++) {
    final Map<String, dynamic> rule = rules[i] as Map<String, dynamic>;
    final String fg = rule['fg'] as String;
    final List<String> on = (rule['on'] as List<Object?>).cast<String>();
    final double min = (rule['min'] as num).toDouble();
    final String block = blocks[i];
    final bool hasRule =
        block.contains("'fg': '$fg',") &&
        block.contains("'min': $min,") &&
        on.every((String bg) => block.contains("'$bg'"));
    check(hasRule, 'renderContract emits rule #${i + 1} $fg >= $min');
  }
  check(
    !contract.contains("'modes':") && !contract.contains("'presets':"),
    'renderContract omits optional modes and presets when absent',
  );

  final Map<String, dynamic> scoped = clone(source.data);
  (scoped['contrast'] as List<Object?>).add(<String, Object>{
    'fg': 'part:primaryFg',
    'on': <String>['part:primaryBg'],
    'min': 7.0,
    'modes': <String>['light'],
    'presets': <String>['default'],
  });
  final String scopedContract = renderContract(TokenSource(scoped)..validate());
  check(
    scopedContract.contains("'modes': <String>['light'],") &&
        scopedContract.contains("'presets': <String>['default'],"),
    'renderContract emits optional modes and presets when present',
  );
}

void testShadowColorParity(TokenSource source) {
  check(
    source.part('light', 'default', 'shadowColor') == '#11100f' &&
        source.part('dark', 'default', 'shadowColor') ==
            'rgba(17, 16, 15, 0.4)',
    'default shadowColor keeps light ink and uses inkShadowDark in dark mode',
  );
  check(
    source.part('light', 'neobrutalism', 'shadowColor') == '#11100f' &&
        source.part('dark', 'neobrutalism', 'shadowColor') == '#f1f0ee',
    'neobrutalism shadowColor stays unchanged in light and dark modes',
  );
  final String css = File('apps/docs/src/app/tokens.generated.css')
      .readAsStringSync();
  String blockFor(String header) {
    final int start = css.indexOf(header);
    if (start < 0) throw StateError('Missing CSS block: $header');
    return css.substring(start, css.indexOf('}', start));
  }

  check(
    blockFor(':root,\n.preset-default,')
            .contains('--just-part-shadow-color: #11100f;') &&
        blockFor('.dark,\n.dark .preset-default,')
            .contains('--just-part-shadow-color: rgba(17, 16, 15, 0.4);') &&
        blockFor('.theme-neobrutalism {')
            .contains('--just-part-shadow-color: #11100f;') &&
        blockFor('.dark.theme-neobrutalism,')
            .contains('--just-part-shadow-color: #f1f0ee;'),
    'tokens.generated.css emits expected shadowColor per preset and mode',
  );
  final String ts = File('apps/docs/src/lib/tokens.generated.ts')
      .readAsStringSync();
  check(
    RegExp(
          r"default:\s*\{\s*light:\s*\{[^}]*shadowColor:\s*'#11100f',[^}]*\},\s*dark:\s*\{[^}]*shadowColor:\s*'rgba\(17, 16, 15, 0\.4\)',",
        ).hasMatch(ts) &&
        RegExp(
          r"neobrutalism:\s*\{\s*light:\s*\{[^}]*shadowColor:\s*'#11100f',[^}]*\},\s*dark:\s*\{[^}]*shadowColor:\s*'#f1f0ee',",
        ).hasMatch(ts),
    'tokens.generated.ts emits expected shadowColor per preset and mode',
  );
  final String palette = File(
    'packages/tokens/lib/src/colors/brand_palette.dart',
  ).readAsStringSync();
  check(
    palette.contains(
      'static const Color inkShadowDark = Color.fromRGBO(17, 16, 15, 0.4);',
    ),
    'brand_palette.dart inkShadowDark matches dark default shadowColor',
  );
}

TokenSource _withPart(
  TokenSource source,
  String preset,
  String part,
  Object value,
) {
  final Map<String, dynamic> copy = clone(source.data);
  final Map<String, dynamic> p =
      (copy['presets'] as Map<String, dynamic>)[preset] as Map<String, dynamic>;
  (p['parts'] as Map<String, dynamic>)[part] = value;
  return TokenSource(copy);
}

void testModeSpecificPartsValidation(TokenSource source) {
  rejects(
    () => _withPart(source, 'default', 'shadowColor', <String, String>{
      'light': 'textPrimary',
    }).validate(),
    'Invalid part modes in default.shadowColor',
    'mode-specific part missing dark mode rejected',
  );
  rejects(
    () => _withPart(source, 'default', 'shadowColor', <String, String>{
      'light': 'textPrimary',
      'dark': 'textPrimary',
      'sepia': 'textPrimary',
    }).validate(),
    'Invalid part modes in default.shadowColor',
    'mode-specific part with unknown mode rejected',
  );
  rejects(
    () => _withPart(source, 'default', 'shadowColor', <String, String>{
      'light': 'textPrimary',
      'dark': '{alpha.missing.dark}',
    }).validate(),
    'Unknown reference: alpha.missing.dark',
    'mode-specific part with unknown alpha reference rejected',
  );
  void rejectsFlutter(TokenSource s, String msg, String label) {
    s.validate();
    rejects(() => renderFlutterParts(s), msg, label);
  }

  rejectsFlutter(
    _withPart(source, 'default', 'containerBorder', <String, String>{
      'light': 'borderSubtle',
      'dark': '{alpha.inkShadow.dark}',
    }),
    'Mode-specific part default.containerBorder',
    'mode-specific non-shadowColor part rejected by Flutter emitter',
  );
  rejectsFlutter(
    _withPart(source, 'neobrutalism', 'shadowColor', <String, String>{
      'light': 'textPrimary',
      'dark': '{alpha.inkShadow.dark}',
    }),
    'Mode-specific part neobrutalism.shadowColor',
    'mode-specific neobrutalism shadowColor rejected by Flutter emitter',
  );
  rejectsFlutter(
    _withPart(source, 'default', 'shadowColor', <String, String>{
      'light': 'textPrimary',
      'dark': '{alpha.scrim.dark}',
    }),
    'Mode-specific part default.shadowColor',
    'non-inkShadow dark default shadowColor rejected by Flutter emitter',
  );
}

void testAlphaValidation(TokenSource source) {
  rejects(
    () => _withPart(source, 'default', 'shadowColor', <String, String>{
      'light': 'textPrimary',
      'dark': '{alpha.inkShadow.dark.base}',
    }).validate(),
    'Invalid alpha reference: {alpha.inkShadow.dark.base}',
    '4-segment alpha reference rejected',
  );
  final Map<String, dynamic> noInkShadow = clone(source.data);
  (noInkShadow['alpha'] as Map<String, dynamic>).remove('inkShadow');
  rejects(
    () => TokenSource(noInkShadow).validate(),
    'Unknown reference: alpha.inkShadow.dark',
    'missing alpha.inkShadow rejected during validate',
  );
  final Map<String, dynamic> badAlphaRange = clone(source.data);
  (((badAlphaRange['alpha'] as Map<String, dynamic>)['inkShadow']
              as Map<String, dynamic>)['dark']
          as Map<String, dynamic>)['alpha'] =
      1.5;
  rejects(
    () => TokenSource(badAlphaRange).validate(),
    'Invalid alpha at alpha.inkShadow.dark: 1.5',
    'alpha > 1.0 rejected during validate',
  );
}

void main() {
  final TokenSource source = TokenSource.parse(
    File(sourcePath).readAsStringSync(),
  );
  testSource(source);
  testShadowColorParity(source);
  testModeSpecificPartsValidation(source);
  testAlphaValidation(source);
  testContrast();
  testContrastRulesEmission(source);
  testCheckMode();
  final String css = File('apps/docs/src/app/tokens.generated.css')
      .readAsStringSync();
  check(
    css.contains('.dark.theme-neobrutalism,') &&
        css.contains('.dark .preset-default'),
    'dark preset selectors present',
  );
  check(
    css.contains('--just-border-subtle: #81807d;') &&
        css.contains('--just-border-subtle: #767472;'),
    'high contrast collapses borderSubtle to borderControl',
  );
  final String semantic = File(
    'packages/tokens/lib/src/colors/color_semantic.dart',
  ).readAsStringSync();
  check(
    semantic.contains('class JustColorSemanticLight') &&
        semantic.contains('class JustColorSemanticDark') &&
        semantic.contains('JustBrandPalette.n985') &&
        semantic.contains('Color.fromRGBO(17, 16, 15, 0.48)') &&
        semantic.contains('Color.fromRGBO(9, 8, 7, 0.72)') &&
        semantic.contains(
          "@Deprecated('Use canvas instead. Removed in the next minor release.')",
        ),
    'color_semantic.dart emits Ink and Paper roles and deprecated aliases',
  );
}
