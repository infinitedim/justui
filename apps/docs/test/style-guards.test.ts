import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Guards against the patterns the UI audit removed, so they do not creep
 * back in one component at a time. Styling must come from --just-* tokens;
 * preset differences come from the token set, never from branching.
 */

const srcDir = path.resolve(__dirname, '..', 'src');

function listFiles(dir: string): Array<string> {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const files = listFiles(srcDir).map((full) => ({
  rel: path.relative(srcDir, full).split(path.sep).join('/'),
  text: fs.readFileSync(full, 'utf8'),
}));

const COLOR_ALLOWANCES: Array<{
  rule: string;
  pattern: RegExp;
  counts: Record<string, number>;
}> = [
  {
    rule: 'accent utility',
    pattern:
      /\b[a-z:-]*(?:bg|text|border|fill|caret|accent|outline|ring|decoration)-accent[a-z/0-9-]*/g,
    counts: {},
  },
  {
    // Docs includes the MDX component map and PartsIndex's shared runner
    // parts. The non-docs allowance belongs to the 404 validation input.
    rule: 'status utility',
    pattern:
      /\b(?:bg|text|border)-(?:\(--ip-part-danger-[a-z-]+\)|(?:ip-)?(?:success|warning|error|info|destructive)(?:-[a-z-]+)?\b)/g,
    counts: {
      'components/atoms/status-message/status-message.tsx': 3,
      // Form validation state demo pairs error/success tokens with icons and text.
      'components/docs/guides/form-validation-fields.tsx': 5,
      'components/docs/just-button-preview.tsx': 2,
      // Invalid editable playground drafts use the documented error border.
      'components/docs/playground/controls.tsx': 1,
      // Select error state preview uses the documented error border.
      'components/docs/playground/inputs/select-playground.tsx': 1,
      // Toast error variant uses the documented error status pair.
      'components/docs/playground/overlays/toast-fallback.tsx': 2,
      'components/organisms/not-found-runner/part-lookup-field.tsx': 1,
      'components/runner-kit/kit-fields/kit-fields.tsx': 2,
      'components/runner-kit/kit-surfaces/kit-surfaces.tsx': 3,
      'lib/constants/kit-classes.ts': 5,
    },
  },
  {
    rule: 'bg-black utility',
    pattern: /\bbg-black\b/g,
    counts: {},
  },
  {
    rule: 'bg-white utility',
    pattern: /\bbg-white\b/g,
    counts: {},
  },
  {
    rule: 'text-white utility',
    pattern: /\btext-white\b/g,
    counts: {},
  },
  {
    rule: 'focus-visible:outline-accent utility',
    pattern: /\bfocus-visible:outline-accent\b/g,
    counts: {},
  },
];

/**
 * FR-6.8: font-mono is reserved for code, shell commands, terminal output,
 * file paths, token/role names, Dart identifiers, and keyboard shortcuts.
 */
const MONO_ALLOWED: Record<string, number> = {
  'components/docs/checkout-demo-parts.tsx': 1,
  'components/docs/guides/preset-compare.tsx': 3,
  'components/docs/guides/tint-preview.tsx': 2,
  'components/docs/guides/touch-target-overlay.tsx': 1,
  'components/docs/highlight.tsx': 1,
  'components/docs/playground/display/skeleton-fallback.tsx': 1,
  'components/docs/playground/layout/scroll-area-fallback.tsx': 1,
  'components/docs/search/search-dialog-footer.tsx': 2,
  'components/molecules/search-trigger/search-trigger.tsx': 1,
  'components/organisms/cut-sequence/cut-cli-panel.tsx': 4,
  'components/organisms/feature-rows/stage-details.tsx': 3,
  'components/organisms/feature-rows/what-you-get-stage.tsx': 1,
  'components/organisms/install-command/install-command.tsx': 1,
  'components/organisms/install-steps/install-step.tsx': 3,
  'components/organisms/not-found-runner/nearest-part.tsx': 1,
  'components/organisms/not-found-runner/not-found-statement.tsx': 1,
  'components/organisms/not-found-runner/part-lookup-field.tsx': 1,
  'components/organisms/runner-box/cut-bar.tsx': 2,
  'components/organisms/site-footer/footer-install.tsx': 1,
  'components/organisms/two-runners/assembly-spine.tsx': 1,
  'components/runner-kit/kit-disclosure/kit-panes.tsx': 1,
};

describe('color migration ratchets', () => {
  it.each(COLOR_ALLOWANCES)(
    'locks the current $rule count',
    ({ rule, pattern, counts }) => {
      const actual = Object.fromEntries(
        files
          .map(
            ({ rel, text }) =>
              [rel, [...text.matchAll(pattern)].length] as const
          )
          .filter(([, count]) => count > 0)
      );
      expect(
        actual,
        `${rule}: lower stale allowances or migrate new uses`
      ).toEqual(counts);
    }
  );

  it('keeps font-mono strictly scoped to code, commands, paths, tokens, and keys', () => {
    const monoPattern = /\b(?<!--)font-mono\b/g;
    const actual = Object.fromEntries(
      files
        .map(
          ({ rel, text }) =>
            [rel, [...text.matchAll(monoPattern)].length] as const
        )
        .filter(([, count]) => count > 0)
    );
    expect(actual).toEqual(MONO_ALLOWED);
  });
});

/** Docs demos under components/docs are MDX content, outside the audited UI. */
const uiFiles = files.filter(
  (f) => f.rel.endsWith('.tsx') && !f.rel.startsWith('components/docs/')
);

/**
 * rounded-full is reserved for circles: switch track and thumb, avatar,
 * radio, slider thumb, spinner, color swatch, semantic status dot.
 */
const ROUNDED_FULL_ALLOWED = new Set([
  'components/runner-kit/kit-data/kit-data.tsx',
  'components/runner-kit/kit-disclosure/kit-disclosure.tsx',
  'components/runner-kit/kit-disclosure/kit-panes.tsx',
  'components/runner-kit/kit-display/kit-display.tsx',
  'components/runner-kit/kit-navigation/kit-navigation.tsx',
  'components/runner-kit/kit-range/kit-range.tsx',
  'components/runner-kit/kit-selection/kit-selection.tsx',
  'components/runner-kit/kit-surfaces/kit-surfaces.tsx',
]);

/** Raw Tailwind palette colors bypass the tokens. */
const RAW_PALETTE_ALLOWED = new Set<string>();

const BANNED: Array<{ name: string; pattern: RegExp }> = [
  { name: 'isNeo branching', pattern: /\bisNeo\b/ },
  { name: 'hard-coded black border', pattern: /\bborder-black\b/ },
  { name: 'hard-coded offset shadow', pattern: /shadow-\[\d/ },
  { name: 'text below 12px', pattern: /text-\[(?:[0-9]|1[01])px\]/ },
  {
    name: 'undefined token text-muted-foreground',
    pattern: /text-muted-foreground/,
  },
  { name: 'undefined token ring-ring', pattern: /\bring-ring\b/ },
  {
    name: 'text color used as background (bg-muted/..)',
    pattern: /\bbg-muted\//,
  },
  { name: 'text dimmed with opacity', pattern: /\btext-muted\/\d+/ },
  { name: 'infinite ping animation', pattern: /\banimate-ping\b/ },
  { name: 'macOS traffic lights', pattern: /#FF5F57|#FEBC2E|#28C840/i },
  { name: 'lime used as text', pattern: /\btext-accent-(?:dark|deep|light)\b/ },
];

describe('style guards (UI audit)', () => {
  it('scans the source tree', () => {
    expect(uiFiles.length).toBeGreaterThan(40);
  });

  it.each(BANNED)('no $name', ({ pattern }) => {
    const offenders = uiFiles
      .filter((f) => pattern.test(f.text))
      .map((f) => f.rel);
    expect(offenders).toEqual([]);
  });

  it('keeps rounded-full to circles', () => {
    const offenders = uiFiles
      .filter(
        (f) =>
          /\brounded-full\b/.test(f.text) && !ROUNDED_FULL_ALLOWED.has(f.rel)
      )
      .map((f) => f.rel);
    expect(offenders).toEqual([]);
  });

  it('uses tokens instead of raw Tailwind palette colors', () => {
    const palette =
      /\b(?:bg|text|border|fill|ring)-(?:emerald|purple|violet|zinc|slate|gray|red|green|blue|amber|rose|cyan)-\d{2,3}\b/;
    const offenders = uiFiles
      .filter((f) => palette.test(f.text) && !RAW_PALETTE_ALLOWED.has(f.rel))
      .map((f) => f.rel);
    expect(offenders).toEqual([]);
  });
});

describe('style guards (component boundaries)', () => {
  it('never overrides a fumadocs display class with our own media variant', () => {
    // fumadocs-ui/style.css is precompiled Tailwind. Its rules land later in
    // the same utilities layer, and the minifier keeps only the last copy of
    // a duplicate rule. A base class it ships (.flex, .hidden, .sr-only)
    // therefore beats a media, container or dark variant that only we use.
    const fumadocsCss = fs.readFileSync(
      path.resolve(__dirname, '..', 'node_modules/fumadocs-ui/dist/style.css'),
      'utf8'
    );
    const shipsClass = (token: string) =>
      fumadocsCss.includes(
        `.${token.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`)} {`
      );
    const display =
      /^(?:flex|inline-flex|block|inline-block|inline|grid|inline-grid|hidden|contents|table|sr-only|not-sr-only)$/;
    const mediaVariant =
      /^(?:sm|md|lg|xl|2xl|(?:max|min)-[^:]+|@[^:]*|dark|motion-safe|motion-reduce|pointer-[a-z]+|print|portrait|landscape):/;
    const offenders: Array<string> = [];
    for (const f of uiFiles) {
      for (const [, , literal = ''] of f.text.matchAll(
        /(['"`])([^'"`\n]*)\1/g
      )) {
        const tokens = literal.split(/\s+/);
        const base = tokens.some(
          (token) => display.test(token) && shipsClass(token)
        );
        const variant = tokens.some(
          (token) =>
            mediaVariant.test(token) &&
            display.test(token.slice(token.lastIndexOf(':') + 1)) &&
            !shipsClass(token)
        );
        if (base && variant) offenders.push(`${f.rel}: ${literal}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the runner kit free of preset props and preset reads', () => {
    // Preset differences come from the stage's scope class (neo: variant),
    // so a kit part never takes or reads a preset.
    const kit = uiFiles.filter((f) =>
      f.rel.startsWith('components/runner-kit/')
    );
    expect(kit.length).toBeGreaterThanOrEqual(10);
    for (const part of kit) {
      expect(
        /\bpreset\??:\s*(?:[A-Z]\w*|['"])|\bpreset=\{|\busePreset\b/.test(
          part.text
        ),
        part.rel
      ).toBe(false);
    }
  });

  it('keeps the Flutter bridge free of postMessage and new globals', () => {
    // security.md (Flutter bridge): the loader and the Dart controller stay
    // inside the bridge module; nothing talks through postMessage.
    expect(
      files.filter((f) => /\bpostMessage\b/.test(f.text)).map((f) => f.rel)
    ).toEqual([]);
    const bridge = files.filter(
      (f) =>
        f.rel.startsWith('lib/flutter-bridge/') ||
        f.rel.startsWith('components/molecules/live-part/') ||
        f.rel === 'lib/hooks/use-live-part.ts'
    );
    expect(bridge.length).toBeGreaterThanOrEqual(6);
    for (const file of bridge) {
      expect(
        /\b(?:window|globalThis)\.\w+\s*=[^=]|Reflect\.set\(/.test(file.text),
        file.rel
      ).toBe(false);
    }
  });
});
