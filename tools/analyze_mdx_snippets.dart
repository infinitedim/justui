// ignore_for_file: avoid_print

import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;

class ExtractedSnippet {
  final String relPath;
  final int startLine;
  final String code;
  final bool hasImports;

  ExtractedSnippet({
    required this.relPath,
    required this.startLine,
    required this.code,
    required this.hasImports,
  });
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
  final bool isCombined;

  AnalysisUnit({
    required this.label,
    required this.code,
    required this.lineOrigins,
    this.isCombined = false,
  });
}

class DiagnosticEntry {
  final String severity;
  final String code;
  final String filePath;
  final int line;
  final int column;
  final String message;

  DiagnosticEntry({
    required this.severity,
    required this.code,
    required this.filePath,
    required this.line,
    required this.column,
    required this.message,
  });
}

class PlaceholderSpec {
  final String suffix;
  final String errorCode;
  final String symbol;
  final String reason;

  const PlaceholderSpec(this.suffix, this.errorCode, this.symbol, this.reason);
}

const List<String> _locales = <String>['en', 'id', 'cn'];

// Pre-existing placeholder callbacks/widgets in component doc snippets.
// No wildcards or file-level ignores; stale entries fail the script.
const List<PlaceholderSpec> _placeholderAllowlist = <PlaceholderSpec>[
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_FUNCTION',
    '_showDeleteDialog',
    'Placeholder callback helper in button doc snippet',
  ),
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_FUNCTION',
    '_proceedToPayment',
    'Placeholder callback helper in button doc snippet',
  ),
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_IDENTIFIER',
    'api',
    'Placeholder API client variable in button async snippet',
  ),
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_IDENTIFIER',
    '_saveDraft',
    'Placeholder callback tear-off in button doc snippet',
  ),
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_IDENTIFIER',
    '_confirmDiscard',
    'Placeholder callback tear-off in button doc snippet',
  ),
  PlaceholderSpec(
    'components/button.mdx',
    'UNDEFINED_IDENTIFIER',
    '_openSupport',
    'Placeholder callback tear-off in button doc snippet',
  ),
  PlaceholderSpec(
    'components/dialog.mdx',
    'CREATION_WITH_NON_TYPE',
    'MyAppHome',
    'Placeholder home widget in dialog doc snippet',
  ),
  PlaceholderSpec(
    'components/sheet.mdx',
    'CREATION_WITH_NON_TYPE',
    'MyAppHome',
    'Placeholder home widget in sheet doc snippet',
  ),
  PlaceholderSpec(
    'components/tabs.mdx',
    'CREATION_WITH_NON_TYPE',
    'AccountSettingsView',
    'Placeholder tab body widget in tabs doc snippet',
  ),
  PlaceholderSpec(
    'components/tabs.mdx',
    'CREATION_WITH_NON_TYPE',
    'SecuritySettingsView',
    'Placeholder tab body widget in tabs doc snippet',
  ),
  PlaceholderSpec(
    'components/tabs.mdx',
    'CREATION_WITH_NON_TYPE',
    'NotificationSettingsView',
    'Placeholder tab body widget in tabs doc snippet',
  ),
  PlaceholderSpec(
    'components/tabs.mdx',
    'CREATION_WITH_NON_TYPE',
    'TransactionHistoryView',
    'Placeholder tab body widget in tabs doc snippet',
  ),
  PlaceholderSpec(
    'components/toast.mdx',
    'CREATION_WITH_NON_TYPE',
    'MyAppHome',
    'Placeholder home widget in toast doc snippet',
  ),
];

final RegExp _blockquotePrefix = RegExp(r'^\s*(?:>\s?)+');
final RegExp _importDirective = RegExp(
  r'''^\s*import\s+['"][^'"]+['"]''',
  multiLine: true,
);
final RegExp _quotedSymbol = RegExp(r"'([^']+)'");

List<File> findMdxFiles(Directory dir) {
  final List<File> files = <File>[];
  if (!dir.existsSync()) return files;
  for (final FileSystemEntity entity in dir.listSync(recursive: true)) {
    if (entity is File && entity.path.endsWith('.mdx')) files.add(entity);
  }
  files.sort((File a, File b) => a.path.compareTo(b.path));
  return files;
}

bool isCommentOnly(String code) {
  for (final String line in code.split('\n')) {
    final String trimmed = line.trim();
    if (trimmed.isNotEmpty && !trimmed.startsWith('//')) return false;
  }
  return true;
}

(List<ExtractedSnippet>, int) extractDartSnippets(
  File file,
  String projectRoot,
) {
  final String relPath = p
      .relative(file.path, from: projectRoot)
      .replaceAll('\\', '/');
  final List<String> lines = file.readAsLinesSync();
  final List<ExtractedSnippet> snippets = <ExtractedSnippet>[];
  int commentOnlyCount = 0;
  bool inSnippet = false;
  int startLine = 0;
  final StringBuffer buffer = StringBuffer();

  for (int i = 0; i < lines.length; i++) {
    final String stripped = lines[i].replaceFirst(_blockquotePrefix, '');
    final String trimmed = stripped.trim();
    if (!inSnippet) {
      if (trimmed == '```dart' || trimmed.startsWith('```dart ')) {
        inSnippet = true;
        startLine = i + 1;
        buffer.clear();
      }
    } else if (trimmed == '```') {
      inSnippet = false;
      final String code = buffer.toString();
      if (isCommentOnly(code)) {
        commentOnlyCount++;
      } else {
        snippets.add(
          ExtractedSnippet(
            relPath: relPath,
            startLine: startLine,
            code: code,
            hasImports: _importDirective.hasMatch(code),
          ),
        );
      }
      buffer.clear();
    } else {
      buffer.writeln(stripped);
    }
  }
  return (snippets, commentOnlyCount);
}

AnalysisUnit unitFromSnippet(ExtractedSnippet snippet) {
  final List<String> lines = snippet.code.split('\n');
  final List<LineOrigin> origins = <LineOrigin>[
    for (int i = 0; i < lines.length; i++)
      LineOrigin(relPath: snippet.relPath, mdxLine: snippet.startLine + 1 + i),
  ];
  return AnalysisUnit(
    label: '${snippet.relPath}:${snippet.startLine}',
    code: snippet.code,
    lineOrigins: origins,
  );
}

AnalysisUnit combineSnippets(
  String label,
  List<(String, LineOrigin)> extraHeaderLines,
  List<ExtractedSnippet> parts,
) {
  final StringBuffer code = StringBuffer();
  final List<LineOrigin> origins = <LineOrigin>[];
  for (final (String line, LineOrigin origin) in extraHeaderLines) {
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
  return AnalysisUnit(
    label: label,
    code: code.toString(),
    lineOrigins: origins,
    isCombined: true,
  );
}

(List<AnalysisUnit>, int, int, int) buildAnalysisUnits(
  List<File> mdxFiles,
  String projectRoot,
) {
  final List<AnalysisUnit> units = <AnalysisUnit>[];
  int commentOnlySkipped = 0;
  int importLessSkipped = 0;
  int quickStartCombinedLocales = 0;

  for (final File file in mdxFiles) {
    final (List<ExtractedSnippet> snippets, int comments) = extractDartSnippets(
      file,
      projectRoot,
    );
    commentOnlySkipped += comments;
    final String relPath = p
        .relative(file.path, from: projectRoot)
        .replaceAll('\\', '/');

    if (relPath.endsWith('/quick-start.mdx')) {
      final int added = addQuickStartUnits(relPath, snippets, units);
      if (added > 0) {
        quickStartCombinedLocales++;
        continue;
      }
    }

    for (final ExtractedSnippet snippet in snippets) {
      if (snippet.hasImports) {
        units.add(unitFromSnippet(snippet));
      } else {
        importLessSkipped++;
      }
    }
  }
  return (
    units,
    quickStartCombinedLocales,
    importLessSkipped,
    commentOnlySkipped,
  );
}

int addQuickStartUnits(
  String relPath,
  List<ExtractedSnippet> snippets,
  List<AnalysisUnit> out,
) {
  ExtractedSnippet? step2;
  ExtractedSnippet? step3;
  ExtractedSnippet? materialApp;
  for (final ExtractedSnippet s in snippets) {
    if (s.code.contains('void main()') && s.code.contains('class MyApp')) {
      step2 = s;
    } else if (s.code.contains('class HomeScreen')) {
      step3 = s;
    } else if (s.code.contains('MaterialApp(') &&
        s.code.contains('class MyApp')) {
      materialApp = s;
    }
  }
  if (step2 == null || step3 == null || materialApp == null) return 0;

  out.add(
    combineSnippets(
      '$relPath [step2+step3]',
      <(String, LineOrigin)>[],
      <ExtractedSnippet>[step2, step3],
    ),
  );

  // MaterialApp replaces MyApp from Step 2 while keeping Step 2's button import.
  final List<(String, LineOrigin)> extraImports = <(String, LineOrigin)>[];
  final List<String> step2Lines = step2.code.split('\n');
  for (int i = 0; i < step2Lines.length; i++) {
    final String line = step2Lines[i];
    if (line.contains('widgets/button/just_button.dart') &&
        !materialApp.code.contains('widgets/button/just_button.dart')) {
      extraImports.add((
        line,
        LineOrigin(relPath: step2.relPath, mdxLine: step2.startLine + 1 + i),
      ));
    }
  }
  out.add(
    combineSnippets(
      '$relPath [materialApp+step3]',
      extraImports,
      <ExtractedSnippet>[materialApp, step3],
    ),
  );

  for (final ExtractedSnippet s in snippets) {
    if (!identical(s, step2) &&
        !identical(s, step3) &&
        !identical(s, materialApp) &&
        s.hasImports) {
      out.add(unitFromSnippet(s));
    }
  }
  return 2;
}

void writeFileCreatingDirs(String filePath, String contents) {
  final File file = File(filePath);
  file.parent.createSync(recursive: true);
  file.writeAsStringSync(contents);
}

void scaffoldConsumerPackage(String projectRoot, String appDir) {
  writeFileCreatingDirs(
    p.join(appDir, 'pubspec.yaml'),
    'name: your_app\nenvironment:\n  sdk: ">=3.13.0 <4.0.0"\n',
  );
  writeFileCreatingDirs(
    p.join(appDir, 'lib', 'core', 'just_ui_core.dart'),
    "export 'package:just_ui_core/just_ui_core.dart';\n",
  );
  writeFileCreatingDirs(
    p.join(appDir, 'lib', 'core', 'theme', 'just_theme.dart'),
    "import 'dart:ui' show Brightness;\nimport '../just_ui_core.dart';\n\n"
    'final JustThemeData justThemeLight = JustThemeData.inkAndPaper(brightness: Brightness.light);\n'
    'final JustThemeData justThemeDark = JustThemeData.inkAndPaper(brightness: Brightness.dark);\n'
    'final JustThemeData justTheme = justThemeLight;\n',
  );
  writeFileCreatingDirs(
    p.join(appDir, 'lib', 'tokens', 'just_ui_tokens.dart'),
    "export 'package:just_ui_tokens/just_ui_tokens.dart';\n",
  );

  final Directory tokensSrcDir = Directory(
    p.join(projectRoot, 'packages', 'tokens', 'lib', 'src'),
  );
  final String tokensLibDir = p.join(projectRoot, 'packages', 'tokens', 'lib');
  for (final FileSystemEntity entity in tokensSrcDir.listSync(
    recursive: true,
  )) {
    if (entity is File && entity.path.endsWith('.dart')) {
      final String relFromSrc = p
          .relative(entity.path, from: tokensSrcDir.path)
          .replaceAll('\\', '/');
      final String libRel = p
          .relative(entity.path, from: tokensLibDir)
          .replaceAll('\\', '/');
      writeFileCreatingDirs(
        p.join(appDir, 'lib', 'tokens', relFromSrc),
        "export 'package:just_ui_tokens/$libRel';\n",
      );
    }
  }

  final Map<String, String> coreComponents = <String, String>{};
  final String coreLibDir = p.join(projectRoot, 'packages', 'core', 'lib');
  for (final FileSystemEntity entity in Directory(
    p.join(coreLibDir, 'src', 'components'),
  ).listSync(recursive: true)) {
    if (entity is File && entity.path.endsWith('.dart')) {
      coreComponents[p.basename(entity.path)] = p
          .relative(entity.path, from: coreLibDir)
          .replaceAll('\\', '/');
    }
  }

  final Map<String, Object?> decoded = jsonDecode(
    File(p.join(projectRoot, 'registry', 'index.json')).readAsStringSync(),
  ) as Map<String, Object?>;
  for (final Object? rawComp
      in decoded['components'] as List<Object?>? ?? <Object?>[]) {
    final Map<String, Object?> comp = rawComp! as Map<String, Object?>;
    if (comp['internal'] == true) continue;
    final String slug = comp['name']! as String;
    final Map<String, Object?> files =
        comp['files'] as Map<String, Object?>? ?? <String, Object?>{};
    for (final String section in const <String>['common', 'default']) {
      for (final Object? rawEntry
          in files[section] as List<Object?>? ?? <Object?>[]) {
        final Map<String, Object?> entry = rawEntry! as Map<String, Object?>;
        final String fileName = entry['name']! as String;
        final String? coreRel = coreComponents[fileName];
        if (coreRel == null) {
          throw StateError(
            'Registry file $slug/$fileName missing in packages/core',
          );
        }
        writeFileCreatingDirs(
          p.join(appDir, 'lib', 'widgets', slug, fileName),
          "export 'package:just_ui_core/$coreRel';\n",
        );
      }
    }
  }
}

void writePackageConfigAndOptions(String projectRoot, String appDir) {
  final File srcConfig = File(
    p.join(projectRoot, '.dart_tool', 'package_config.json'),
  );
  if (!srcConfig.existsSync()) {
    throw StateError(
      'Missing ${srcConfig.path}; run dart pub get --enforce-lockfile first.',
    );
  }
  final String configDir = srcConfig.parent.path;
  final Map<String, Object?> decoded =
      jsonDecode(srcConfig.readAsStringSync()) as Map<String, Object?>;
  final List<Map<String, Object?>> packages = <Map<String, Object?>>[
    for (final Object? item
        in decoded['packages'] as List<Object?>? ?? <Object?>[])
      () {
        final Map<String, Object?> pkg = Map<String, Object?>.from(
          item! as Map<String, Object?>,
        );
        final String rootUri = pkg['rootUri']! as String;
        if (!rootUri.contains('://')) {
          pkg['rootUri'] = Uri.directory(
            p.normalize(p.join(configDir, rootUri)),
          ).toString();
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
  decoded['packages'] = packages;
  writeFileCreatingDirs(
    p.join(appDir, '.dart_tool', 'package_config.json'),
    jsonEncode(decoded),
  );
  writeFileCreatingDirs(
    p.join(appDir, 'analysis_options.yaml'),
    'analyzer:\n  enable-experiment:\n    - primary-constructors\n'
    '  language:\n    strict-casts: true\n    strict-inference: true\n    strict-raw-types: true\n'
    '  errors:\n    missing_required_param: error\n    missing_return: error\n',
  );
}

List<DiagnosticEntry> parseDiagnostics(String output) {
  final List<DiagnosticEntry> results = <DiagnosticEntry>[];
  final RegExp pattern = RegExp(
    r'^(ERROR|WARNING|INFO)\|[^|]*\|([^|]+)\|([^|]+)\|(\d+)\|(\d+)\|\d+\|(.*)$',
  );
  for (final String rawLine in output.split('\n')) {
    final RegExpMatch? match = pattern.firstMatch(rawLine.trim());
    if (match == null) continue;
    results.add(
      DiagnosticEntry(
        severity: match.group(1)!,
        code: match.group(2)!,
        filePath: match.group(3)!,
        line: int.parse(match.group(4)!),
        column: int.parse(match.group(5)!),
        message: match.group(6)!,
      ),
    );
  }
  return results;
}

String? allowlistKeyFor(String relPath, String errorCode, String? symbol) {
  if (symbol == null) return null;
  const String prefix = 'apps/docs/content/docs/';
  if (!relPath.startsWith(prefix)) return null;
  return '${relPath.substring(prefix.length)}|$errorCode|$symbol';
}

void main(List<String> args) {
  final String scriptPath = File(Platform.script.toFilePath()).absolute
      .resolveSymbolicLinksSync();
  final String projectRoot = p.dirname(p.dirname(scriptPath));
  final List<File> mdxFiles = findMdxFiles(
    Directory(p.join(projectRoot, 'apps', 'docs', 'content', 'docs')),
  );
  final (
    List<AnalysisUnit> units,
    int combinedLocales,
    int importLessSkipped,
    int commentOnlySkipped,
  ) = buildAnalysisUnits(
    mdxFiles,
    projectRoot,
  );

  final Map<String, int> allowlistHits = <String, int>{
    for (final String locale in _locales)
      for (final PlaceholderSpec spec in _placeholderAllowlist)
        '$locale/${spec.suffix}|${spec.errorCode}|${spec.symbol}': 0,
  };

  final Map<String, List<AnalysisUnit>> byCode = <String, List<AnalysisUnit>>{};
  for (final AnalysisUnit unit in units) {
    byCode.putIfAbsent(unit.code, () => <AnalysisUnit>[]).add(unit);
  }

  final Directory tempRoot = Directory.systemTemp.createTempSync(
    'justui_mdx_analyze_',
  );
  try {
    final String appDir = p.join(tempRoot.path, 'your_app');
    scaffoldConsumerPackage(projectRoot, appDir);
    writePackageConfigAndOptions(projectRoot, appDir);

    final Map<String, List<AnalysisUnit>> fileToUnits =
        <String, List<AnalysisUnit>>{};
    int idx = 0;
    for (final List<AnalysisUnit> group in byCode.values) {
      idx++;
      final String snippetFile = p.join(
        appDir,
        'lib',
        'snippets',
        's_$idx.dart',
      );
      writeFileCreatingDirs(snippetFile, group.first.code);
      fileToUnits[p.normalize(snippetFile)] = group;
    }

    final ProcessResult result = Process.runSync(
      Platform.resolvedExecutable,
      <String>[
        'analyze',
        '--format=machine',
        p.join(appDir, 'lib', 'snippets'),
      ],
      workingDirectory: appDir,
    );
    final List<DiagnosticEntry> diagnostics = parseDiagnostics(
      '${result.stdout}\n${result.stderr}',
    );
    final List<DiagnosticEntry> errors = diagnostics
        .where((DiagnosticEntry d) => d.severity == 'ERROR')
        .toList();

    int unexpectedErrors = 0;
    int placeholderHits = 0;
    for (final DiagnosticEntry diag in errors) {
      final List<AnalysisUnit>? origins =
          fileToUnits[p.normalize(diag.filePath)];
      if (origins == null || origins.isEmpty) {
        stderr.writeln(
          'ERROR ${diag.code} at ${diag.filePath}:${diag.line}:${diag.column}: ${diag.message}',
        );
        unexpectedErrors++;
        continue;
      }
      final String? symbol = _quotedSymbol.firstMatch(diag.message)?.group(1);
      for (final AnalysisUnit origin in origins) {
        final LineOrigin loc =
            diag.line >= 1 && diag.line <= origin.lineOrigins.length
            ? origin.lineOrigins[diag.line - 1]
            : LineOrigin(relPath: origin.label, mdxLine: diag.line);
        final String? key = allowlistKeyFor(loc.relPath, diag.code, symbol);
        if (key != null && allowlistHits.containsKey(key)) {
          allowlistHits[key] = allowlistHits[key]! + 1;
          placeholderHits++;
        } else {
          stderr.writeln(
            'ERROR ${loc.relPath}:${loc.mdxLine} (${diag.code}): ${diag.message}',
          );
          unexpectedErrors++;
        }
      }
    }

    final List<String> staleEntries = <String>[
      for (final MapEntry<String, int> entry in allowlistHits.entries)
        if (entry.value == 0) entry.key,
    ];
    for (final String stale in staleEntries) {
      stderr.writeln('STALE ALLOWLIST ENTRY (0 hits): $stale');
    }

    if (unexpectedErrors > 0 || staleEntries.isNotEmpty) {
      stderr.writeln(
        'MDX dart analyze failed: $unexpectedErrors unexpected error(s), ${staleEntries.length} stale allowlist entry(ies).',
      );
      exit(1);
    }
    if (result.exitCode != 0 && diagnostics.isEmpty) {
      stderr.writeln(
        'dart analyze failed with exit code ${result.exitCode}:\n${result.stdout}\n${result.stderr}',
      );
      exit(result.exitCode);
    }

    print(
      'Combined quick-start.mdx snippets (Step 2 + Step 3, MaterialApp + Step 3) for $combinedLocales locale(s).',
    );
    print(
      'Analyzed ${units.length} full unit(s) (${byCode.length} unique) across ${mdxFiles.length} MDX files: '
      '0 unexpected errors, $placeholderHits allowlisted placeholder hits, '
      '$importLessSkipped import-less fragments skipped, $commentOnlySkipped comment-only skipped.',
    );
  } finally {
    tempRoot.deleteSync(recursive: true);
  }
}
