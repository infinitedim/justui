// ignore_for_file: avoid_print

import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;

class ExtractedSnippet {
  final String relPath;
  final int startLine;
  final String code;
  final bool hasImports;
  ExtractedSnippet(this.relPath, this.startLine, this.code, this.hasImports);
}

class LineOrigin {
  final String relPath;
  final int mdxLine;
  LineOrigin({required this.relPath, required this.mdxLine});
}

class AnalysisUnit {
  final String label;
  final String code;
  final List<LineOrigin> lineOrigins;
  AnalysisUnit(this.label, this.code, this.lineOrigins);
}

const List<String> locales = <String>['en', 'id', 'cn'];

// Pre-existing placeholder callbacks/widgets in component doc snippets.
// Format: (suffix, errorCode, symbol). No wildcards; stale/dup hits fail.
const List<(String, String, String)> _placeholders = <(String, String, String)>[
  ('components/button.mdx', 'UNDEFINED_FUNCTION', '_showDeleteDialog'),
  ('components/button.mdx', 'UNDEFINED_FUNCTION', '_proceedToPayment'),
  ('components/button.mdx', 'UNDEFINED_IDENTIFIER', 'api'),
  ('components/button.mdx', 'UNDEFINED_IDENTIFIER', '_saveDraft'),
  ('components/button.mdx', 'UNDEFINED_IDENTIFIER', '_confirmDiscard'),
  ('components/button.mdx', 'UNDEFINED_IDENTIFIER', '_openSupport'),
  ('components/dialog.mdx', 'CREATION_WITH_NON_TYPE', 'MyAppHome'),
  ('components/sheet.mdx', 'CREATION_WITH_NON_TYPE', 'MyAppHome'),
  ('components/tabs.mdx', 'CREATION_WITH_NON_TYPE', 'AccountSettingsView'),
  ('components/tabs.mdx', 'CREATION_WITH_NON_TYPE', 'SecuritySettingsView'),
  ('components/tabs.mdx', 'CREATION_WITH_NON_TYPE', 'NotificationSettingsView'),
  ('components/tabs.mdx', 'CREATION_WITH_NON_TYPE', 'TransactionHistoryView'),
  ('components/toast.mdx', 'CREATION_WITH_NON_TYPE', 'MyAppHome'),
];

Map<String, int> initialAllowlistHits() => <String, int>{
  for (final String locale in locales)
    for (final (String sfx, String code, String sym) in _placeholders)
      '$locale/$sfx|$code|$sym': 0,
};

final RegExp _blockquotePrefix = RegExp(r'^\s*(?:>\s?)+');
final RegExp _importDirective = RegExp(
  r'''^\s*import\s+['"][^'"]+['"]''',
  multiLine: true,
);
final RegExp _validSlug = RegExp(r'^_?[a-z][a-z0-9_-]*$');
final RegExp _validFileName = RegExp(r'^[a-z0-9_]+\.dart$');

List<File> findMdxFiles(Directory dir) {
  final List<File> files = <File>[];
  if (!dir.existsSync()) return files;
  for (final FileSystemEntity entity in dir.listSync(recursive: true)) {
    if (entity is File && entity.path.endsWith('.mdx')) files.add(entity);
  }
  files.sort((File a, File b) => a.path.compareTo(b.path));
  return files;
}

bool isCommentOnly(String code) => code
    .split('\n')
    .every((String l) => l.trim().isEmpty || l.trim().startsWith('//'));

(List<ExtractedSnippet>, int) extractDartSnippets(File file, String root) {
  final String relPath = p
      .relative(file.path, from: root)
      .replaceAll('\\', '/');
  final List<String> lines = file.readAsLinesSync();
  final List<ExtractedSnippet> out = <ExtractedSnippet>[];
  int commentOnly = 0;
  bool inSnippet = false;
  int startLine = 0;
  final StringBuffer buf = StringBuffer();
  for (int i = 0; i < lines.length; i++) {
    final String stripped = lines[i].replaceFirst(_blockquotePrefix, '');
    final String trimmed = stripped.trim();
    if (!inSnippet &&
        (trimmed == '```dart' || trimmed.startsWith('```dart '))) {
      inSnippet = true;
      startLine = i + 1;
      buf.clear();
    } else if (inSnippet && trimmed == '```') {
      inSnippet = false;
      final String code = buf.toString();
      if (isCommentOnly(code)) {
        commentOnly++;
      } else {
        out.add(
          ExtractedSnippet(
            relPath,
            startLine,
            code,
            _importDirective.hasMatch(code),
          ),
        );
      }
      buf.clear();
    } else if (inSnippet) {
      buf.writeln(stripped);
    }
  }
  return (out, commentOnly);
}

AnalysisUnit unitFromSnippet(ExtractedSnippet s) {
  final List<String> lines = s.code.split('\n');
  return AnalysisUnit('${s.relPath}:${s.startLine}', s.code, <LineOrigin>[
    for (int i = 0; i < lines.length; i++)
      LineOrigin(relPath: s.relPath, mdxLine: s.startLine + 1 + i),
  ]);
}

AnalysisUnit combineSnippets(
  String label,
  List<(String, LineOrigin)> headers,
  List<ExtractedSnippet> parts,
) {
  final StringBuffer code = StringBuffer();
  final List<LineOrigin> origins = <LineOrigin>[];
  for (final (String line, LineOrigin origin) in headers) {
    code.writeln(line);
    origins.add(origin);
  }
  for (final ExtractedSnippet part in parts) {
    final List<String> lines = part.code.split('\n');
    for (int i = 0; i < lines.length; i++) {
      if (i == lines.length - 1 && lines[i].isEmpty) continue;
      code.writeln(lines[i]);
      origins.add(
        LineOrigin(relPath: part.relPath, mdxLine: part.startLine + 1 + i),
      );
    }
  }
  return AnalysisUnit(label, code.toString(), origins);
}

int addQuickStartUnits(
  String relPath,
  List<ExtractedSnippet> snippets,
  List<AnalysisUnit> out,
) {
  ExtractedSnippet? step2;
  ExtractedSnippet? step3;
  ExtractedSnippet? matApp;
  for (final ExtractedSnippet s in snippets) {
    if (s.code.contains('void main()') && s.code.contains('class MyApp')) {
      step2 = s;
    } else if (s.code.contains('class HomeScreen')) {
      step3 = s;
    } else if (s.code.contains('MaterialApp(') &&
        s.code.contains('class MyApp')) {
      matApp = s;
    }
  }
  if (step2 == null || step3 == null || matApp == null) return 0;
  out.add(
    combineSnippets(
      '$relPath [step2+step3]',
      <(String, LineOrigin)>[],
      <ExtractedSnippet>[step2, step3],
    ),
  );
  // MaterialApp replaces MyApp from Step 2 while keeping Step 2's button import.
  final List<(String, LineOrigin)> extra = <(String, LineOrigin)>[];
  final List<String> lines = step2.code.split('\n');
  for (int i = 0; i < lines.length; i++) {
    if (lines[i].contains('widgets/button/just_button.dart') &&
        !matApp.code.contains('widgets/button/just_button.dart')) {
      extra.add((
        lines[i],
        LineOrigin(relPath: step2.relPath, mdxLine: step2.startLine + 1 + i),
      ));
    }
  }
  out.add(
    combineSnippets('$relPath [materialApp+step3]', extra, <ExtractedSnippet>[
      matApp,
      step3,
    ]),
  );
  for (final ExtractedSnippet s in snippets) {
    if (!identical(s, step2) &&
        !identical(s, step3) &&
        !identical(s, matApp) &&
        s.hasImports) {
      out.add(unitFromSnippet(s));
    }
  }
  return 2;
}

(List<AnalysisUnit>, int, int, int) buildAnalysisUnits(
  List<File> mdxFiles,
  String root,
) {
  final List<AnalysisUnit> units = <AnalysisUnit>[];
  int commentOnly = 0;
  int importLess = 0;
  int combinedLocales = 0;
  for (final File file in mdxFiles) {
    final (List<ExtractedSnippet> snips, int c) = extractDartSnippets(
      file,
      root,
    );
    commentOnly += c;
    final String rel = p.relative(file.path, from: root).replaceAll('\\', '/');
    if (rel.endsWith('/quick-start.mdx') &&
        addQuickStartUnits(rel, snips, units) > 0) {
      combinedLocales++;
      continue;
    }
    for (final ExtractedSnippet s in snips) {
      if (s.hasImports) {
        units.add(unitFromSnippet(s));
      } else {
        importLess++;
      }
    }
  }
  return (units, combinedLocales, importLess, commentOnly);
}

void writeFileSafe(String rootDir, String destPath, String contents) {
  final String normRoot = p.normalize(rootDir);
  final String normDest = p.normalize(destPath);
  if (!p.isWithin(normRoot, normDest)) {
    throw StateError('Refusing write outside $normRoot: $normDest');
  }
  final File file = File(normDest);
  file.parent.createSync(recursive: true);
  file.writeAsStringSync(contents);
}

void scaffoldCoreAndTokens(String root, String appDir) {
  writeFileSafe(
    appDir,
    p.join(appDir, 'pubspec.yaml'),
    'name: your_app\nenvironment:\n  sdk: ">=3.13.0 <4.0.0"\n',
  );
  writeFileSafe(
    appDir,
    p.join(appDir, 'lib', 'core', 'just_ui_core.dart'),
    "export 'package:just_ui_core/just_ui_core.dart';\n",
  );
  writeFileSafe(
    appDir,
    p.join(appDir, 'lib', 'core', 'theme', 'just_theme.dart'),
    "import 'dart:ui' show Brightness;\nimport '../just_ui_core.dart';\n"
    'final JustThemeData justThemeLight = JustThemeData.inkAndPaper(brightness: Brightness.light);\n'
    'final JustThemeData justThemeDark = JustThemeData.inkAndPaper(brightness: Brightness.dark);\n'
    'final JustThemeData justTheme = justThemeLight;\n',
  );
  writeFileSafe(
    appDir,
    p.join(appDir, 'lib', 'tokens', 'just_ui_tokens.dart'),
    "export 'package:just_ui_tokens/just_ui_tokens.dart';\n",
  );
  final String srcDir = p.join(root, 'packages', 'tokens', 'lib', 'src');
  final String libDir = p.join(root, 'packages', 'tokens', 'lib');
  for (final FileSystemEntity e in Directory(
    srcDir,
  ).listSync(recursive: true)) {
    if (e is File && e.path.endsWith('.dart')) {
      final String relSrc = p
          .relative(e.path, from: srcDir)
          .replaceAll('\\', '/');
      final String relLib = p
          .relative(e.path, from: libDir)
          .replaceAll('\\', '/');
      writeFileSafe(
        appDir,
        p.join(appDir, 'lib', 'tokens', relSrc),
        "export 'package:just_ui_tokens/$relLib';\n",
      );
    }
  }
}

void scaffoldRegistryWidgets(String root, String appDir) {
  final String coreLib = p.join(root, 'packages', 'core', 'lib');
  final String coreComp = p.join(coreLib, 'src', 'components');
  final Map<String, String> byName = <String, String>{};
  for (final FileSystemEntity e in Directory(
    coreComp,
  ).listSync(recursive: true)) {
    if (e is File && e.path.endsWith('.dart')) {
      final String norm = p.normalize(e.path);
      if (!p.isWithin(coreComp, norm)) {
        throw StateError('Unexpected component path outside core: $norm');
      }
      byName[p.basename(norm)] = p
          .relative(norm, from: coreLib)
          .replaceAll('\\', '/');
    }
  }
  final String widgetsRoot = p.join(appDir, 'lib', 'widgets');
  final Map<String, Object?> idx = jsonDecode(
    File(p.join(root, 'registry', 'index.json')).readAsStringSync(),
  ) as Map<String, Object?>;
  for (final Object? raw
      in idx['components'] as List<Object?>? ?? <Object?>[]) {
    final Map<String, Object?> c = raw! as Map<String, Object?>;
    if (c['internal'] == true) continue;
    final String slug = c['name']! as String;
    if (!_validSlug.hasMatch(slug)) throw StateError('Invalid slug: $slug');
    final Map<String, Object?> files =
        c['files'] as Map<String, Object?>? ?? <String, Object?>{};
    for (final String sec in const <String>['common', 'default']) {
      for (final Object? rawF in files[sec] as List<Object?>? ?? <Object?>[]) {
        final String fName = (rawF! as Map<String, Object?>)['name']! as String;
        if (!_validFileName.hasMatch(fName)) {
          throw StateError('Invalid file name: $slug/$fName');
        }
        final String? coreRel = byName[fName];
        if (coreRel == null) throw StateError('Missing in core: $slug/$fName');
        writeFileSafe(
          widgetsRoot,
          p.join(widgetsRoot, slug, fName),
          "export 'package:just_ui_core/$coreRel';\n",
        );
      }
    }
  }
}

void writePackageConfigAndOptions(String root, String appDir) {
  final File src = File(p.join(root, '.dart_tool', 'package_config.json'));
  if (!src.existsSync()) {
    throw StateError(
      'Missing ${src.path}; run dart pub get --enforce-lockfile.',
    );
  }
  final String cfgDir = src.parent.path;
  final Map<String, Object?> decoded =
      jsonDecode(src.readAsStringSync()) as Map<String, Object?>;
  final List<Map<String, Object?>> pkgs = <Map<String, Object?>>[
    for (final Object? item
        in decoded['packages'] as List<Object?>? ?? <Object?>[])
      () {
        final Map<String, Object?> pkg = Map<String, Object?>.from(
          item! as Map<String, Object?>,
        );
        final String uri = pkg['rootUri']! as String;
        if (!uri.contains('://')) {
          pkg['rootUri'] = Uri.directory(p.normalize(p.join(cfgDir, uri)))
              .toString();
        }
        return pkg;
      }(),
    <String, Object?>{
      'name': 'your_app',
      'rootUri': Uri.directory(appDir).toString(),
      'packageUri': 'lib/',
      'languageVersion': '3.13',
    },
  ];
  decoded['packages'] = pkgs;
  writeFileSafe(
    appDir,
    p.join(appDir, '.dart_tool', 'package_config.json'),
    jsonEncode(decoded),
  );
  writeFileSafe(
    appDir,
    p.join(appDir, 'analysis_options.yaml'),
    'analyzer:\n  enable-experiment:\n    - primary-constructors\n'
    '  language:\n    strict-casts: true\n    strict-inference: true\n    strict-raw-types: true\n'
    '  errors:\n    missing_required_param: error\n    missing_return: error\n',
  );
}
