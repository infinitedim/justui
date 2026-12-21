import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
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

function extractDartSnippets(mdxContent: string): Array<string> {
  const snippets: Array<string> = [];
  const regex = /```dart\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null = regex.exec(mdxContent);
  while (match !== null) {
    if (match[1]) {
      snippets.push(match[1]);
    }
    match = regex.exec(mdxContent);
  }
  return snippets;
}

const FOUNDATION_OR_TOKEN_PREFIXES = [
  'JustUI',
  'JustTheme',
  'JustPreset',
  'JustTint',
  'JustColor',
  'JustMotion',
  'JustRadius',
  'JustShadow',
  'JustSpacing',
  'JustTypo',
  'JustFluidTypo',
  'JustBreakpoints',
  'JustCurves',
  'JustDuration',
  'JustGap',
  'JustOverlay',
  'JustRangeValues',
  'JustCalendarView',
  'JustFormInput',
  'JustTimeOfDay',
  'JustDayPeriod',
];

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

interface RegistryIndexJson {
  components?: Array<{
    name: string;
    internal?: boolean;
    files?: Record<string, Array<{ name: string; path: string }>>;
  }>;
}

interface RegistryImportLookup {
  symbolToImports: Map<string, Set<string>>;
  reexportsByImport: Map<string, Set<string>>;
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
  const index =
    typeof parsed === 'object' && parsed !== null
      ? (parsed as RegistryIndexJson)
      : {};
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

        const regFilePath = path.join(repoRoot, 'registry', fileEntry.path);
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
  const importRegex = /^\s*import\s+['"]([^'"]+)['"]/gm;
  let match: RegExpExecArray | null = importRegex.exec(snippet);
  while (match !== null) {
    if (match[1]) {
      imports.add(match[1]);
    }
    match = importRegex.exec(snippet);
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
  const knownComponentNames = new Set(GENERATED_COMPONENTS.map((c) => c.name));

  it('finds MDX files in content/docs', () => {
    expect(mdxFiles.length).toBeGreaterThan(0);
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

  it('ensures all Just* components used in snippets exist in registry or relate to them', () => {
    const justComponentRegex = /\bJust[A-Z][a-zA-Z0-9]+\b/g;

    for (const filePath of mdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const snippets = extractDartSnippets(content);
      const relative = path.relative(mdxDir, filePath);

      for (const snippet of snippets) {
        let match: RegExpExecArray | null = justComponentRegex.exec(snippet);
        while (match !== null) {
          const compName = match[0];
          const isFoundation = FOUNDATION_OR_TOKEN_PREFIXES.some((prefix) =>
            compName.startsWith(prefix)
          );

          if (!isFoundation) {
            const matchesRegistered =
              knownComponentNames.has(compName) ||
              compName.startsWith('JustScroll') ||
              compName.startsWith('JustTab') ||
              compName.startsWith('JustDate') ||
              Array.from(knownComponentNames).some((name) =>
                compName.startsWith(name)
              );

            expect(
              matchesRegistered,
              `Component ${compName} in ${relative} must relate to a registered component in GENERATED_COMPONENTS`
            ).toBe(true);
          }
          match = justComponentRegex.exec(snippet);
        }
      }
    }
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

describe('Component MDX Widget Imports', () => {
  const componentMdxFiles = mdxFiles.filter((filePath) =>
    filePath.split(path.sep).includes('components')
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

  it('requires every component MDX Dart snippet to import its widget files', () => {
    const justSymbolRegex = /\bJust[A-Z][a-zA-Z0-9]+\b/g;

    for (const filePath of componentMdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const snippets = extractDartSnippets(content);
      const relative = path.relative(mdxDir, filePath);

      for (const snippet of snippets) {
        const imports = extractDartImports(snippet);
        expect(
          imports.size,
          `Component snippet in ${relative} must include Dart imports`
        ).toBeGreaterThan(0);

        const effectiveImports = new Set<string>(imports);
        for (const imp of imports) {
          for (const reexport of lookup.reexportsByImport.get(imp) ?? []) {
            effectiveImports.add(reexport);
          }
        }

        let match: RegExpExecArray | null = justSymbolRegex.exec(snippet);
        while (match !== null) {
          const sym = match[0];
          const candidates = lookup.symbolToImports.get(sym);
          if (candidates && candidates.size > 0) {
            const satisfied = Array.from(candidates).some((c) =>
              effectiveImports.has(c)
            );
            expect(
              satisfied,
              `Snippet in ${relative} uses ${sym} without importing one of [${Array.from(candidates).join(', ')}]`
            ).toBe(true);
          }
          match = justSymbolRegex.exec(snippet);
        }
      }
    }
  });

  it('forbids unused just_ui_core.dart imports in component MDX snippets', () => {
    for (const filePath of componentMdxFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const snippets = extractDartSnippets(content);
      const relative = path.relative(mdxDir, filePath);

      for (const snippet of snippets) {
        const imports = extractDartImports(snippet);
        if (imports.has('package:your_app/core/just_ui_core.dart')) {
          expect(
            usesCoreOrTokenApi(snippet, coreAndTokenSymbols),
            `Snippet in ${relative} imports just_ui_core.dart without using any core/token API`
          ).toBe(true);
        }
      }
    }
  });
});

const componentLocales = ['en', 'id', 'cn'] as const;
const pilotSlugs = ['button', 'input', 'dialog'] as const;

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
    'puts the %s pilot playground directly after installation',
    (locale) => {
      for (const slug of pilotSlugs) {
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
