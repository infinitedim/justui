// ignore_for_file: avoid_print

import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;

Set<String> collectDeclaredSymbols(String dirPath) {
  final Set<String> symbols = <String>{};
  final Directory dir = Directory(dirPath);
  if (!dir.existsSync()) {
    return symbols;
  }

  final RegExp symbolRegex = RegExp(
    r'\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?(Just[A-Za-z0-9_]+)\b',
  );

  for (final FileSystemEntity entity in dir.listSync(recursive: true)) {
    if (entity is File && entity.path.endsWith('.dart')) {
      final String content = entity.readAsStringSync();
      for (final RegExpMatch match in symbolRegex.allMatches(content)) {
        final String? name = match.group(1);
        if (name != null) {
          symbols.add(name);
        }
      }
    }
  }
  return symbols;
}

List<File> findMdxFiles(Directory dir) {
  final List<File> files = <File>[];
  if (!dir.existsSync()) {
    return files;
  }

  for (final FileSystemEntity entity in dir.listSync(recursive: true)) {
    if (entity is File && entity.path.endsWith('.mdx')) {
      files.add(entity);
    }
  }
  files.sort((File a, File b) => a.path.compareTo(b.path));
  return files;
}

class DartSnippet {
  final String filePath;
  final int startLine;
  final String code;

  DartSnippet({
    required this.filePath,
    required this.startLine,
    required this.code,
  });
}

final RegExp _blockquotePrefix = RegExp(r'^\s*(?:>\s?)+');

List<DartSnippet> extractSnippets(File file) {
  final List<DartSnippet> snippets = <DartSnippet>[];
  final List<String> lines = file.readAsLinesSync();

  bool inSnippet = false;
  int startLine = 0;
  final StringBuffer buffer = StringBuffer();

  for (int i = 0; i < lines.length; i++) {
    final String line = lines[i].replaceFirst(_blockquotePrefix, '');
    final String trimmed = line.trim();

    if (!inSnippet) {
      if (trimmed == '```dart' || trimmed.startsWith('```dart ')) {
        inSnippet = true;
        startLine = i + 1;
        buffer.clear();
      }
    } else {
      if (trimmed == '```') {
        inSnippet = false;
        snippets.add(
          DartSnippet(
            filePath: file.path,
            startLine: startLine,
            code: buffer.toString(),
          ),
        );
        buffer.clear();
      } else {
        buffer.writeln(line);
      }
    }
  }

  return snippets;
}

bool isCommentOnlySnippet(String code) {
  for (final String line in code.split('\n')) {
    final String trimmed = line.trim();
    if (trimmed.isNotEmpty && !trimmed.startsWith('//')) {
      return false;
    }
  }
  return true;
}

int skipBlockComment(String code, int startIndex, StringBuffer? out) {
  int i = startIndex + 2;
  int depth = 1;
  while (i < code.length && depth > 0) {
    if (i + 1 < code.length && code[i] == '/' && code[i + 1] == '*') {
      depth++;
      i += 2;
    } else if (i + 1 < code.length && code[i] == '*' && code[i + 1] == '/') {
      depth--;
      i += 2;
    } else {
      if (out != null && code[i] == '\n') out.write('\n');
      i++;
    }
  }
  return i;
}

int skipQuotedString(
  String code,
  int startIndex,
  String quote,
  bool isRaw,
  StringBuffer out,
) {
  final bool isTriple =
      startIndex + 2 < code.length &&
      code.substring(startIndex, startIndex + 3) == quote * 3;
  final String delimiter = isTriple ? quote * 3 : quote;
  int i = startIndex + delimiter.length;
  out.write(' ');
  while (i < code.length) {
    if (!isRaw && code[i] == r'\') {
      i += 2;
      continue;
    }
    if (!isRaw &&
        code[i] == r'$' &&
        i + 1 < code.length &&
        code[i + 1] == '{') {
      i = skipInterpolation(code, i + 2, out);
      continue;
    }
    if (code.startsWith(delimiter, i)) {
      return i + delimiter.length;
    }
    if (code[i] == '\n') out.write('\n');
    i++;
  }
  return i;
}

int skipInterpolation(String code, int startIndex, StringBuffer out) {
  int i = startIndex;
  out.write(' ');
  int depth = 1;
  while (i < code.length && depth > 0) {
    final String ch = code[i];
    final String next = i + 1 < code.length ? code[i + 1] : '';
    final bool prevIsWord =
        i > 0 && RegExp(r'[A-Za-z0-9_]').hasMatch(code[i - 1]);
    if (ch == '{') {
      depth++;
      out.write('{');
      i++;
    } else if (ch == '}') {
      depth--;
      out.write(depth == 0 ? ' ' : '}');
      i++;
    } else if (!prevIsWord && ch == 'r' && (next == "'" || next == '"')) {
      i = skipQuotedString(code, i + 1, next, true, out);
    } else if (ch == "'" || ch == '"') {
      i = skipQuotedString(code, i, ch, false, out);
    } else if (ch == '/' && next == '/') {
      while (i < code.length && code[i] != '\n') {
        i++;
      }
    } else if (ch == '/' && next == '*') {
      i = skipBlockComment(code, i, out);
    } else {
      out.write(ch);
      i++;
    }
  }
  return i;
}

String stripDartCommentsAndStrings(String code) {
  final StringBuffer out = StringBuffer();
  int i = 0;
  while (i < code.length) {
    final String ch = code[i];
    final String next = i + 1 < code.length ? code[i + 1] : '';
    if (ch == '/' && next == '/') {
      while (i < code.length && code[i] != '\n') {
        i++;
      }
      continue;
    }
    if (ch == '/' && next == '*') {
      i = skipBlockComment(code, i, out);
      out.write(' ');
      continue;
    }
    final bool prevIsWord =
        i > 0 && RegExp(r'[A-Za-z0-9_]').hasMatch(code[i - 1]);
    if (!prevIsWord && ch == 'r' && (next == "'" || next == '"')) {
      i = skipQuotedString(code, i + 1, next, true, out);
      continue;
    }
    if (ch == "'" || ch == '"') {
      i = skipQuotedString(code, i, ch, false, out);
      continue;
    }
    out.write(ch);
    i++;
  }
  return out.toString();
}

bool checkBalancedBrackets(String code) {
  final List<String> stack = <String>[];
  bool inSingleLineComment = false;
  bool inMultiLineComment = false;
  bool inSingleQuote = false;
  bool inDoubleQuote = false;
  bool inTripleSingleQuote = false;
  bool inTripleDoubleQuote = false;

  for (int i = 0; i < code.length; i++) {
    final String char = code[i];
    final String nextChar = (i + 1 < code.length) ? code[i + 1] : '';
    final String prevChar = (i > 0) ? code[i - 1] : '';

    if (inSingleLineComment) {
      if (char == '\n') inSingleLineComment = false;
      continue;
    }

    if (inMultiLineComment) {
      if (char == '*' && nextChar == '/') {
        inMultiLineComment = false;
        i++;
      }
      continue;
    }

    if (inTripleSingleQuote) {
      if (char == "'" &&
          nextChar == "'" &&
          i + 2 < code.length &&
          code[i + 2] == "'") {
        inTripleSingleQuote = false;
        i += 2;
      }
      continue;
    }

    if (inTripleDoubleQuote) {
      if (char == '"' &&
          nextChar == '"' &&
          i + 2 < code.length &&
          code[i + 2] == '"') {
        inTripleDoubleQuote = false;
        i += 2;
      }
      continue;
    }

    if (inSingleQuote) {
      if (char == "'" && prevChar != r'\') inSingleQuote = false;
      continue;
    }

    if (inDoubleQuote) {
      if (char == '"' && prevChar != r'\') inDoubleQuote = false;
      continue;
    }

    // Check for comment starts
    if (char == '/' && nextChar == '/') {
      inSingleLineComment = true;
      i++;
      continue;
    }
    if (char == '/' && nextChar == '*') {
      inMultiLineComment = true;
      i++;
      continue;
    }

    // Check for string starts
    if (char == "'" &&
        nextChar == "'" &&
        i + 2 < code.length &&
        code[i + 2] == "'") {
      inTripleSingleQuote = true;
      i += 2;
      continue;
    }
    if (char == '"' &&
        nextChar == '"' &&
        i + 2 < code.length &&
        code[i + 2] == '"') {
      inTripleDoubleQuote = true;
      i += 2;
      continue;
    }
    if (char == "'") {
      inSingleQuote = true;
      continue;
    }
    if (char == '"') {
      inDoubleQuote = true;
      continue;
    }

    // Brackets
    if (char == '(' || char == '[' || char == '{') {
      stack.add(char);
    } else if (char == ')' || char == ']' || char == '}') {
      if (stack.isEmpty) return false;
      final String last = stack.removeLast();
      if (char == ')' && last != '(') return false;
      if (char == ']' && last != '[') return false;
      if (char == '}' && last != '{') return false;
    }
  }

  return stack.isEmpty;
}

class RegistryImportMap {
  final Map<String, Set<String>> symbolToImportPaths;
  final Map<String, Set<String>> reexportsByImportPath;

  RegistryImportMap({
    required this.symbolToImportPaths,
    required this.reexportsByImportPath,
  });
}

RegistryImportMap buildRegistryImportMap(String projectRoot) {
  final File indexFile = File(p.join(projectRoot, 'registry', 'index.json'));
  final Map<String, Object?> decoded =
      jsonDecode(indexFile.readAsStringSync()) as Map<String, Object?>;
  final List<Object?> components =
      decoded['components'] as List<Object?>? ?? <Object?>[];

  final RegExp symbolRegex = RegExp(
    r'\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?(Just[A-Za-z0-9_]+)\b',
  );
  final RegExp exportRegex = RegExp(r"^export\s+'([^']+)';", multiLine: true);

  final Map<String, Set<String>> symbolToImportPaths = <String, Set<String>>{};
  final Map<String, Set<String>> reexportsByImportPath =
      <String, Set<String>>{};
  final Map<String, List<String>> fileNameToImportPaths =
      <String, List<String>>{};
  final Map<String, String> importPathToRegistryPath = <String, String>{};

  for (final Object? rawComp in components) {
    final Map<String, Object?> comp = rawComp! as Map<String, Object?>;
    if (comp['internal'] == true) continue;
    final String slug = comp['name']! as String;
    final Map<String, Object?> files =
        comp['files'] as Map<String, Object?>? ?? <String, Object?>{};

    for (final String section in const <String>['common', 'default']) {
      final List<Object?> sectionFiles =
          files[section] as List<Object?>? ?? <Object?>[];
      for (final Object? rawFile in sectionFiles) {
        final Map<String, Object?> fileEntry = rawFile! as Map<String, Object?>;
        final String fileName = fileEntry['name']! as String;
        final String regRelPath = fileEntry['path']! as String;
        final String importPath = 'package:your_app/widgets/$slug/$fileName';
        fileNameToImportPaths
            .putIfAbsent(fileName, () => <String>[])
            .add(importPath);
        importPathToRegistryPath[importPath] = regRelPath;

        final File regFile = File(p.join(projectRoot, 'registry', regRelPath));
        if (!regFile.existsSync()) continue;
        final String content = regFile.readAsStringSync();
        for (final RegExpMatch match in symbolRegex.allMatches(content)) {
          final String? symbol = match.group(1);
          if (symbol != null) {
            symbolToImportPaths
                .putIfAbsent(symbol, () => <String>{})
                .add(importPath);
          }
        }
      }
    }
  }

  for (final MapEntry<String, String> entry
      in importPathToRegistryPath.entries) {
    final File regFile = File(p.join(projectRoot, 'registry', entry.value));
    if (!regFile.existsSync()) continue;
    final String content = regFile.readAsStringSync();
    final String installedDir = p.posix.dirname(entry.key);
    for (final RegExpMatch match in exportRegex.allMatches(content)) {
      final String target = match.group(1)!;
      if (target.startsWith('package:') || target.startsWith('dart:')) continue;
      final String targetName = p.posix.basename(target);
      final String sameDirImport = p.posix.join(installedDir, targetName);
      final List<String> candidates =
          fileNameToImportPaths[targetName] ?? <String>[];
      if (candidates.contains(sameDirImport)) {
        reexportsByImportPath
            .putIfAbsent(entry.key, () => <String>{})
            .add(sameDirImport);
      } else {
        for (final String candidate in candidates) {
          reexportsByImportPath
              .putIfAbsent(entry.key, () => <String>{})
              .add(candidate);
        }
      }
    }
  }

  return RegistryImportMap(
    symbolToImportPaths: symbolToImportPaths,
    reexportsByImportPath: reexportsByImportPath,
  );
}

Set<String> extractDartImports(String code) {
  final Set<String> imports = <String>{};
  final RegExp importLine = RegExp(r'''^\s*import\s+['"]([^'"]+)['"]''');
  final StringBuffer buffer = StringBuffer();
  int i = 0;
  bool atLineStart = true;

  while (i < code.length) {
    final String ch = code[i];
    final String next = i + 1 < code.length ? code[i + 1] : '';
    if (ch == '/' && next == '/') {
      while (i < code.length && code[i] != '\n') {
        i++;
      }
      continue;
    }
    if (ch == '/' && next == '*') {
      i = skipBlockComment(code, i, buffer);
      atLineStart = false;
      continue;
    }
    if (atLineStart) {
      final int lineEnd = code.indexOf('\n', i);
      final String line = lineEnd == -1
          ? code.substring(i)
          : code.substring(i, lineEnd);
      final RegExpMatch? m = importLine.firstMatch(line);
      if (m != null) {
        imports.add(m.group(1)!);
        i = lineEnd == -1 ? code.length : lineEnd + 1;
        atLineStart = true;
        continue;
      }
    }
    final bool prevIsWord =
        i > 0 && RegExp(r'[A-Za-z0-9_]').hasMatch(code[i - 1]);
    if (!prevIsWord && ch == 'r' && (next == "'" || next == '"')) {
      i = skipQuotedString(code, i + 1, next, true, buffer);
      atLineStart = false;
      continue;
    }
    if (ch == "'" || ch == '"') {
      i = skipQuotedString(code, i, ch, false, buffer);
      atLineStart = false;
      continue;
    }
    atLineStart = ch == '\n';
    i++;
  }
  return imports;
}

bool snippetUsesCoreApi(String code, Set<String> coreAndTokenSymbols) {
  if (RegExp(
    r'\bjust(?:Theme|Colors|Typo|Spacing|Radius|Shadows|Animations|Motion|PresetTokens|Preset|ThemeExtension)\b',
  ).hasMatch(code)) {
    return true;
  }
  final RegExp identRegex = RegExp(r'\b[A-Z][A-Za-z0-9_]+\b');
  for (final RegExpMatch match in identRegex.allMatches(code)) {
    if (coreAndTokenSymbols.contains(match.group(0)!)) {
      return true;
    }
  }
  return false;
}

Set<String> collectCoreAndTokenSymbols(String projectRoot) {
  final Set<String> symbols = <String>{};
  final RegExp symbolRegex = RegExp(
    r'\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?([A-Z][A-Za-z0-9_]+)\b',
  );
  final List<Directory> dirs = <Directory>[
    Directory(p.join(projectRoot, 'packages', 'core', 'lib', 'src', 'theme')),
    Directory(p.join(projectRoot, 'packages', 'core', 'lib', 'src', 'overlay')),
    Directory(p.join(projectRoot, 'packages', 'tokens', 'lib', 'src')),
  ];
  for (final Directory dir in dirs) {
    if (!dir.existsSync()) continue;
    for (final FileSystemEntity entity in dir.listSync(recursive: true)) {
      if (entity is File && entity.path.endsWith('.dart')) {
        final String content = entity.readAsStringSync();
        for (final RegExpMatch match in symbolRegex.allMatches(content)) {
          symbols.add(match.group(1)!);
        }
      }
    }
  }
  return symbols;
}

void main(List<String> args) {
  final String scriptPath = File(Platform.script.toFilePath()).absolute
      .resolveSymbolicLinksSync();
  final String projectRoot = p.dirname(p.dirname(scriptPath));

  final String docsContentDir = p.join(
    projectRoot,
    'apps',
    'docs',
    'content',
    'docs',
  );
  final String coreDir = p.join(projectRoot, 'packages', 'core', 'lib');
  final String tokensDir = p.join(projectRoot, 'packages', 'tokens', 'lib');

  final Set<String> knownSymbols = <String>{
    ...collectDeclaredSymbols(coreDir),
    ...collectDeclaredSymbols(tokensDir),
  };
  final RegistryImportMap registryImports = buildRegistryImportMap(projectRoot);
  final Set<String> coreAndTokenSymbols = collectCoreAndTokenSymbols(
    projectRoot,
  );

  final List<File> mdxFiles = findMdxFiles(Directory(docsContentDir));
  if (mdxFiles.isEmpty) {
    stderr.writeln('No MDX files found in $docsContentDir');
    exit(1);
  }

  final RegExp justSymbolRegex = RegExp(r'\bJust[A-Z][a-zA-Z0-9_]+\b');
  int totalSnippets = 0;
  int errorCount = 0;

  for (final File mdxFile in mdxFiles) {
    final String relPath = p.relative(mdxFile.path, from: projectRoot);
    final String normalizedRel = relPath.replaceAll('\\', '/');
    final bool isComponentDoc = normalizedRel.contains('/components/');
    final String componentSlug = p.basenameWithoutExtension(mdxFile.path);
    final List<DartSnippet> snippets = extractSnippets(mdxFile);

    for (final DartSnippet snippet in snippets) {
      totalSnippets++;

      // 1. Check for banned package imports
      if (snippet.code.contains('package:just_ui_core')) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden import of package:just_ui_core',
        );
        errorCount++;
      }
      if (snippet.code.contains('package:just_ui_tokens')) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden import of package:just_ui_tokens',
        );
        errorCount++;
      }

      // 2. Check balanced brackets/syntax
      if (!checkBalancedBrackets(snippet.code)) {
        stderr.writeln(
          'Warning in $relPath:${snippet.startLine}: unbalanced brackets or unclosed quotes',
        );
      }

      // 3. Verify Just* symbols against exact core/tokens declarations
      final String codeOnly = stripDartCommentsAndStrings(snippet.code);
      final Set<String> usedJustSymbols = <String>{};
      for (final RegExpMatch match in justSymbolRegex.allMatches(codeOnly)) {
        final String symbol = match.group(0)!;
        usedJustSymbols.add(symbol);
        if (!knownSymbols.contains(symbol)) {
          stderr.writeln(
            'Error in $relPath:${snippet.startLine}: unknown symbol "$symbol" not found in packages/core or packages/tokens',
          );
          errorCount++;
        }
      }

      // 4. Import checks: required on component MDX, enforced when present on non-component MDX
      if (!isCommentOnlySnippet(snippet.code)) {
        final Set<String> imports = extractDartImports(snippet.code);
        if (isComponentDoc && imports.isEmpty) {
          stderr.writeln(
            'Error in $relPath:${snippet.startLine}: component snippet is missing Dart import statements',
          );
          errorCount++;
        } else if (imports.isNotEmpty) {
          final Set<String> effectiveImports = <String>{...imports};
          for (final String imp in imports) {
            final Set<String>? reexports =
                registryImports.reexportsByImportPath[imp];
            if (reexports != null) {
              effectiveImports.addAll(reexports);
            }
          }

          for (final String symbol in usedJustSymbols) {
            final Set<String>? candidateImports =
                registryImports.symbolToImportPaths[symbol];
            if (candidateImports == null || candidateImports.isEmpty) continue;
            final bool satisfied = candidateImports.any(
              effectiveImports.contains,
            );
            if (!satisfied) {
              final String preferred = candidateImports.firstWhere(
                (String path) =>
                    path.startsWith('package:your_app/widgets/$componentSlug/'),
                orElse: () => candidateImports.first,
              );
              stderr.writeln(
                'Error in $relPath:${snippet.startLine}: snippet uses $symbol without importing $preferred',
              );
              errorCount++;
            }
          }

          if (imports.contains('package:your_app/core/just_ui_core.dart') &&
              !snippetUsesCoreApi(codeOnly, coreAndTokenSymbols)) {
            stderr.writeln(
              'Error in $relPath:${snippet.startLine}: unused import of package:your_app/core/just_ui_core.dart',
            );
            errorCount++;
          }
        }
      }

      // 5. Check for banned removed Material types and parameters in snippets
      if (RegExp(r'\bDateTimeRange\b').hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden usage of DateTimeRange (use JustDateTimeRange)',
        );
        errorCount++;
      }
      if (RegExp(r'\bTimeOfDay\b').hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden usage of TimeOfDay (use JustTimeOfDay)',
        );
        errorCount++;
      }
      if (RegExp(r'\bDayPeriod\b').hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden usage of DayPeriod (use JustDayPeriod)',
        );
        errorCount++;
      }
      if (RegExp(r'initialThemeMode:\s*ThemeMode\.').hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: forbidden usage of initialThemeMode: ThemeMode (use JustThemeMode)',
        );
        errorCount++;
      }
      if (RegExp(r'JustDateRangePreset\([\s\S]*?\brange:')
          .hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: JustDateRangePreset uses "resolve:" callback, not "range:"',
        );
        errorCount++;
      }
      if (RegExp(r'\bJustThemePreset\.default\b').hasMatch(snippet.code)) {
        stderr.writeln(
          'Error in $relPath:${snippet.startLine}: JustThemePreset.default does not exist (use JustThemePreset.default_)',
        );
        errorCount++;
      }
    }
  }

  if (errorCount > 0) {
    stderr.writeln(
      'MDX Dart snippet validation failed with $errorCount errors across $totalSnippets snippets.',
    );
    exit(1);
  }

  print(
    'Successfully validated $totalSnippets Dart snippets across ${mdxFiles.length} MDX files.',
  );
  exit(0);
}
