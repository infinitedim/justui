import { describe, expect, it } from 'vitest';
import { GENERATED_COMPONENTS } from '@/lib/components.generated';
import {
  getAliasTriggers,
  getLocaleAliases,
  lookupAlias,
} from '@/lib/search/aliases';
import {
  computeMatchSpans,
  damerauLevenshtein,
  prefixDamerauLevenshtein,
  qwertyVisualTieBreakPenalty,
} from '@/lib/search/distance';
import { searchLocaleIndex } from '@/lib/search/engine';
import {
  capCombiningMarks,
  cleanDisplayText,
  decodeHtmlNumericEntities,
  foldTraditionalToSimplified,
  normalizeText,
  sanitizeQuery,
  stripInlineCodeLangMarkers,
  stripLatinDiacritics,
} from '@/lib/search/normalize';
import { buildLocaleSearchIndex } from '@/lib/search/search-index';
import {
  extractSlugTokens,
  isNoTypoToken,
  segmentHanRun,
  splitIdentifierTokens,
  stemIndonesianConservative,
  tokenizeQuery,
  tokenizeText,
} from '@/lib/search/tokenize';
import { MAX_HIGHLIGHT_SPANS, type SearchSourcePage } from '@/lib/search/types';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePage(
  url: string,
  title: string,
  locale: 'en' | 'id' | 'cn',
  contents: Array<{ heading?: string; content: string; table?: string }> = [],
  headings: Array<{ id: string; content: string }> = [],
  description?: string,
  tag?: 'components' | 'guides' | 'tokens'
): SearchSourcePage {
  return {
    url,
    locale,
    title,
    ...(description !== undefined ? { description } : {}),
    ...(tag !== undefined ? { tag } : {}),
    structuredData: {
      headings,
      contents: contents.map((item) => ({
        heading: item.heading,
        content: item.content,
        ...(item.table !== undefined ? { table: item.table } : {}),
      })),
    },
  };
}

describe('normalize', () => {
  it('decodes valid decimal and hex entities while rejecting invalid ones', () => {
    expect(decodeHtmlNumericEntities('&#23433;&#35013;')).toBe('\u5b89\u88c5');
    expect(decodeHtmlNumericEntities('&#x5b89;&#x88c5;')).toBe('\u5b89\u88c5');
    expect(decodeHtmlNumericEntities('&#0;')).toBe('&#0;');
    expect(decodeHtmlNumericEntities('&#55296;')).toBe('&#55296;');
    expect(decodeHtmlNumericEntities('&#1114112;')).toBe('&#1114112;');
    expect(decodeHtmlNumericEntities('&#10;')).toBe('\n');
    expect(decodeHtmlNumericEntities('plain ascii')).toBe('plain ascii');
  });

  it('strips inline code lang markers and control/BiDi chars', () => {
    expect(stripInlineCodeLangMarkers('JustRadius{:dart} and {:bash}')).toBe(
      'JustRadius and '
    );
    expect(cleanDisplayText('&#23433;{:dart}foo\u202ebar\u200b\u0000baz')).toBe(
      '\u5b89foobar baz'
    );
    expect(sanitizeQuery('a\u202eb\u200bc\ufeffd\u0007e')).toBe('abcd e');
  });

  it('caps combining marks and bounds NFKC expansion bombs', () => {
    const zalgo = `e${'\u0301'.repeat(50)}x`;
    expect(capCombiningMarks(zalgo, 2).length).toBe(4);
    const bomb = '\ufdfd'.repeat(50);
    expect(sanitizeQuery(bomb, 400).length).toBeLessThanOrEqual(400);
    expect(sanitizeQuery('', 400)).toBe('');
    expect(sanitizeQuery('\ud800bad\udc00', 400)).toBe('bad');
  });

  it('folds Traditional Chinese, fullwidth punctuation, and Latin diacritics', () => {
    expect(foldTraditionalToSimplified('\u6309\u9215\u984f\u8272')).toBe(
      '\u6309\u94ae\u989c\u8272'
    );
    expect(normalizeText('\uff21\uff08\u6309\u9215\uff09', 'cn')).toBe(
      'a(\u6309\u94ae)'
    );
    expect(stripLatinDiacritics('caf\u00e9 \u6309\u94ae')).toBe(
      'cafe \u6309\u94ae'
    );
  });
});

describe('distance', () => {
  it('computes true unrestricted Damerau-Levenshtein distances', () => {
    expect(damerauLevenshtein('dwrer', 'drawer')).toBe(2);
    expect(damerauLevenshtein('CA', 'ABC')).toBe(2);
    expect(damerauLevenshtein('butotn', 'button')).toBe(1);
    expect(damerauLevenshtein('taost', 'toast')).toBe(1);
    expect(damerauLevenshtein('same', 'same')).toBe(0);
    expect(damerauLevenshtein('abc', 'a'.repeat(60), 2)).toBe(3);
  });

  it('satisfies triangle inequality and matches unbounded DP under seeded PRNG', () => {
    const rng = mulberry32(0x5eed1234);
    const alpha = 'abcd';
    const randStr = (): string => {
      const len = 1 + Math.floor(rng() * 6);
      let s = '';
      for (let i = 0; i < len; i++)
        s += alpha[Math.floor(rng() * alpha.length)];
      return s;
    };
    for (let i = 0; i < 120; i++) {
      const x = randStr();
      const y = randStr();
      const z = randStr();
      const xy = damerauLevenshtein(x, y);
      const yz = damerauLevenshtein(y, z);
      const xz = damerauLevenshtein(x, z);
      expect(xz).toBeLessThanOrEqual(xy + yz);
      const bounded = damerauLevenshtein(x, z, 2);
      if (xz <= 2) expect(bounded).toBe(xz);
      else expect(bounded).toBe(3);
    }
  });

  it('computes prefix DL, QWERTY tie-breaks, and safe match spans', () => {
    expect(prefixDamerauLevenshtein('datpi', 'datepicker', 1)).toBe(1);
    expect(prefixDamerauLevenshtein('dat', 'datepicker', 1)).toBe(0);
    expect(qwertyVisualTieBreakPenalty('buttom', 'button')).toBeLessThan(
      qwertyVisualTieBreakPenalty('buttoq', 'button')
    );
    expect(qwertyVisualTieBreakPenalty('t0ggle', 'toggle')).toBeLessThan(1);
    expect(qwertyVisualTieBreakPenalty('forrn', 'form')).toBe(0.7);

    const repeated = 'button '.repeat(50);
    const spans = computeMatchSpans(repeated, ['button']);
    expect(spans.length).toBe(MAX_HIGHLIGHT_SPANS);

    const emojiText = '\ud83d\ude00 button \ud83d\ude00';
    const emojiSpans = computeMatchSpans(emojiText, ['button']);
    expect(emojiSpans).toEqual([{ start: 3, end: 9 }]);
    expect(emojiText.slice(emojiSpans[0]!.start, emojiSpans[0]!.end)).toBe(
      'button'
    );

    const expanding = '\u0130stanbul button';
    const expSpans = computeMatchSpans(expanding, ['button']);
    expect(expSpans.length).toBe(1);
    expect(expanding.slice(expSpans[0]!.start, expSpans[0]!.end)).toBe(
      'button'
    );
  });
});

describe('tokenize and aliases', () => {
  it('decomposes identifiers and protects short/numeric/acronym tokens', () => {
    expect(splitIdentifierTokens('JustDateRangePicker')).toEqual(
      expect.arrayContaining([
        'justdaterangepicker',
        'date',
        'range',
        'picker',
        'daterangepicker',
      ])
    );
    expect(splitIdentifierTokens('--components-dir')).toEqual(
      expect.arrayContaining([
        'components-dir',
        'components',
        'dir',
        'componentsdir',
      ])
    );
    expect(splitIdentifierTokens('JustThemeData.inkAndPaper')).toEqual(
      expect.arrayContaining(['just', 'theme', 'data', 'ink', 'and', 'paper'])
    );
    expect(extractSlugTokens('/en/docs/components/date-range-picker')).toEqual(
      expect.arrayContaining([
        'date-range-picker',
        'date',
        'range',
        'picker',
        'daterangepicker',
      ])
    );
    for (const tok of [
      'xs',
      'sm',
      'md',
      'lg',
      'xl',
      '2xl',
      '44',
      '16px',
      '250ms',
      'v1',
      'a11y',
      'i18n',
      '\u6309\u94ae',
      '#fbfaf8',
    ]) {
      expect(isNoTypoToken(tok), `Expected noTypo for ${tok}`).toBe(true);
    }
    expect(isNoTypoToken('button')).toBe(false);
  });

  it('stems Indonesian conservatively while guarding false prefixes', () => {
    expect(stemIndonesianConservative('menampilkan')).toBe('tampil');
    expect(stemIndonesianConservative('memilih')).toBe('pilih');
    expect(stemIndonesianConservative('mengatur')).toBe('atur');
    expect(stemIndonesianConservative('digunakan')).toBe('guna');
    expect(stemIndonesianConservative('pilihan')).toBe('pilih');
    for (const trap of [
      'dialog',
      'direktori',
      'dimensi',
      'dinamis',
      'hanya',
      'preset',
      'terminal',
      'disabled',
    ]) {
      expect(stemIndonesianConservative(trap)).toBeNull();
    }
  });

  it('segments Han runs with bigrams and separates Han/ASCII boundaries', () => {
    const bigrams = segmentHanRun('\u65e5\u671f\u9009\u62e9\u5668', 'cn');
    expect(bigrams).toEqual(
      expect.arrayContaining(['\u65e5\u671f', '\u9009\u62e9', '\u62e9\u5668'])
    );
    expect(segmentHanRun('\u94ae', 'cn')).toEqual(['\u94ae']);
    const mixed = tokenizeText('JustButton\u7ec4\u4ef6', 'cn');
    expect(mixed.map((t) => t.term)).toEqual(
      expect.arrayContaining(['justbutton', 'button', '\u7ec4\u4ef6'])
    );
    const q = tokenizeQuery(
      'button button button foo bar baz a1 a2 a3 a4 a5',
      'en',
      8
    );
    expect(q.primaryTokens.length).toBe(8);
  });

  it('derives valid aliases without justui remove', () => {
    const validSlugs = new Set([
      ...GENERATED_COMPONENTS.map((c) => c.slug),
      'colors',
      'presets',
      'custom-theme',
      'theming',
      'shadows',
      'typography',
      'radius',
      'spacing',
      'breakpoints',
      'motion',
      'accessibility',
      'installation',
    ]);
    for (const locale of ['en', 'id', 'cn'] as const) {
      const map = getLocaleAliases(locale);
      expect(map.has('justui remove')).toBe(false);
      for (const exp of map.values()) {
        for (const s of exp.targetSlugs) {
          expect(
            validSlugs.has(s),
            `Unknown alias slug ${s} in ${locale}`
          ).toBe(true);
        }
      }
    }
    expect(lookupAlias('en', 'dialogue')?.targetSlugs).toContain('dialog');
    expect(lookupAlias('id', 'penggeser')?.targetSlugs).toContain('slider');
    expect(lookupAlias('cn', '\u5f39\u7a97')?.targetSlugs).toContain('dialog');
    expect(getAliasTriggers('en').length).toBeGreaterThan(20);
  });
});

describe('search engine', () => {
  const samplePages: Array<SearchSourcePage> = [
    makePage(
      '/en/docs/components/button',
      'Button',
      'en',
      [
        {
          heading: 'props',
          table: 'props-0',
          content:
            '| Prop | Description |\n| --- | --- |\n| onPressed | Fires on tap |\n',
        },
        { content: 'Primary interactive button component.' },
      ],
      [{ id: 'props', content: 'Props{:dart}' }],
      'Interactive button widget',
      'components'
    ),
    makePage(
      '/en/docs/components/date-range-picker',
      'Date Range Picker',
      'en',
      [{ content: 'Select a start and end date with calendar presets.' }],
      [{ id: 'usage', content: 'Usage' }],
      undefined,
      'components'
    ),
    makePage(
      '/en/docs/components/toast',
      'Toast',
      'en',
      [{ content: 'Transient notification overlay.' }],
      [],
      undefined,
      'components'
    ),
    makePage(
      '/en/docs/guides/accessibility',
      'Accessibility Guidelines',
      'en',
      [{ content: 'Focus order, contrast ratios, and rarexyzterm.' }],
      [],
      undefined,
      'guides'
    ),
  ];

  const idx = buildLocaleSearchIndex('en', samplePages);

  it('ranks exact, split/join, alias, fuzzy, and respects strict mode', () => {
    const exact = searchLocaleIndex(idx, 'button', { locale: 'en' });
    expect(exact.matchTier).toBe(0);
    expect(exact.results[0]?.url).toBe('/en/docs/components/button');
    expect(exact.correctedQuery).toBeNull();

    const joined = searchLocaleIndex(idx, 'daterangepicker', { locale: 'en' });
    expect(joined.results[0]?.url).toBe(
      '/en/docs/components/date-range-picker'
    );

    const alias = searchLocaleIndex(idx, 'snackbar', { locale: 'en' });
    expect(alias.results[0]?.url).toBe('/en/docs/components/toast');
    expect(alias.matchTier).toBe(4);

    const typo = searchLocaleIndex(idx, 'butotn', { locale: 'en' });
    expect(typo.results[0]?.url).toBe('/en/docs/components/button');
    expect(typo.matchTier).toBe(5);
    expect(typo.correctedQuery).toBe('button');

    const strictRes = searchLocaleIndex(idx, 'butotn', {
      locale: 'en',
      strict: true,
    });
    expect(strictRes.results.length).toBe(0);
  });

  it('respects tag scoping, table rows, page grouping, and OOV IDF capping', () => {
    const scoped = searchLocaleIndex(idx, 'button', {
      locale: 'en',
      tag: 'guides',
    });
    expect(scoped.results.every((r) => r.url.includes('/guides/'))).toBe(true);

    const propHit = searchLocaleIndex(idx, 'onPressed', { locale: 'en' });
    expect(propHit.results.some((r) => r.table === 'props-0')).toBe(true);

    const oovRes = searchLocaleIndex(idx, 'rarexyztera', { locale: 'en' });
    expect(oovRes.results[0]?.score ?? 0).toBeLessThanOrEqual(
      idx.fuzzyIdfCap + 0.01
    );

    const empty = searchLocaleIndex(idx, '   \u202e   ', { locale: 'en' });
    expect(empty.results).toEqual([]);
    expect(empty.query).toBe('');
  });
});
