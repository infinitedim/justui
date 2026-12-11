import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DOCS_ROOT = path.resolve(import.meta.dirname, '../content/docs');

function collectNonComponentMdx(locale: 'en' | 'id' | 'cn'): Array<string> {
  const baseDir = path.join(DOCS_ROOT, locale);
  const results: Array<string> = [];

  function walk(dir: string): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'components') continue;
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
        results.push(path.relative(baseDir, fullPath));
      }
    }
  }

  walk(baseDir);
  return results.sort();
}

function readMdx(locale: 'en' | 'id' | 'cn', relPath: string): string {
  return fs.readFileSync(path.join(DOCS_ROOT, locale, relPath), 'utf8');
}

function extractDartCodeBlocks(content: string): Array<string> {
  const blocks: Array<string> = [];
  const regex = /```dart[^\n]*\n([\s\S]*?)```/g;
  let match = regex.exec(content);
  while (match !== null) {
    if (match[1] !== undefined) {
      blocks.push(match[1]);
    }
    match = regex.exec(content);
  }
  return blocks;
}

function findInvalidCliCommands(
  localeFiles: Record<'en' | 'id' | 'cn', Array<string>>
): Array<string> {
  const validSubcommands = new Set([
    'version',
    'init',
    'i',
    'preset',
    'add',
    'a',
    'update',
    'up',
    'create',
    'diff',
    'list',
    'ls',
    'search',
    'view',
    'info',
    'upgrade',
    'doctor',
    'sign-registry',
    '--version',
    '-V',
    '--help',
    '-h',
    'help',
  ]);
  const invalidCmds: Array<string> = [];
  const cmdPattern = /(?:^|\s)justui\s+([a-zA-Z0-9_-]+)/gm;

  for (const locale of ['en', 'id', 'cn'] as const) {
    const files = localeFiles[locale];
    for (const relPath of files) {
      const content = readMdx(locale, relPath);
      let match = cmdPattern.exec(content);
      while (match !== null) {
        const sub = match[1];
        if (sub !== undefined && !validSubcommands.has(sub)) {
          invalidCmds.push(`${locale}/${relPath}: justui ${sub}`);
        }
        match = cmdPattern.exec(content);
      }
      cmdPattern.lastIndex = 0;
    }
  }
  return invalidCmds;
}

describe('non-component MDX content guards', () => {
  const enFiles = collectNonComponentMdx('en');
  const idFiles = collectNonComponentMdx('id');
  const cnFiles = collectNonComponentMdx('cn');

  it('has matching non-component MDX files in en/, id/, and cn/', () => {
    expect(enFiles.length).toBeGreaterThan(0);
    expect(idFiles).toEqual(enFiles);
    expect(cnFiles).toEqual(enFiles);
  });

  it('has zero "Anda" and zero banned marketing filler in id/, en/, and cn/ non-component MDX', () => {
    const andaMatches: Array<string> = [];
    const fillerMatches: Array<string> = [];
    const fillerPattern =
      /\b(seamless|unlock|revolutionary|next-level|effortless)\b/i;

    for (const relPath of idFiles) {
      const content = readMdx('id', relPath);
      if (/\bAnda\b/i.test(content)) andaMatches.push(`id/${relPath}`);
      if (fillerPattern.test(content)) fillerMatches.push(`id/${relPath}`);
    }
    for (const relPath of enFiles) {
      const content = readMdx('en', relPath);
      if (fillerPattern.test(content)) fillerMatches.push(`en/${relPath}`);
    }
    for (const relPath of cnFiles) {
      const content = readMdx('cn', relPath);
      if (fillerPattern.test(content)) fillerMatches.push(`cn/${relPath}`);
    }

    expect(andaMatches).toEqual([]);
    expect(fillerMatches).toEqual([]);
  });

  it('contains zero stale seed_color references and does not claim doctor is unsupported', () => {
    const staleMatches: Array<string> = [];
    const unsupportedClaims: Array<string> = [];
    const badDoctorPattern =
      /doctor[^.\n]*(not yet supported|not supported|unsupported|belum didukung|tidak didukung)/i;

    for (const locale of ['en', 'id', 'cn'] as const) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        if (/seed_color/.test(content))
          staleMatches.push(`${locale}/${relPath}`);
        if (badDoctorPattern.test(content)) {
          unsupportedClaims.push(`${locale}/${relPath}`);
        }
      }
    }

    expect(staleMatches).toEqual([]);
    expect(unsupportedClaims).toEqual([]);
  });

  it('does not import package:just_ui_core or package:just_ui_tokens in Dart snippets', () => {
    const forbiddenImportViolations: Array<string> = [];
    const forbiddenImport = /package:just_ui_(core|tokens)\b/;

    for (const locale of ['en', 'id', 'cn'] as const) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        for (const block of extractDartCodeBlocks(content)) {
          if (forbiddenImport.test(block)) {
            forbiddenImportViolations.push(`${locale}/${relPath}`);
            break;
          }
        }
      }
    }

    expect(forbiddenImportViolations).toEqual([]);
  });

  it('documents CLI subcommands that exist in packages/cli/src/main.rs', () => {
    expect(
      findInvalidCliCommands({ en: enFiles, id: idFiles, cn: cnFiles })
    ).toEqual([]);
  });
});
