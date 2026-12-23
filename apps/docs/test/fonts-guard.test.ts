import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const fontCalls: Array<{ fn: string; options: unknown }> = [];

vi.mock('next/font/google', () => ({
  Plus_Jakarta_Sans: (options: unknown) => {
    fontCalls.push({ fn: 'Plus_Jakarta_Sans', options });
    return { variable: 'plus-jakarta-sans-var' };
  },
  IBM_Plex_Mono: (options: unknown) => {
    fontCalls.push({ fn: 'IBM_Plex_Mono', options });
    return { variable: 'ibm-plex-mono-var' };
  },
}));

function listSourceFiles(dir: string): Array<string> {
  const results: Array<string> = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx|css|mdx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const srcDir = path.resolve(import.meta.dirname, '..', 'src');

describe('fonts guard (DP-6)', () => {
  it('removes IBM_Plex_Sans and IBM Plex Sans everywhere under apps/docs/src', () => {
    const offenders: Array<string> = [];
    for (const file of listSourceFiles(srcDir)) {
      const content = fs.readFileSync(file, 'utf8');
      if (/IBM_Plex_Sans|IBM Plex Sans/.test(content)) {
        offenders.push(path.relative(srcDir, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('loads only Plus_Jakarta_Sans and IBM_Plex_Mono through next/font', () => {
    const importedFamilies: Array<string> = [];
    const nextFontImport =
      /import\s*\{([^}]+)\}\s*from\s*['"]next\/font\/[^'"]+['"]/g;
    for (const file of listSourceFiles(srcDir)) {
      const content = fs.readFileSync(file, 'utf8');
      for (const match of content.matchAll(nextFontImport)) {
        const names = (match[1] ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
        importedFamilies.push(...names);
      }
    }
    expect(new Set(importedFamilies)).toEqual(
      new Set(['Plus_Jakarta_Sans', 'IBM_Plex_Mono'])
    );
  });

  it('configures Plus Jakarta Sans as --font-sans and IBM Plex Mono as --font-mono', async () => {
    fontCalls.length = 0;
    const fonts = await import('@/lib/constants/fonts');
    expect(fonts.fontVariables).toBe('plus-jakarta-sans-var ibm-plex-mono-var');
    expect(fonts.jakartaSans.variable).toBe('plus-jakarta-sans-var');
    expect(fonts.plexMono.variable).toBe('ibm-plex-mono-var');
    expect(fontCalls).toEqual([
      {
        fn: 'Plus_Jakarta_Sans',
        options: {
          subsets: ['latin'],
          weight: ['400', '500', '600', '700'],
          variable: '--font-sans',
        },
      },
      {
        fn: 'IBM_Plex_Mono',
        options: {
          subsets: ['latin'],
          weight: ['400', '500'],
          variable: '--font-mono',
          fallback: ['ui-monospace', 'monospace'],
        },
      },
    ]);
  });
});
