import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  path.resolve(import.meta.dirname, '../src/app/globals.css'),
  'utf8'
);

describe('docs color foundation', () => {
  it('keeps CSS comments balanced so theme mappings remain active', () => {
    expect(css.match(/\/\*/g)?.length ?? 0).toBe(
      css.match(/\*\//g)?.length ?? 0
    );
  });

  it('maps the Fumadocs background to the active docs background', () => {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(withoutComments).toMatch(
      /@utility fumadocs-theme\s*\{[^}]*--color-fd-background:\s*var\(--just-background\)/
    );
  });
});
