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
    const semanticTokens = [
      '--color-fd-info:\\s*var\\(--just-text-primary\\)',
      '--color-fd-error:\\s*var\\(--just-error\\)',
      '--color-fd-success:\\s*var\\(--just-success\\)',
      '--color-fd-warning:\\s*var\\(--just-warning\\)',
      '--color-fd-idea:\\s*var\\(--just-text-primary\\)',
      '--color-fd-overlay:\\s*var\\(--just-scrim\\)',
      '--color-fd-diff-remove:\\s*var\\(--just-hover-fill\\)',
      '--color-fd-diff-remove-symbol:\\s*var\\(--just-text-secondary\\)',
      '--color-fd-diff-add:\\s*var\\(--just-hover-fill\\)',
      '--color-fd-diff-add-symbol:\\s*var\\(--just-text-primary\\)',
    ];
    for (const tokenPattern of semanticTokens) {
      expect(withoutComments).toMatch(
        new RegExp(`body\\s*\\{[^}]*${tokenPattern}`)
      );
      expect(withoutComments).toMatch(
        new RegExp(`@utility fumadocs-theme\\s*\\{[^}]*${tokenPattern}`)
      );
    }
  });

  it('styles standalone Shiki blocks on sunken with 500 bold keywords', () => {
    expect(withoutComments).toMatch(
      /\.shiki:not\(\.not-fumadocs-codeblock \*\)\s*\{[^}]*background-color:\s*var\(--just-sunken\)/
    );
    expect(withoutComments).toMatch(
      /--shiki-light-font-weight:bold[\s\S]*--shiki-dark-font-weight:bold[\s\S]*font-weight:\s*500/
    );
  });
});

describe('globals.css Ink and Paper shadows', () => {
  it('contains zero raw rgb() literals and derives Ink and Paper shadows from tokens', () => {
    const rgbMatches = withoutComments.match(/\brgba?\s*\(/gi) ?? [];
    expect(rgbMatches).toEqual([]);
    const lightBlock = withoutComments.match(
      /\.ink-paper,\s*body:has\(\.ink-paper\),\s*html:has\(\[data-landing-scrollbars\]\),\s*\.dark \.ink-paper \.ink-paper-invert\s*\{([^}]*color-scheme:\s*light;[^}]*)\}/
    )?.[1];
    const darkBlock = withoutComments.match(
      /\.dark \.ink-paper,\s*\.dark body:has\(\.ink-paper\),\s*html\.dark:has\(\[data-landing-scrollbars\]\),\s*\.ink-paper \.ink-paper-invert\s*\{([^}]*color-scheme:\s*dark;[^}]*)\}/
    )?.[1];
    expect(lightBlock).toBeTruthy();
    expect(darkBlock).toBeTruthy();
    expect(lightBlock).toMatch(
      /--ip-ink-shadow:\s*color-mix\(\s*in srgb,\s*var\(--just-text-primary\)\s+6%,\s*transparent\s*\)/
    );
    expect(lightBlock).toMatch(
      /--ip-shadow-thumb:\s*0 1px 2px\s+color-mix\(\s*in srgb,\s*var\(--just-text-primary\)\s+25%,\s*transparent\s*\)/
    );
    expect(darkBlock).toMatch(
      /--ip-ink-shadow:\s*color-mix\(\s*in srgb,\s*var\(--just-opposite-ink\)\s+40%,\s*transparent\s*\)/
    );
    expect(darkBlock).toMatch(
      /--ip-shadow-thumb:\s*0 1px 2px\s+color-mix\(\s*in srgb,\s*var\(--just-sunken\)\s+45%,\s*transparent\s*\)/
    );
  });
});

describe('globals.css focus ring, prose links, and forced-colors', () => {
  it('defines focus-ring widths and prose link underlines', () => {
    expect(withoutComments).toMatch(/--just-focus-ring-width:\s*2px/);
    expect(withoutComments).toMatch(
      /\.theme-neobrutalism\s*\{[^}]*--just-focus-ring-width:\s*2\.5px/
    );
    expect(withoutComments).toMatch(
      /@media\s*\(prefers-contrast:\s*more\)[\s\S]*--just-focus-ring-width:\s*3px/
    );
    expect(withoutComments).toMatch(
      /\.prose[\s\S]*text-decoration-line:\s*underline/
    );
  });

  it('preserves forced-colors selection contrast and button borders', () => {
    expect(withoutComments).toMatch(/@media\s*\(forced-colors:\s*active\)/);
    expect(withoutComments).toMatch(/aria-pressed='true'/);
    expect(withoutComments).toMatch(
      /@media\s*\(forced-colors:\s*active\)[\s\S]*forced-color-adjust:\s*none/
    );
    expect(withoutComments).toMatch(
      /\[aria-pressed='true'\]\s*\*[\s\S]*color:\s*HighlightText/
    );
    expect(withoutComments).toMatch(
      /\[aria-pressed='true'\]\s*\*[\s\S]*background-color:\s*transparent/
    );
    expect(withoutComments).toMatch(
      /bg-primary-bg'\]:not\(\[class\*='border-'\]\)[\s\S]*bg-\(--ip-part-primary-bg\)'\]:not\(\[class\*='border-'\]\)[\s\S]*border-width:\s*1px/
    );
  });
});
