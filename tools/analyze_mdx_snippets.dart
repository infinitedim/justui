// ignore_for_file: avoid_print

import 'dart:io';

import 'package:path/path.dart' as p;

import 'analyze_mdx_snippets_helpers.dart';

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

final RegExp _quotedSymbol = RegExp(r"'([^']+)'");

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

String? validateAnalyzeProcessResult(
  ProcessResult result,
  List<DiagnosticEntry> diagnostics,
) {
  final String stderrText = result.stderr.toString().trim();
  if (stderrText.isNotEmpty) {
    return 'dart analyze wrote unexpected stderr:\n$stderrText';
  }
  final int code = result.exitCode;
  if (code < 0 || code > 3) {
    return 'dart analyze exited with unexpected status code $code';
  }
  final int errors = diagnostics
      .where((DiagnosticEntry d) => d.severity == 'ERROR')
      .length;
  final int warnings = diagnostics
      .where((DiagnosticEntry d) => d.severity == 'WARNING')
      .length;
  final int infos = diagnostics
      .where((DiagnosticEntry d) => d.severity == 'INFO')
      .length;
  final bool ok = switch (code) {
    0 => errors == 0 && warnings == 0,
    1 => errors == 0 && warnings == 0 && infos > 0,
    2 => errors == 0 && warnings > 0,
    3 => errors > 0,
    _ => false,
  };
  return ok
      ? null
      : 'dart analyze exit code $code mismatches (E=$errors, W=$warnings, I=$infos)';
}

(int, int) evaluateErrors(
  List<DiagnosticEntry> errors,
  Map<String, List<AnalysisUnit>> fileToUnits,
  Map<String, int> allowlistHits,
) {
  int unexpectedErrors = 0;
  int placeholderHits = 0;
  for (final DiagnosticEntry diag in errors) {
    final List<AnalysisUnit>? origins = fileToUnits[p.normalize(diag.filePath)];
    if (origins == null || origins.isEmpty) {
      stderr.writeln(
        'ERROR ${diag.code} at ${diag.filePath}:${diag.line}: ${diag.message}',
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
  return (unexpectedErrors, placeholderHits);
}

Map<String, List<AnalysisUnit>> writeSnippetFiles(
  String appDir,
  Map<String, List<AnalysisUnit>> byCode,
) {
  final Map<String, List<AnalysisUnit>> fileToUnits =
      <String, List<AnalysisUnit>>{};
  int idx = 0;
  for (final List<AnalysisUnit> group in byCode.values) {
    idx++;
    final String snippetFile = p.join(appDir, 'lib', 'snippets', 's_$idx.dart');
    writeFileSafe(appDir, snippetFile, group.first.code);
    fileToUnits[p.normalize(snippetFile)] = group;
  }
  return fileToUnits;
}

bool reportAllowlistProblems(
  int unexpectedErrors,
  Map<String, int> allowlistHits,
) {
  int stale = 0;
  int duplicates = 0;
  for (final MapEntry<String, int> entry in allowlistHits.entries) {
    if (entry.value == 0) {
      stderr.writeln('STALE ALLOWLIST ENTRY (0 hits): ${entry.key}');
      stale++;
    } else if (entry.value > 1) {
      stderr.writeln(
        'DUPLICATE ALLOWLIST HIT (${entry.value} hits): ${entry.key}',
      );
      duplicates++;
    }
  }
  if (unexpectedErrors > 0 || stale > 0 || duplicates > 0) {
    stderr.writeln(
      'MDX dart analyze failed: $unexpectedErrors unexpected, $stale stale, $duplicates duplicate.',
    );
    return true;
  }
  return false;
}

int executeInTempWorkspace(
  String projectRoot,
  Map<String, List<AnalysisUnit>> byCode,
  Map<String, int> allowlistHits,
) {
  final Directory tempRoot = Directory.systemTemp.createTempSync(
    'justui_mdx_analyze_',
  );
  try {
    final String appDir = p.join(tempRoot.path, 'your_app');
    scaffoldCoreAndTokens(projectRoot, appDir);
    scaffoldRegistryWidgets(projectRoot, appDir);
    writePackageConfigAndOptions(projectRoot, appDir);
    final Map<String, List<AnalysisUnit>> fileToUnits = writeSnippetFiles(
      appDir,
      byCode,
    );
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
    final String? procError = validateAnalyzeProcessResult(result, diagnostics);
    if (procError != null) {
      stderr.writeln(procError);
      return -1;
    }
    final List<DiagnosticEntry> errors = diagnostics
        .where((DiagnosticEntry d) => d.severity == 'ERROR')
        .toList();
    final (int unexpected, int hits) = evaluateErrors(
      errors,
      fileToUnits,
      allowlistHits,
    );
    return reportAllowlistProblems(unexpected, allowlistHits) ? -1 : hits;
  } finally {
    tempRoot.deleteSync(recursive: true);
  }
}

int runAnalysis(String projectRoot) {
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
  if (combinedLocales != locales.length) {
    stderr.writeln(
      'Expected ${locales.length} combined quick-start.mdx locales, found $combinedLocales.',
    );
    return 1;
  }
  final Map<String, int> allowlistHits = initialAllowlistHits();
  final Map<String, List<AnalysisUnit>> byCode = <String, List<AnalysisUnit>>{};
  for (final AnalysisUnit unit in units) {
    byCode.putIfAbsent(unit.code, () => <AnalysisUnit>[]).add(unit);
  }
  final int placeholderHits = executeInTempWorkspace(
    projectRoot,
    byCode,
    allowlistHits,
  );
  if (placeholderHits < 0) return 1;
  print(
    'Combined quick-start.mdx snippets (Step 2 + Step 3, MaterialApp + Step 3) for $combinedLocales locale(s).',
  );
  print(
    'Analyzed ${units.length} full unit(s) (${byCode.length} unique) across ${mdxFiles.length} MDX files: '
    '0 unexpected errors, $placeholderHits allowlisted placeholder hits, '
    '$importLessSkipped import-less fragments skipped, $commentOnlySkipped comment-only skipped.',
  );
  return 0;
}

void main(List<String> args) {
  final String scriptPath = File(Platform.script.toFilePath()).absolute
      .resolveSymbolicLinksSync();
  exit(runAnalysis(p.dirname(p.dirname(scriptPath))));
}
