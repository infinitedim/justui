import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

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
    'ai',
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
      /\b(seamless\w*|unlock\w*|revolutionar\w*|next-level|effortless\w*|supercharg\w*|beautifully crafted)\b/i;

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

function normalizeGuidesPages(pages: Array<string>): Array<string> {
  return pages.map((entry) =>
    /^---.+---$/.test(entry) ? '---SEPARATOR---' : entry
  );
}

describe('guides MDX and metadata guards', () => {
  const enFiles = collectNonComponentMdx('en');
  const idFiles = collectNonComponentMdx('id');
  const cnFiles = collectNonComponentMdx('cn');

  it('contains zero raw LaTeX expressions in en/, id/, and cn/ non-component MDX', () => {
    const latexMatches: Array<string> = [];
    const latexPattern = /\$\\[a-z]+\$/;

    for (const locale of ['en', 'id', 'cn'] as const) {
      const files =
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles;
      for (const relPath of files) {
        if (latexPattern.test(readMdx(locale, relPath))) {
          latexMatches.push(`${locale}/${relPath}`);
        }
      }
    }

    expect(latexMatches).toEqual([]);
  });

  it('keeps guides/meta.json in sync with defaultOpen: true and 4 separators across locales', () => {
    const guidesMetaSchema = z.object({
      defaultOpen: z.boolean(),
      pages: z.array(z.string()),
    });
    const metas = (['en', 'id', 'cn'] as const).map((locale) => ({
      locale,
      data: guidesMetaSchema.parse(
        JSON.parse(
          fs.readFileSync(
            path.join(DOCS_ROOT, locale, 'guides/meta.json'),
            'utf8'
          )
        )
      ),
    }));

    for (const { locale, data } of metas) {
      expect(data.defaultOpen, `${locale}/guides/meta.json defaultOpen`).toBe(
        true
      );
      expect(
        data.pages.filter((entry) => /^---.+---$/.test(entry)).length,
        `${locale}/guides/meta.json separator count`
      ).toBe(4);
    }

    const [enMeta, idMeta, cnMeta] = metas;
    const expected = enMeta ? normalizeGuidesPages(enMeta.data.pages) : [];
    expect(idMeta ? normalizeGuidesPages(idMeta.data.pages) : []).toEqual(
      expected
    );
    expect(cnMeta ? normalizeGuidesPages(cnMeta.data.pages) : []).toEqual(
      expected
    );
    expect(expected[0]).toBe('---SEPARATOR---');
    expect(expected[1]).toBe('copy-paste-workflow');
  });

  it('includes at least 2 relative internal links in every guide MDX across locales', () => {
    const linkPattern =
      /(?:\]\((\.\.?\/[^)#?\s]+)(?:#[^)\s]*)?\)|href="(\.\.?\/[^"#?\s]+)(?:#[^"\s]*)?")/g;
    const underlinked: Array<string> = [];

    for (const locale of ['en', 'id', 'cn'] as const) {
      const files = (
        locale === 'en' ? enFiles : locale === 'id' ? idFiles : cnFiles
      ).filter((relPath) => relPath.startsWith('guides/'));
      for (const relPath of files) {
        const content = readMdx(locale, relPath);
        const targets = new Set<string>();
        let match = linkPattern.exec(content);
        while (match !== null) {
          const target = match[1] ?? match[2];
          if (target !== undefined) targets.add(target);
          match = linkPattern.exec(content);
        }
        linkPattern.lastIndex = 0;
        if (targets.size < 2) {
          underlinked.push(`${locale}/${relPath} (${targets.size})`);
        }
      }
    }

    expect(underlinked).toEqual([]);
  });
});

it('documents both AI operations in every CLI setup guide', () => {
  for (const locale of ['en', 'id', 'cn'] as const) {
    const page = readMdx(locale, 'cli-setup.mdx');
    expect(page).toContain('`justui ai init`');
    expect(page).toContain('`justui ai refresh`');
    for (const artifact of [
      'llms.txt',
      'llms-full.txt',
      '.cursorrules',
      '.clinerules',
    ]) {
      expect(page).toContain(artifact);
    }
  }
});
