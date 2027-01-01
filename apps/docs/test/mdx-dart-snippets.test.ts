import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { GENERATED_COMPONENTS } from '@/lib/components.generated';

function findMdxFiles(dir: string): Array<string> {
  const results: Array<string> = [];
  const entries = readdirSync(dir);
  for (const entry of entries) {
    const fullPath = path.join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...findMdxFiles(fullPath));
    } else if (entry.endsWith('.mdx')) {
      results.push(fullPath);
    }
  }
  return results;
}

const BLOCKQUOTE_PREFIX = /^\s*(?:>\s?)+/;

function extractDartSnippets(mdxContent: string): Array<string> {
  const snippets: Array<string> = [];
  const lines = mdxContent.split(/\r?\n/);
  let inSnippet = false;
  let buffer: Array<string> = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(BLOCKQUOTE_PREFIX, '');
    const trimmed = line.trim();
    if (!inSnippet) {
      if (trimmed === '```dart' || trimmed.startsWith('```dart ')) {
        inSnippet = true;
        buffer = [];
      }
    } else if (trimmed === '```') {
      inSnippet = false;
      snippets.push(buffer.join('\n'));
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  return snippets;
}

function isCommentOnlySnippet(code: string): boolean {
  for (const line of code.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.length > 0 && !trimmed.startsWith('//')) {
      return false;
    }
  }
  return true;
}

function skipDartBlockComment(
  code: string,
  startIndex: number,
  out: Array<string>
): number {
  let i = startIndex + 2;
  let depth = 1;
  while (i < code.length && depth > 0) {
    if (code[i] === '/' && code[i + 1] === '*') {
      depth++;
      i += 2;
    } else if (code[i] === '*' && code[i + 1] === '/') {
      depth--;
      i += 2;
    } else {
      if (code[i] === '\n') out.push('\n');
      i++;
    }
  }
  return i;
}

function skipDartQuotedString(
  code: string,
  startIndex: number,
  quote: string,
  isRaw: boolean,
  out: Array<string>
): number {
  let i = startIndex;
  const triple = quote.repeat(3);
  const delimiter = code.slice(i, i + 3) === triple ? triple : quote;
  i += delimiter.length;
  out.push(' ');
  while (i < code.length) {
    const ch = code[i] ?? '';
    if (!isRaw && ch === '\\') {
      i += 2;
      continue;
    }
    if (!isRaw && ch === '$' && code[i + 1] === '{') {
      i = skipDartInterpolation(code, i + 2, out);
      continue;
    }
    if (code.startsWith(delimiter, i)) {
      return i + delimiter.length;
    }
    if (ch === '\n') out.push('\n');
    i++;
  }
  return i;
}

function skipDartInterpolation(
  code: string,
  startIndex: number,
  out: Array<string>
): number {
  let i = startIndex;
  out.push(' ');
  let depth = 1;
  while (i < code.length && depth > 0) {
    const inner = code[i] ?? '';
    const next = code[i + 1] ?? '';
    const prev = i > 0 ? (code[i - 1] ?? '') : '';
    const prevIsWord = /[A-Za-z0-9_]/.test(prev);
    if (inner === '{') {
      depth++;
      out.push('{');
      i++;
    } else if (inner === '}') {
      depth--;
      out.push(depth === 0 ? ' ' : '}');
      i++;
    } else if (!prevIsWord && inner === 'r' && (next === "'" || next === '"')) {
      i = skipDartQuotedString(code, i + 1, next, true, out);
    } else if (inner === "'" || inner === '"') {
      i = skipDartQuotedString(code, i, inner, false, out);
    } else if (inner === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') i++;
    } else if (inner === '/' && next === '*') {
      i = skipDartBlockComment(code, i, out);
    } else {
      out.push(inner);
      i++;
    }
  }
  return i;
}

function stripDartCommentsAndStrings(code: string): string {
  const out: Array<string> = [];
  let i = 0;
  while (i < code.length) {
    const ch = code[i] ?? '';
    const next = code[i + 1] ?? '';
    if (ch === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i = skipDartBlockComment(code, i, out);
      out.push(' ');
      continue;
    }
    const prev = i > 0 ? (code[i - 1] ?? '') : '';
    const prevIsWord = /[A-Za-z0-9_]/.test(prev);
    if (!prevIsWord && ch === 'r' && (next === "'" || next === '"')) {
      i = skipDartQuotedString(code, i + 1, next, true, out);
      continue;
    }
    if (ch === "'" || ch === '"') {
      i = skipDartQuotedString(code, i, ch, false, out);
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join('');
}

const BANNED_PATTERNS = [
  {
    name: 'DateTimeRange',
    regex: /\bDateTimeRange\b/,
  },
  {
    name: 'TimeOfDay',
    regex: /\bTimeOfDay\b/,
  },
  {
    name: 'DayPeriod',
    regex: /\bDayPeriod\b/,
  },
  {
    name: 'initialThemeMode: ThemeMode',
    regex: /initialThemeMode:\s*ThemeMode\./,
  },
  {
    name: 'JustDateRangePreset with range param',
    regex: /JustDateRangePreset\([^)]*\brange:/,
  },
  {
    name: 'seed_color config key',
    regex: /\bseed_color\s*:/,
  },
  {
    name: 'local home directory path',
    regex: /\/home\/[a-zA-Z0-9_-]+\//,
  },
  {
    name: 'exported local HOME env',
    regex: /\bexport\s+HOME=/,
  },
  {
    name: 'JustThemePreset.default without trailing underscore',
    regex: /\bJustThemePreset\.default\b/,
  },
];

const mdxDir = path.resolve(import.meta.dirname, '../content/docs');
const repoRoot = path.resolve(import.meta.dirname, '../../..');
const mdxFiles = findMdxFiles(mdxDir);

const registryIndexSchema = z.object({
  components: z
    .array(
      z.object({
        name: z.string().regex(/^_?[a-z][a-z0-9_-]*$/),
        internal: z.boolean().optional(),
        files: z
          .record(
            z.string(),
            z.array(
              z.object({
                name: z.string().regex(/^[a-z0-9_]+\.dart$/),
                path: z
                  .string()
                  .refine(
                    (p) =>
                      !p.startsWith('/') &&
                      !p.includes('\\') &&
                      !p.split('/').includes('..') &&
                      p.endsWith('.dart'),
                    'registry file path must be relative POSIX .dart without ..'
                  ),
              })
            )
          )
          .optional(),
      })
    )
    .optional(),
});

interface RegistryImportLookup {
  symbolToImports: Map<string, Set<string>>;
  reexportsByImport: Map<string, Set<string>>;
}

function collectDeclaredJustSymbols(dir: string): Set<string> {
  const symbols = new Set<string>();
  const symbolRegex =
    /\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?(Just[A-Za-z0-9_]+)\b/g;

  const walk = (currentDir: string): void => {
    for (const entry of readdirSync(currentDir)) {
      const fullPath = path.join(currentDir, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (entry.endsWith('.dart')) {
        const content = readFileSync(fullPath, 'utf-8');
        symbolRegex.lastIndex = 0;
        let match: RegExpExecArray | null = symbolRegex.exec(content);
        while (match !== null) {
          if (match[1]) {
            symbols.add(match[1]);
          }
          match = symbolRegex.exec(content);
        }
      }
    }
  };

  walk(dir);
  return symbols;
}

function findUnknownJustSymbols(
  snippet: string,
  knownSymbols: Set<string>
): Array<string> {
  const stripped = stripDartCommentsAndStrings(snippet);
  const justSymbolRegex = /\bJust[A-Z][a-zA-Z0-9_]+\b/g;
  const unknown: Array<string> = [];
  let match: RegExpExecArray | null = justSymbolRegex.exec(stripped);
  while (match !== null) {
    const sym = match[0];
    if (!knownSymbols.has(sym)) {
      unknown.push(sym);
    }
    match = justSymbolRegex.exec(stripped);
  }
  return unknown;
}

function checkSnippetImports(
  snippet: string,
  lookup: RegistryImportLookup,
  coreAndTokenSymbols: Set<string>,
  requireImports: boolean
): Array<string> {
  const errors: Array<string> = [];
  if (isCommentOnlySnippet(snippet)) return errors;
  const imports = extractDartImports(snippet);
  if (imports.size === 0) {
    if (requireImports) {
      errors.push('missing Dart imports');
    }
    return errors;
  }

  const effectiveImports = new Set<string>(imports);
  for (const imp of imports) {
    for (const reexport of lookup.reexportsByImport.get(imp) ?? []) {
      effectiveImports.add(reexport);
    }
  }

  const stripped = stripDartCommentsAndStrings(snippet);
  const justSymbolRegex = /\bJust[A-Z][a-zA-Z0-9_]+\b/g;
  let match: RegExpExecArray | null = justSymbolRegex.exec(stripped);
  while (match !== null) {
    const sym = match[0];
    const candidates = lookup.symbolToImports.get(sym);
    if (candidates && candidates.size > 0) {
      const satisfied = Array.from(candidates).some((c) =>
        effectiveImports.has(c)
      );
      if (!satisfied) {
        errors.push(
          `uses ${sym} without importing one of [${Array.from(candidates).join(', ')}]`
        );
      }
    }
    match = justSymbolRegex.exec(stripped);
  }

  if (
    imports.has('package:your_app/core/just_ui_core.dart') &&
    !usesCoreOrTokenApi(stripped, coreAndTokenSymbols)
  ) {
    errors.push(
      'imports package:your_app/core/just_ui_core.dart without using any core/token API'
    );
  }
  return errors;
}

function collectDeclaredUppercaseSymbols(dir: string): Set<string> {
  const symbols = new Set<string>();
  const symbolRegex =
    /\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?([A-Z][A-Za-z0-9_]+)\b/g;

  const walk = (currentDir: string): void => {
    for (const entry of readdirSync(currentDir)) {
      const fullPath = path.join(currentDir, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (entry.endsWith('.dart')) {
        const content = readFileSync(fullPath, 'utf-8');
        let match: RegExpExecArray | null = symbolRegex.exec(content);
        while (match !== null) {
          if (match[1]) {
            symbols.add(match[1]);
          }
          match = symbolRegex.exec(content);
        }
      }
    }
  };

  walk(dir);
  return symbols;
}

function buildRegistryImportLookup(): RegistryImportLookup {
  const raw = readFileSync(
    path.join(repoRoot, 'registry', 'index.json'),
    'utf-8'
  );
  const parsed: unknown = JSON.parse(raw);
  const index = registryIndexSchema.parse(parsed);
  const symbolRegex =
    /\b(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*(?:class|enum|mixin|extension(?:\s+type)?|typedef)\s+(?:const\s+)?(Just[A-Za-z0-9_]+)\b/g;
  const exportRegex = /^export\s+'([^']+)';/gm;

  const symbolToImports = new Map<string, Set<string>>();
  const reexportsByImport = new Map<string, Set<string>>();
  const fileNameToImports = new Map<string, Array<string>>();
  const importToRegRelPath = new Map<string, string>();

  for (const comp of index.components ?? []) {
    if (comp.internal === true) continue;
    for (const section of ['common', 'default']) {
      for (const fileEntry of comp.files?.[section] ?? []) {
        const importPath = `package:your_app/widgets/${comp.name}/${fileEntry.name}`;
        const list = fileNameToImports.get(fileEntry.name) ?? [];
        list.push(importPath);
        fileNameToImports.set(fileEntry.name, list);
        importToRegRelPath.set(importPath, fileEntry.path);

        const registryDir = path.resolve(repoRoot, 'registry');
        const regFilePath = path.resolve(registryDir, fileEntry.path);
        if (!regFilePath.startsWith(`${registryDir}${path.sep}`)) {
          throw new Error(`Registry path escapes root: ${fileEntry.path}`);
        }
        const content = readFileSync(regFilePath, 'utf-8');
        let match: RegExpExecArray | null = symbolRegex.exec(content);
        while (match !== null) {
          const sym = match[1];
          if (sym) {
            const set = symbolToImports.get(sym) ?? new Set<string>();
            set.add(importPath);
            symbolToImports.set(sym, set);
          }
          match = symbolRegex.exec(content);
        }
      }
    }
  }

  for (const [importPath, regRelPath] of importToRegRelPath.entries()) {
    const content = readFileSync(
      path.join(repoRoot, 'registry', regRelPath),
      'utf-8'
    );
    const installedDir = path.posix.dirname(importPath);
    let match: RegExpExecArray | null = exportRegex.exec(content);
    while (match !== null) {
      const target = match[1];
      if (
        target &&
        !target.startsWith('package:') &&
        !target.startsWith('dart:')
      ) {
        const targetName = path.posix.basename(target);
        const sameDirImport = path.posix.join(installedDir, targetName);
        const candidates = fileNameToImports.get(targetName) ?? [];
        const reexports =
          reexportsByImport.get(importPath) ?? new Set<string>();
        if (candidates.includes(sameDirImport)) {
          reexports.add(sameDirImport);
        } else {
          for (const candidate of candidates) {
            reexports.add(candidate);
          }
        }
        reexportsByImport.set(importPath, reexports);
      }
      match = exportRegex.exec(content);
    }
  }

  return { symbolToImports, reexportsByImport };
}

function extractDartImports(snippet: string): Set<string> {
  const imports = new Set<string>();
  const importLine = /^\s*import\s+['"]([^'"]+)['"]/;
  const sink: Array<string> = [];
  let i = 0;
  let atLineStart = true;

  while (i < snippet.length) {
    const ch = snippet[i] ?? '';
    const next = snippet[i + 1] ?? '';
    if (ch === '/' && next === '/') {
      while (i < snippet.length && snippet[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i = skipDartBlockComment(snippet, i, sink);
      atLineStart = false;
      continue;
    }
    if (atLineStart) {
      const lineEnd = snippet.indexOf('\n', i);
      const line =
        lineEnd === -1 ? snippet.slice(i) : snippet.slice(i, lineEnd);
      const m = importLine.exec(line);
      if (m?.[1] !== undefined) {
        imports.add(m[1]);
        i = lineEnd === -1 ? snippet.length : lineEnd + 1;
        atLineStart = true;
        continue;
      }
    }
    const prev = i > 0 ? (snippet[i - 1] ?? '') : '';
    const prevIsWord = /[A-Za-z0-9_]/.test(prev);
    if (!prevIsWord && ch === 'r' && (next === "'" || next === '"')) {
      i = skipDartQuotedString(snippet, i + 1, next, true, sink);
      atLineStart = false;
      continue;
    }
    if (ch === "'" || ch === '"') {
      i = skipDartQuotedString(snippet, i, ch, false, sink);
      atLineStart = false;
      continue;
    }
    atLineStart = ch === '\n';
    i++;
  }
  return imports;
}

function usesCoreOrTokenApi(
  snippet: string,
  coreSymbols: Set<string>
): boolean {
  if (
    /\bjust(?:Theme|Colors|Typo|Spacing|Radius|Shadows|Animations|Motion|PresetTokens|Preset|ThemeExtension)\b/.test(
      snippet
    )
  ) {
    return true;
  }
  const identRegex = /\b[A-Z][A-Za-z0-9_]+\b/g;
  let match: RegExpExecArray | null = identRegex.exec(snippet);
  while (match !== null) {
    if (match[0] && coreSymbols.has(match[0])) {
      return true;
    }
    match = identRegex.exec(snippet);
  }
  return false;
}

describe('MDX and Generated Dart Snippets Validation', () => {
  const declaredJustSymbols = new Set<string>([
    ...collectDeclaredJustSymbols(
      path.join(repoRoot, 'packages', 'core', 'lib')
    ),
    ...collectDeclaredJustSymbols(
      path.join(repoRoot, 'packages', 'tokens', 'lib')
    ),
  ]);

  it('finds MDX files in content/docs', () => {
    expect(mdxFiles.length).toBeGreaterThan(0);
    expect(declaredJustSymbols.size).toBeGreaterThan(100);
  });

  it('ensures no Dart snippets import banned packages', () => {
    for (const filePath of mdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const snippets = extractDartSnippets(content);
      const relative = path.relative(mdxDir, filePath);

      for (const snippet of snippets) {
        expect(
          snippet,
          `File ${relative} contains forbidden package:just_ui_core import`
        ).not.toContain('package:just_ui_core');

        expect(
          snippet,
          `File ${relative} contains forbidden package:just_ui_tokens import`
        ).not.toContain('package:just_ui_tokens');
      }
    }
  });

  it('ensures all Just* symbols used in Dart code exist in packages/core or packages/tokens', () => {
    const violations: Array<string> = [];

    for (const filePath of mdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const snippets = extractDartSnippets(content);
      const relative = path.relative(mdxDir, filePath);

      for (const snippet of snippets) {
        for (const sym of findUnknownJustSymbols(
          snippet,
          declaredJustSymbols
        )) {
          violations.push(`${relative}: ${sym}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('rejects invented Just* symbols while ignoring comments and plain string literals', () => {
    expect(
      findUnknownJustSymbols(
        "final x = JustThemeNonExistent(); final y = JustButtonFakeWidget(); final z = '${JustFakeInterpolated()}';",
        declaredJustSymbols
      )
    ).toEqual([
      'JustThemeNonExistent',
      'JustButtonFakeWidget',
      'JustFakeInterpolated',
    ]);

    expect(
      findUnknownJustSymbols(
        "// JustUI comment\nfinal label = Text('JustUI');\nfinal raw = r'JustFakeRaw';",
        declaredJustSymbols
      )
    ).toEqual([]);

    expect(
      findUnknownJustSymbols(
        "/* outer /* inner */ JustFakeInComment */ final a = '${r'JustFakeRawInInterp'} ${JustFakeRealInInterp()}';",
        declaredJustSymbols
      )
    ).toEqual(['JustFakeRealInInterp']);
  });
});

describe('MDX Dart Snippet Lexer and Registry Schema', () => {
  it('ignores imports inside triple-quoted strings and rejects unsafe registry paths', () => {
    const fakeImport =
      "const doc = '''\nimport 'package:your_app/widgets/button/just_button.dart';\n''';\nimport 'package:flutter/widgets.dart';\n";
    expect(Array.from(extractDartImports(fakeImport))).toEqual([
      'package:flutter/widgets.dart',
    ]);
    expect(
      registryIndexSchema.safeParse({
        components: [
          {
            name: 'button',
            files: {
              common: [{ name: 'just_button.dart', path: '../escape.dart' }],
            },
          },
        ],
      }).success
    ).toBe(false);
    expect(
      registryIndexSchema.safeParse({
        components: [{ name: '../bad', files: {} }],
      }).success
    ).toBe(false);
  });
});

describe('MDX Material and Preset Cleanliness', () => {
  it('ensures no Dart snippets or props tables use removed Material types or broken parameters', () => {
    for (const filePath of mdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const relative = path.relative(mdxDir, filePath);

      for (const banned of BANNED_PATTERNS) {
        expect(
          banned.regex.test(content),
          `File ${relative} contains forbidden pattern "${banned.name}"`
        ).toBe(false);
      }
    }
  });

  it('ensures Indonesian MDX docs use casual "kamu" rather than "Anda"', () => {
    const idMdxFiles = mdxFiles.filter((filePath) =>
      filePath.split(path.sep).includes('id')
    );

    for (const filePath of idMdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const relative = path.relative(mdxDir, filePath);
      expect(
        /\bAnda\b/i.test(content),
        `Indonesian MDX ${relative} must use casual "kamu" instead of "Anda"`
      ).toBe(false);
    }
  });
});

function collectImportViolationsForFiles(
  files: Array<string>,
  lookup: RegistryImportLookup,
  coreAndTokenSymbols: Set<string>,
  requireImports: boolean
): Array<string> {
  const violations: Array<string> = [];
  for (const filePath of files) {
    const snippets = extractDartSnippets(readFileSync(filePath, 'utf-8'));
    const relative = path.relative(mdxDir, filePath);
    for (const snippet of snippets) {
      for (const err of checkSnippetImports(
        snippet,
        lookup,
        coreAndTokenSymbols,
        requireImports
      )) {
        violations.push(`${relative}: ${err}`);
      }
    }
  }
  return violations;
}

describe('MDX Dart Snippet Imports', () => {
  const componentMdxFiles = mdxFiles.filter((filePath) =>
    filePath.split(path.sep).includes('components')
  );
  const nonComponentMdxFiles = mdxFiles.filter(
    (filePath) => !filePath.split(path.sep).includes('components')
  );
  const lookup = buildRegistryImportLookup();
  const coreAndTokenSymbols = new Set<string>([
    ...collectDeclaredUppercaseSymbols(
      path.join(repoRoot, 'packages', 'core', 'lib', 'src', 'theme')
    ),
    ...collectDeclaredUppercaseSymbols(
      path.join(repoRoot, 'packages', 'core', 'lib', 'src', 'overlay')
    ),
    ...collectDeclaredUppercaseSymbols(
      path.join(repoRoot, 'packages', 'tokens', 'lib', 'src')
    ),
  ]);

  it('requires every component MDX Dart snippet to import its widget files without unused core imports', () => {
    expect(
      collectImportViolationsForFiles(
        componentMdxFiles,
        lookup,
        coreAndTokenSymbols,
        true
      )
    ).toEqual([]);
  });

  it('enforces symbol-to-import and unused core import checks on non-component MDX snippets with imports', () => {
    expect(
      collectImportViolationsForFiles(
        nonComponentMdxFiles,
        lookup,
        coreAndTokenSymbols,
        false
      )
    ).toEqual([]);
  });

  it('catches missing widget imports, unused core imports, and blockquote-prefixed Dart snippets', () => {
    const missingWidget =
      "import 'package:flutter/widgets.dart';\nfinal w = JustButton(label: 'Go', onPressed: () {});";
    expect(
      checkSnippetImports(missingWidget, lookup, coreAndTokenSymbols, false)
    ).toEqual([
      expect.stringContaining('uses JustButton without importing one of'),
    ]);

    const unusedCore =
      "import 'package:your_app/core/just_ui_core.dart';\nfinal x = 1;";
    expect(
      checkSnippetImports(unusedCore, lookup, coreAndTokenSymbols, false)
    ).toEqual([
      'imports package:your_app/core/just_ui_core.dart without using any core/token API',
    ]);

    const blockquoted =
      "> ```dart\n> import 'package:your_app/core/just_ui_core.dart';\n> final w = JustButton(label: 'Go', onPressed: () {});\n> ```";
    const extracted = extractDartSnippets(blockquoted);
    expect(extracted).toHaveLength(1);
    expect(
      checkSnippetImports(
        extracted[0] ?? '',
        lookup,
        coreAndTokenSymbols,
        false
      )
    ).toEqual([
      expect.stringContaining('uses JustButton without importing one of'),
      'imports package:your_app/core/just_ui_core.dart without using any core/token API',
    ]);
  });
});

const componentLocales = ['en', 'id', 'cn'] as const;

describe('Component documentation layout', () => {
  it.each(componentLocales)(
    'starts every %s component page with its installation command',
    (locale) => {
      for (const { slug } of GENERATED_COMPONENTS) {
        const file = path.join(mdxDir, locale, 'components', `${slug}.mdx`);
        const body = readFileSync(file, 'utf-8').replace(
          /^---\n[\s\S]*?\n---\n\n/,
          ''
        );
        const prose = body.replace(/```[\s\S]*?```/g, '');
        expect(prose, file).not.toMatch(/^# /m);
        const installation = body.match(
          /^## [^\n]+\n\n[^\n]+\n\n```bash\n([^\n]+)\n```/
        );
        expect(installation?.[1], file).toBe(`justui add ${slug}`);
      }
    }
  );

  it.each(componentLocales)(
    'puts every %s component playground directly after installation',
    (locale) => {
      for (const { slug } of GENERATED_COMPONENTS) {
        const file = path.join(mdxDir, locale, 'components', `${slug}.mdx`);
        const body = readFileSync(file, 'utf-8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const playground = afterInstall?.match(
          /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/
        );
        expect(playground?.slice(1), file).toEqual([slug, locale]);
      }
    }
  );
});
