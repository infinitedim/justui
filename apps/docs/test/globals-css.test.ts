import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  path.resolve(import.meta.dirname, '../src/app/globals.css'),
  'utf8'
);

const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('docs color foundation', () => {
  it('keeps CSS comments balanced so theme mappings remain active', () => {
    expect(css.match(/\/\*/g)?.length ?? 0).toBe(
      css.match(/\*\//g)?.length ?? 0
    );
  });

  it('imports tokens.generated.css immediately after fumadocs-ui/style.css', () => {
    expect(withoutComments).toMatch(
      /@import\s+['"]fumadocs-ui\/style\.css['"];\s*@import\s+['"]\.\/tokens\.generated\.css['"];/
    );
  });

  it('contains zero hex color literals', () => {
    const hexMatches = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    expect(hexMatches).toEqual([]);
  });

  it('maps the Fumadocs background and roles to generated Ink and Paper tokens', () => {
    expect(withoutComments).toMatch(
      /@utility fumadocs-theme\s*\{[^}]*--color-fd-background:\s*var\(--just-canvas\)/
    );
    expect(withoutComments).toMatch(
      /@utility fumadocs-theme\s*\{[^}]*--color-fd-primary:\s*var\(--just-text-primary\)/
    );
    expect(withoutComments).toMatch(
      /@utility fumadocs-theme\s*\{[^}]*--color-fd-ring:\s*var\(--just-focus-ring\)/
    );
    expect(withoutComments).toMatch(
      /body\s*\{[^}]*--color-fd-primary:\s*var\(--just-text-primary\)/
    );
  });

  it('defines focus-ring widths, prose link underlines, and forced-colors rules', () => {
    expect(withoutComments).toMatch(/--just-focus-ring-width:\s*2px/);
    expect(withoutComments).toMatch(
      /\.theme-neobrutalism\s*\{[^}]*--just-focus-ring-width:\s*2\.5px/
    );
    expect(withoutComments).toMatch(
      /@media\s*\(prefers-contrast:\s*more\)[\s\S]*--just-focus-ring-width:\s*3px/
    );
    expect(withoutComments).toMatch(/@media\s*\(forced-colors:\s*active\)/);
    expect(withoutComments).toMatch(
      /\.prose[\s\S]*text-decoration-line:\s*underline/
    );
  });
});
