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
  normalizeQueryText,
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
import { MAX_HIGHLIGHT_SPANS } from '@/lib/search/types';
import { makePage, makeSampleIndex, mulberry32 } from './search-core-helpers';

describe('normalize', () => {
  it('decodes non-ASCII entities and keeps HTML metachars/controls escaped', () => {
    expect(decodeHtmlNumericEntities('&#23433;&#35013;')).toBe('\u5b89\u88c5');
    expect(decodeHtmlNumericEntities('&#x5b89;&#x88c5;')).toBe('\u5b89\u88c5');
    for (const raw of [
      '&#0;',
      '&#10;',
      '&#60;',
      '&#x3c;',
      '&#55296;',
      '&#1114112;',
    ]) {
      expect(decodeHtmlNumericEntities(raw)).toBe(raw);
    }
    expect(cleanDisplayText('&#60;script&#62;alert(1)&#60;/script&#62;')).toBe(
      '&#60;script&#62;alert(1)&#60;/script&#62;'
    );
    expect(stripInlineCodeLangMarkers('JustRadius{:dart} and {:bash}')).toBe(
      'JustRadius and '
    );
    expect(sanitizeQuery('a\u202eb\u200bc\ufeffd\u0007e')).toBe('abcd e');
  });

  it('bounds U+FDFA NFKC expansion, surrogates, and combining marks', () => {
    expect(capCombiningMarks(`e${'\u0301'.repeat(50)}x`, 2).length).toBe(4);
    expect('\ufdfa'.normalize('NFKC').length).toBe(18);
    expect(sanitizeQuery('\ufdfa'.repeat(50), 400).length).toBeLessThanOrEqual(
      400
    );
    const splitPair = sanitizeQuery(
      `\ufdfa${'a'.repeat(381)}\ud83d\ude00`,
      400
    );
    const last = splitPair.charCodeAt(splitPair.length - 1);
    expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
    expect(sanitizeQuery('\ud800bad\udc00', 400)).toBe('bad');
    expect(
      normalizeQueryText('&#xFDFA;'.repeat(50), 'en', 400).length
    ).toBeLessThanOrEqual(400);
    expect(normalizeQueryText('&#60;script&#62;', 'en', 400)).toBe(
      '&#60;script&#62;'
    );
  });

  it('folds Traditional Chinese safely without mapping U+5C4E', () => {
    expect(foldTraditionalToSimplified('\u6309\u9215\u984f\u8272\u5c64')).toBe(
      '\u6309\u94ae\u989c\u8272\u5c42'
    );
    expect(foldTraditionalToSimplified('\u5c4e')).toBe('\u5c4e');
    expect(normalizeText('\uff21\uff08\u6309\u9215\uff09', 'cn')).toBe(
      'a(\u6309\u94ae)'
    );
    expect(stripLatinDiacritics('caf\u00e9 \u6309\u94ae')).toBe(
      'cafe \u6309\u94ae'
    );
  });
});

describe('distance', () => {
  it('computes true DL and clamps negative maxDist', () => {
    expect(damerauLevenshtein('dwrer', 'drawer')).toBe(2);
    expect(damerauLevenshtein('CA', 'ABC')).toBe(2);
    expect(damerauLevenshtein('butotn', 'button')).toBe(1);
    expect(damerauLevenshtein('taost', 'toast')).toBe(1);
    expect(damerauLevenshtein('a', 'b', -1)).toBe(1);
    expect(prefixDamerauLevenshtein('a', 'b', -1)).toBe(1);
    expect(damerauLevenshtein('abc', 'a'.repeat(60), 2)).toBe(3);
  });

  it('satisfies triangle inequality and bound clamping under seeded PRNG', () => {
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
      const xz = damerauLevenshtein(x, z);
      expect(xz).toBeLessThanOrEqual(
        damerauLevenshtein(x, y) + damerauLevenshtein(y, z)
      );
      expect(damerauLevenshtein(x, z, 2)).toBe(xz <= 2 ? xz : 3);
    }
  });

  it('handles prefix DL, QWERTY penalties, and Unicode-safe bounded spans', () => {
    expect(prefixDamerauLevenshtein('datpi', 'datepicker', 1)).toBe(1);
    expect(qwertyVisualTieBreakPenalty('buttom', 'button')).toBeLessThan(
      qwertyVisualTieBreakPenalty('buttoq', 'button')
    );
    expect(qwertyVisualTieBreakPenalty('t0ggle', 'toggle')).toBeLessThan(1);
    expect(qwertyVisualTieBreakPenalty('forrn', 'form')).toBe(0.7);
    expect(computeMatchSpans('button '.repeat(50), ['button']).length).toBe(
      MAX_HIGHLIGHT_SPANS
    );
    expect(
      computeMatchSpans('\ud83d\ude00 button \ud83d\ude00', ['button'])
    ).toEqual([{ start: 3, end: 9 }]);
    const tr = '\u0130stanbul is this';
    expect(
      computeMatchSpans(tr, ['\u0130stanbul']).map((s) =>
        tr.slice(s.start, s.end)
      )
    ).toEqual(['\u0130stanbul']);
    expect(
      computeMatchSpans(tr, ['istanbul']).map((s) => tr.slice(s.start, s.end))
    ).toEqual(['\u0130stanbul']);
    expect(
      computeMatchSpans(tr, ['is']).map((s) => tr.slice(s.start, s.end))
    ).toEqual(['is']);
    const ascii = 'istanbul button';
    expect(
      computeMatchSpans(ascii, ['\u0130stanbul']).map((s) =>
        ascii.slice(s.start, s.end)
      )
    ).toEqual(['istanbul']);
  });
});

describe('tokenize and ReDoS guards', () => {
  it('decomposes identifiers linearly without desync or ReDoS', () => {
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
    expect(extractSlugTokens('/en/docs/components/date-range-picker')).toEqual(
      expect.arrayContaining([
        'date-range-picker',
        'date',
        'range',
        'picker',
        'daterangepicker',
      ])
    );
    expect(
      tokenizeText('foo {:dart} JustDateRangePicker', 'en').map((t) => t.term)
    ).toEqual(
      expect.arrayContaining(['justdaterangepicker', 'date', 'range', 'picker'])
    );
    expect(
      tokenizeText('foo\u2014bar JustDateRangePicker', 'en').map((t) => t.term)
    ).toEqual(
      expect.arrayContaining(['date', 'range', 'picker', 'daterangepicker'])
    );
    expect(tokenizeText('caf\u00e9', 'en').map((t) => t.term)).toEqual([
      'cafe',
    ]);
    const t0 = performance.now();
    splitIdentifierTokens(`${'A'.repeat(50_000)}!`);
    splitIdentifierTokens(`${')'.repeat(50_000)}a`);
    tokenizeText('A'.repeat(50_000), 'en');
    // Linear scans stay well under 250ms even under parallel V8 coverage; quadratic ReDoS exceeds 1300ms.
    expect(performance.now() - t0).toBeLessThan(250);
  });
});

describe('no-typo guards, Indonesian stemming, and Han segmentation', () => {
  it('protects no-typo tokens, stems Indonesian, and segments Han runs', () => {
    for (const tok of [
      'xs',
      'sm',
      'md',
      'lg',
      'xl',
      '2xl',
      '44',
      '16px',
      'v1',
      'a11y',
      '\u6309\u94ae',
      '#fbfaf8',
    ]) {
      expect(isNoTypoToken(tok)).toBe(true);
    }
    expect(stemIndonesianConservative('menampilkan')).toBe('tampil');
    expect(stemIndonesianConservative('memilih')).toBe('pilih');
    expect(stemIndonesianConservative('mengatur')).toBe('atur');
    expect(stemIndonesianConservative('digunakan')).toBe('guna');
    for (const trap of [
      'dialog',
      'direktori',
      'dimensi',
      'hanya',
      'preset',
      'terminal',
    ]) {
      expect(stemIndonesianConservative(trap)).toBeNull();
    }
    expect(segmentHanRun('\u65e5\u671f\u9009\u62e9\u5668', 'cn')).toEqual(
      expect.arrayContaining(['\u65e5\u671f', '\u9009\u62e9'])
    );
    expect(
      tokenizeText('JustButton\u7ec4\u4ef6', 'cn').map((t) => t.term)
    ).toEqual(expect.arrayContaining(['justbutton', 'button', '\u7ec4\u4ef6']));
    expect(
      tokenizeQuery('&#xFDFA;'.repeat(50), 'en', 8).phraseText.length
    ).toBeLessThanOrEqual(400);
  });
});

describe('aliases and double-decode guard', () => {
  it('validates aliases and guards invalid runtime locales', () => {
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
        for (const s of exp.targetSlugs) expect(validSlugs.has(s)).toBe(true);
      }
    }
    expect(lookupAlias('en', 'dialogue')?.targetSlugs).toContain('dialog');
    expect(lookupAlias('id', 'penggeser')?.targetSlugs).toContain('slider');
    expect(lookupAlias('cn', '\u5f39\u7a97')?.targetSlugs).toContain('dialog');
    expect(getAliasTriggers('en').length).toBeGreaterThan(20);
    // @ts-expect-error runtime guard test for untrusted JS caller
    expect(getLocaleAliases('bogus-locale').size).toBe(
      getLocaleAliases('en').size
    );
  });

  it('does not double-decode entities during indexing', () => {
    const dbl = buildLocaleSearchIndex('en', [
      makePage('/en/docs/test', 'Test', 'en', [{ content: 'a&#38;#23433; b' }]),
    ]);
    expect(dbl.postings.has('\u5b89')).toBe(false);
  });
});

describe('search engine', () => {
  const idx = makeSampleIndex();

  it('ranks exact, split/join, alias, fuzzy, mixed corrections, and strict', () => {
    expect(searchLocaleIndex(idx, 'button', { locale: 'en' }).matchTier).toBe(
      0
    );
    expect(
      searchLocaleIndex(idx, 'daterangepicker', { locale: 'en' }).results[0]
        ?.url
    ).toBe('/en/docs/components/date-range-picker');
    expect(searchLocaleIndex(idx, 'snackbar', { locale: 'en' }).matchTier).toBe(
      4
    );
    expect(
      searchLocaleIndex(idx, 'butotn', { locale: 'en' }).correctedQuery
    ).toBe('button');
    expect(
      searchLocaleIndex(idx, 'button tosat', { locale: 'en' }).correctedQuery
    ).toBe('button toast');
    expect(
      searchLocaleIndex(idx, 'butotn', { locale: 'en', strict: true }).results
        .length
    ).toBe(0);
    expect(searchLocaleIndex(idx, 'button', { locale: 'cn' }).results).toEqual(
      []
    );
  });
});

describe('search engine bounds and regressions', () => {
  const idx = makeSampleIndex();

  it('bounds limit, strips untrusted tokens from corrections, and scopes tags', () => {
    expect(
      searchLocaleIndex(idx, 'button', { locale: 'en', limit: Number.NaN })
        .results.length
    ).toBeLessThanOrEqual(60);
    expect(
      searchLocaleIndex(idx, 'button', { locale: 'en', limit: 1.5 }).results
        .length
    ).toBe(1);
    expect(
      searchLocaleIndex(idx, 'button', { locale: 'en', limit: -1 }).results
        .length
    ).toBe(1);
    expect(
      searchLocaleIndex(idx, 'button', { locale: 'en', limit: 0 }).results
        .length
    ).toBe(1);
    expect(
      searchLocaleIndex(idx, 'button', { locale: 'en', limit: 1e9 }).results
        .length
    ).toBeLessThanOrEqual(100);
    const dirty = searchLocaleIndex(idx, 'butotn http://evil.example/x', {
      locale: 'en',
    });
    expect(dirty.correctedQuery ?? '').not.toContain('evil');
    for (const tok of ['xs', 'md', 'xl', '44', '16', 'id', 'API']) {
      const hit = searchLocaleIndex(idx, tok, { locale: 'en' });
      expect(hit.results.length, `Expected hit for ${tok}`).toBeGreaterThan(0);
      expect(hit.correctedQuery).toBeNull();
    }
    const accentIdx = buildLocaleSearchIndex('en', [
      makePage('/en/docs/resume', 'R\u00e9sum\u00e9 & Caf\u00e9 Guide', 'en'),
    ]);
    expect(
      searchLocaleIndex(accentIdx, 'resume', { locale: 'en' }).results.length
    ).toBeGreaterThan(0);
    expect(
      searchLocaleIndex(accentIdx, 'cafe', { locale: 'en' }).results.length
    ).toBeGreaterThan(0);
    const tostIdx = buildLocaleSearchIndex('en', [
      makePage('/en/docs/components/toast', 'Toast', 'en'),
      makePage('/en/docs/guides/test-guide', 'Guide', 'en', [
        { content: 'Run unit test suite.' },
      ]),
    ]);
    expect(
      searchLocaleIndex(tostIdx, 'tost', { locale: 'en' }).correctedQuery
    ).toBe('toast');
    expect(
      searchLocaleIndex(idx, 'button', {
        locale: 'en',
        tag: 'guides',
      }).results.every((r) => r.url.includes('/guides/'))
    ).toBe(true);
    expect(
      searchLocaleIndex(idx, 'onPressed', { locale: 'en' }).results.some(
        (r) => r.table === 'props-0'
      )
    ).toBe(true);
    expect(
      searchLocaleIndex(idx, 'rarexyztera', { locale: 'en' }).results[0]
        ?.score ?? 0
    ).toBeLessThanOrEqual(idx.fuzzyIdfCap + 0.01);
  });
});

describe('body-only prefix strict mode', () => {
  it('keeps body-only prefix matches at tier 2 in strict mode while ranking toast ahead in fuzzy mode', () => {
    const bodyPrefixIdx = buildLocaleSearchIndex('en', [
      makePage('/en/docs/components/toast', 'Toast', 'en'),
      makePage('/en/docs/guides/numbers', 'Numbers', 'en', [
        { content: 'Format values using tostringasfixed in Dart.' },
      ]),
    ]);
    const bodyPrefixStrict = searchLocaleIndex(bodyPrefixIdx, 'tost', {
      locale: 'en',
      strict: true,
    });
    expect(bodyPrefixStrict.results[0]?.url).toBe('/en/docs/guides/numbers');
    expect(bodyPrefixStrict.matchTier).toBe(2);
    expect(bodyPrefixStrict.correctedQuery).toBeNull();
    const bodyPrefixFuzzy = searchLocaleIndex(bodyPrefixIdx, 'tost', {
      locale: 'en',
      strict: false,
    });
    expect(bodyPrefixFuzzy.results[0]?.url).toBe('/en/docs/components/toast');
    expect(bodyPrefixFuzzy.correctedQuery).toBe('toast');
  });
});
