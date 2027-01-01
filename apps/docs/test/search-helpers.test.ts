import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  searchTranslations,
  type SearchLinkGroupKey,
} from '@/lib/constants/search-translations';
import { getSearchDictionary } from '@/lib/helpers/search-translations';
import {
  resolveComponentCliCommand,
  resolveComponentSlug,
} from '@/lib/helpers/search-cli';
import {
  MAX_HIGHLIGHT_SPANS,
  findLiteralTermSpans,
  getMatchedHintTerm,
  normalizeSpans,
  remapSpansForDisplay,
  sliceHighlightSegments,
  stripInlineMd,
} from '@/lib/helpers/search-highlight';
import {
  SEARCH_CACHE_MAX_ENTRIES,
  SEARCH_CACHE_TTL_MS,
  buildSearchApiUrl,
  buildSearchCacheKey,
  isSafeHitUrl,
  parseSearchV2Response,
  readSearchCache,
  toSearchResultData,
  writeSearchCache,
  type SearchCacheEntry,
} from '@/lib/helpers/use-docs-search';
import {
  MAX_RECENT_SEARCHES,
  RECENT_SEARCHES_KEY,
  pushRecentSearch,
  readRecentSearches,
  removeRecentSearch,
  type RecentSearchItem,
} from '@/lib/helpers/search-recent';

const DOCS_ROOT = path.resolve(import.meta.dirname, '..');

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length(): number {
      return data.size;
    },
    clear(): void {
      data.clear();
    },
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    key(index: number): string | null {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string): void {
      data.delete(key);
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

function createThrowingStorage(): Storage {
  return {
    get length(): number {
      return 0;
    },
    clear(): void {
      throw new Error('blocked');
    },
    getItem(): string | null {
      throw new Error('blocked');
    },
    key(): string | null {
      throw new Error('blocked');
    },
    removeItem(): void {
      throw new Error('blocked');
    },
    setItem(): void {
      throw new Error('blocked');
    },
  };
}

function placeholders(value: string): Array<string> {
  return value.match(/\{\w+\}/g)?.toSorted() ?? [];
}

function item(
  slug: string,
  urlPrefix = '/en/docs/components'
): RecentSearchItem {
  return {
    id: `item-${slug}`,
    title: slug,
    url: `${urlPrefix}/${slug}`,
  };
}

describe('readRecentSearches', () => {
  it('returns an empty list for empty, corrupt, or invalid stored data', () => {
    expect(readRecentSearches(createMemoryStorage())).toEqual([]);
    expect(
      readRecentSearches(
        createMemoryStorage({ [RECENT_SEARCHES_KEY]: '{not-json' })
      )
    ).toEqual([]);
    expect(
      readRecentSearches(
        createMemoryStorage({ [RECENT_SEARCHES_KEY]: '{"foo":"bar"}' })
      )
    ).toEqual([]);
    expect(
      readRecentSearches(
        createMemoryStorage({
          [RECENT_SEARCHES_KEY]: JSON.stringify([
            { id: 1, title: 2, url: '/en/docs/button' },
            null,
          ]),
        })
      )
    ).toEqual([]);
  });

  it('filters out unsafe URLs and caps valid entries at MAX_RECENT_SEARCHES', () => {
    const validItems = [
      item('button'),
      item('dialog'),
      item('table'),
      item('input'),
      item('card'),
      item('tabs'),
    ];
    const unsafeItems: Array<RecentSearchItem> = [
      { id: 'ext', title: 'External', url: 'https://evil.example/docs' },
      { id: 'proto', title: 'Protocol Relative', url: '//evil.example/docs' },
      { id: 'js', title: 'Script', url: 'javascript:alert(1)' },
      { id: 'slash', title: 'Backslash', url: '/en\\docs/button' },
      { id: 'ctrl', title: 'Control', url: '/en/docs/button\nnext' },
      { id: 'api', title: 'API', url: '/api/search?query=x' },
      { id: 'dotdot', title: 'Traversal', url: '/en/../docs/button' },
      { id: 'long', title: 'Too Long', url: `/${'a'.repeat(256)}` },
    ];
    const storage = createMemoryStorage({
      [RECENT_SEARCHES_KEY]: JSON.stringify([...unsafeItems, ...validItems]),
    });

    expect(readRecentSearches(storage)).toEqual(
      validItems.slice(0, MAX_RECENT_SEARCHES)
    );
  });

  it('returns an empty list when storage throws on read', () => {
    expect(readRecentSearches(createThrowingStorage())).toEqual([]);
  });
});

describe('pushRecentSearch and removeRecentSearch', () => {
  it('deduplicates by url, moves newest to front, caps at 5, and ignores invalid pushes', () => {
    const storage = createMemoryStorage();

    pushRecentSearch(item('button'), storage);
    pushRecentSearch(item('dialog'), storage);
    pushRecentSearch(item('table'), storage);
    pushRecentSearch(item('input'), storage);
    pushRecentSearch(item('card'), storage);
    const withSixth = pushRecentSearch(item('tabs'), storage);

    expect(withSixth).toHaveLength(MAX_RECENT_SEARCHES);
    expect(withSixth.map((entry) => entry.url)).toEqual([
      '/en/docs/components/tabs',
      '/en/docs/components/card',
      '/en/docs/components/input',
      '/en/docs/components/table',
      '/en/docs/components/dialog',
    ]);

    const updatedButton: RecentSearchItem = {
      id: 'item-dialog-updated',
      title: 'Dialog Updated',
      url: '/en/docs/components/dialog',
    };
    const deduped = pushRecentSearch(updatedButton, storage);
    expect(deduped).toHaveLength(MAX_RECENT_SEARCHES);
    expect(deduped[0]).toEqual(updatedButton);
    expect(
      deduped.filter((entry) => entry.url === updatedButton.url)
    ).toHaveLength(1);

    const afterInvalid = pushRecentSearch(
      { id: 'bad', title: 'Bad', url: '//evil.example/x' },
      storage
    );
    expect(afterInvalid).toEqual(deduped);
    expect(readRecentSearches(storage)).toEqual(deduped);
  });

  it('returns next list safely when pushRecentSearch storage throws on write', () => {
    const entry = item('button');
    expect(pushRecentSearch(entry, createThrowingStorage())).toEqual([entry]);
  });

  it('removes matching url, leaves others intact, and handles throwing storage', () => {
    const storage = createMemoryStorage();
    pushRecentSearch(item('button'), storage);
    pushRecentSearch(item('dialog'), storage);
    pushRecentSearch(item('table'), storage);

    const remaining = removeRecentSearch('/en/docs/components/dialog', storage);
    expect(remaining.map((entry) => entry.url)).toEqual([
      '/en/docs/components/table',
      '/en/docs/components/button',
    ]);
    expect(readRecentSearches(storage)).toEqual(remaining);

    const unchanged = removeRecentSearch(
      '/en/docs/components/missing',
      storage
    );
    expect(unchanged).toEqual(remaining);
    expect(() =>
      removeRecentSearch('/en/docs/components/button', createThrowingStorage())
    ).not.toThrow();
  });
});

describe('search-cli helpers', () => {
  it('resolves whitelisted component slugs across locales, trailing slashes, queries, and hashes', () => {
    expect(resolveComponentSlug('/en/docs/components/button')).toBe('button');
    expect(resolveComponentSlug('/id/docs/components/dialog/')).toBe('dialog');
    expect(resolveComponentSlug('/cn/docs/components/table#playground')).toBe(
      'table'
    );
    expect(
      resolveComponentSlug('/en/docs/components/date-range-picker?tab=api')
    ).toBe('date-range-picker');
    expect(
      resolveComponentSlug('/docs/components/button?tab=api#playground')
    ).toBe('button');
    expect(
      resolveComponentSlug('/docs/components/button#playground?tab=api')
    ).toBe('button');
  });

  it('returns null for unknown slugs, non-component paths, and external URLs', () => {
    expect(resolveComponentSlug('/en/docs/components/not-real')).toBeNull();
    expect(resolveComponentSlug('/en/docs/components')).toBeNull();
    expect(resolveComponentSlug('/en/docs/guides/presets')).toBeNull();
    expect(resolveComponentSlug('/en/docs/installation')).toBeNull();
    expect(
      resolveComponentSlug('https://example.com/en/docs/components/button')
    ).toBeNull();
    expect(
      resolveComponentSlug('//evil.example/docs/components/button')
    ).toBeNull();
  });

  it('formats justui add commands only for whitelisted component URLs', () => {
    expect(resolveComponentCliCommand('/en/docs/components/button')).toBe(
      'justui add button'
    );
    expect(
      resolveComponentCliCommand('/cn/docs/components/date-range-picker#api')
    ).toBe('justui add date-range-picker');
    expect(
      resolveComponentCliCommand('/id/docs/components/unknown')
    ).toBeNull();
    expect(resolveComponentCliCommand('/en/docs/theming')).toBeNull();
  });
});

describe('searchTranslations completeness and MDX coverage', () => {
  it('keeps identical keys and placeholders across en, id, and cn', () => {
    const en = searchTranslations.en;
    for (const locale of ['id', 'cn'] as const) {
      const current = searchTranslations[locale];
      expect(Object.keys(current.scopes).toSorted()).toEqual(
        Object.keys(en.scopes).toSorted()
      );
      expect(Object.keys(current.groups).toSorted()).toEqual(
        Object.keys(en.groups).toSorted()
      );
      expect(Object.keys(current.actions).toSorted()).toEqual(
        Object.keys(en.actions).toSorted()
      );
      expect(Object.keys(current.hints).toSorted()).toEqual(
        Object.keys(en.hints).toSorted()
      );
      expect(
        current.quickLinks.map(
          (link) => `${link.id}:${link.group}:${link.path}`
        )
      ).toEqual(
        en.quickLinks.map((link) => `${link.id}:${link.group}:${link.path}`)
      );

      expect(placeholders(current.actions.noResultsFor)).toEqual(['{query}']);
      expect(placeholders(current.actions.removeRecent)).toEqual(['{title}']);
      expect(placeholders(current.actions.showingResultsFor)).toEqual([
        '{query}',
      ]);
      expect(placeholders(current.actions.searchInsteadFor)).toEqual([
        '{query}',
      ]);
      expect(placeholders(current.actions.didYouMean)).toEqual(['{query}']);
      expect(placeholders(current.actions.matchedLabel)).toEqual(['{term}']);
      expect(placeholders(current.actions.strictActive)).toEqual(['{query}']);
      expect(placeholders(current.actions.resultUpdatedStatusSingular)).toEqual(
        ['{query}']
      );
      expect(placeholders(current.actions.resultsUpdatedStatus)).toEqual([
        '{count}',
        '{query}',
      ]);
      expect(placeholders(current.actions.noResultsStatus)).toEqual([
        '{query}',
      ]);
    }

    expect(getSearchDictionary('fr')).toBe(searchTranslations.en);
    expect(getSearchDictionary('id')).toBe(searchTranslations.id);
    expect(getSearchDictionary('cn')).toBe(searchTranslations.cn);
  });

  it('groups quickLinks into 3 compact groups and points to existing MDX files in all locales', () => {
    const groupCounts: Record<SearchLinkGroupKey, number> = {
      start: 0,
      components: 0,
      guides: 0,
    };

    for (const link of searchTranslations.en.quickLinks) {
      groupCounts[link.group] += 1;
      const relativeDocPath = link.path.replace(/^\/docs\//, '');
      for (const locale of ['en', 'id', 'cn'] as const) {
        const mdxPath = path.join(
          DOCS_ROOT,
          'content',
          'docs',
          locale,
          `${relativeDocPath}.mdx`
        );
        expect(fs.existsSync(mdxPath), `${locale}:${link.path}`).toBe(true);
      }
    }

    expect(groupCounts.start).toBeGreaterThan(0);
    expect(groupCounts.start).toBeLessThanOrEqual(3);
    expect(groupCounts.components).toBeGreaterThan(0);
    expect(groupCounts.components).toBeLessThanOrEqual(3);
    expect(groupCounts.guides).toBeGreaterThan(0);
    expect(groupCounts.guides).toBeLessThanOrEqual(3);
  });
});

describe('search-highlight helpers', () => {
  it('strips inline Markdown linearly and preserves snake_case', () => {
    expect(stripInlineMd('`onPressed` [_Required_](/docs) **bold**')).toBe(
      'onPressed Required bold'
    );
    expect(stripInlineMd('Use `components_dir` and foo_bar_baz _a_b_')).toBe(
      'Use components_dir and foo_bar_baz _a_b_'
    );
    expect(stripInlineMd('__strong__ (_italic_)')).toBe('strong (italic)');

    const hostile = '[a]('.repeat(4000);
    stripInlineMd('warmup [x](y)');
    const start = performance.now();
    const result = stripInlineMd(hostile);
    const elapsedMs = performance.now() - start;
    expect(result).toBe(hostile);
    expect(elapsedMs).toBeLessThan(2);
    expect(stripInlineMd('[a'.repeat(500) + ']()')).toContain('a');
    expect(stripInlineMd('_a '.repeat(500))).toContain('_a');

    // Regression: rope flattening in stripEmphasisLinear must stay linear.
    const empStart = performance.now();
    stripInlineMd('_a__ '.repeat(10_000));
    stripInlineMd('a_b_'.repeat(16_000));
    expect(performance.now() - empStart).toBeLessThan(50);
  });

  it('normalizes, merges, caps, and slices surrogate-safe plain-text segments', () => {
    const xss = '<script>alert(1)</script> button';
    expect(sliceHighlightSegments(xss, [{ start: 26, end: 32 }])).toEqual([
      { text: '<script>alert(1)</script> ', highlight: false },
      { text: 'button', highlight: true },
    ]);

    const emoji = 'Hi \u{1F600} button';
    const segs = sliceHighlightSegments(emoji, [
      { start: 4, end: 5 },
      { start: 7, end: 13 },
    ]);
    expect(
      segs.some((s) =>
        /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
          s.text
        )
      )
    ).toBe(false);
    expect(segs.map((s) => s.text).join('')).toBe(emoji);

    const many = Array.from({ length: 80 }, (_, i) => ({
      start: i * 2,
      end: i * 2 + 1,
    }));
    const capped = normalizeSpans('x'.repeat(200), [
      { start: Number.NaN, end: 2 },
      { start: 5, end: 2 },
      ...many,
    ]);
    expect(capped).toHaveLength(MAX_HIGHLIGHT_SPANS);
    expect(
      normalizeSpans('abcdef', [
        { start: -5, end: 2 },
        { start: 2, end: 4 },
        { start: 3, end: 99 },
      ])
    ).toEqual([{ start: 0, end: 6 }]);
  });
});

describe('search-highlight literal matching and hints', () => {
  it('finds literal terms without RegExp, handles Turkish I, remaps tables, and formats hints', () => {
    const text = 'Use a.*b[0](x)+ with width and id';
    const spans = findLiteralTermSpans(text, ['a.*b[0](x)+', 'id']);
    expect(
      sliceHighlightSegments(text, spans)
        .filter((s) => s.highlight)
        .map((s) => s.text)
    ).toEqual(['a.*b[0](x)+', 'id']);

    const turkish = '\u0130stanbul button';
    const tSpans = findLiteralTermSpans(turkish, ['button']);
    expect(turkish.slice(tSpans[0]?.start ?? 0, tSpans[0]?.end ?? 0)).toBe(
      'button'
    );

    const rawRow = '| Prop | Desc |\n| --- | --- |\n| `Button` | Tap action |';
    const remapped = remapSpansForDisplay(rawRow, 'Button', undefined, [
      'button',
    ]);
    expect(remapped).toEqual([{ start: 0, end: 6 }]);
    expect(
      remapSpansForDisplay(
        'Button',
        'Button',
        [{ start: 0, end: 6 }],
        undefined
      )
    ).toEqual([{ start: 0, end: 6 }]);

    expect(getMatchedHintTerm('button', ['button'], 0)).toBeNull();
    expect(getMatchedHintTerm('butotn', ['button'], 5)).toBe('button');
    expect(getMatchedHintTerm('butotn', ['button'], 5, 'button')).toBeNull();
    expect(
      getMatchedHintTerm('butotn', ['button'], 5, '  Button  ')
    ).toBeNull();
    expect(
      getMatchedHintTerm('butotn', ['button', 'dialog'], 5, 'floating button')
    ).toBe('dialog');
    expect(getMatchedHintTerm('tombol', ['button'], 4, null)).toBe('button');
    expect(getMatchedHintTerm('tombol', ['btn'], 4, 'button widget')).toBe(
      'btn'
    );
    expect(getMatchedHintTerm('button', ['button'], 5)).toBeNull();
    expect(getMatchedHintTerm('tap', ['a'.repeat(100)], 4)?.length).toBe(64);
    const emojiHint = getMatchedHintTerm(
      'tap',
      [`${'a'.repeat(63)}\u{1F600}`],
      4
    );
    expect(emojiHint?.length).toBe(63);
    expect(
      normalizeSpans('abcdef', [{ start: 0, end: 3 }], Number.NaN)
    ).toEqual([]);
    expect(
      normalizeSpans('abcdef', [{ start: 0, end: 3 }], Number.POSITIVE_INFINITY)
    ).toEqual([]);
  });
});

const sampleSearchPayload = {
  query: 'butotn',
  correctedQuery: 'button',
  strict: false,
  matchTier: 5 as const,
  suggestion: null,
  results: [
    {
      id: 'p-1',
      url: '/en/docs/components/button',
      type: 'page' as const,
      content: 'Button',
      tier: 5 as const,
      matchedTerms: ['button'],
      matchSpans: [{ start: 0, end: 6 }],
      score: 12.5,
    },
    {
      id: 'r-1',
      url: '/en/docs/components/button#props',
      type: 'text' as const,
      content:
        '| Prop | Type |\n| --- | --- |\n| `onPressed` | `VoidCallback` |',
      table: 't-0',
      tier: 1 as const,
      score: 5,
    },
  ],
};

describe('use-docs-search pure helpers', () => {
  it('builds URLs, cache keys, and validates SearchV2Response with zod/mini', () => {
    expect(buildSearchApiUrl('btn', 'id', 'components', true)).toBe(
      '/api/search?query=btn&locale=id&format=v2&tag=components&strict=1'
    );
    expect(buildSearchCacheKey('btn', 'en', undefined, false)).toBe(
      'en||0|btn'
    );
    expect(parseSearchV2Response(sampleSearchPayload)).toEqual(
      sampleSearchPayload
    );
    expect(parseSearchV2Response({ query: 'x' })).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [
          { ...sampleSearchPayload.results[0], url: 'https://evil.example' },
        ],
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [{ ...sampleSearchPayload.results[0], tier: 8 }],
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [{ ...sampleSearchPayload.results[0], score: Number.NaN }],
      })
    ).toBeNull();
  });
});

describe('use-docs-search zod bounds and cache', () => {
  it('rejects control chars, unsafe paths, and oversized fields in zod/mini', () => {
    const first = sampleSearchPayload.results[0];
    for (const badUrl of [
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r/evil.example',
      '/api',
      '/api/search',
      '/install.sh',
      '/install.ps1',
      '/en/../docs',
      '//evil.example',
      '/en\\docs',
      `/${'a'.repeat(256)}`,
    ]) {
      expect(
        parseSearchV2Response({
          ...sampleSearchPayload,
          results: [{ ...first, url: badUrl }],
        }),
        badUrl
      ).toBeNull();
    }
    expect(
      parseSearchV2Response({ ...sampleSearchPayload, query: 'q'.repeat(401) })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        suggestion: 's'.repeat(401),
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [{ ...first, content: 'x'.repeat(8193) }],
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [{ ...first, matchSpans: [{ start: 5, end: 2 }] }],
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: [
          {
            ...first,
            matchSpans: Array.from({ length: 33 }, () => ({
              start: 0,
              end: 1,
            })),
          },
        ],
      })
    ).toBeNull();
    expect(
      parseSearchV2Response({
        ...sampleSearchPayload,
        results: Array.from({ length: 101 }, () => first),
      })
    ).toBeNull();
  });
});

describe('isSafeHitUrl hardening', () => {
  it('blocks encoded traversal, case-variants of reserved routes, and malformed encoding', () => {
    const first = sampleSearchPayload.results[0];
    expect(isSafeHitUrl('/en/docs/components/button')).toBe(true);
    expect(isSafeHitUrl('/en/docs/components/button?tab=api#props')).toBe(true);
    expect(isSafeHitUrl('/api-reference')).toBe(true);
    for (const unsafeUrl of [
      '/%2e%2e/secret',
      '/en/%2e%2e/secret',
      '/en/..%2fsecret',
      '/API',
      '/API/search',
      '/Install.sh',
      '/Install.ps1',
      '/%61pi/search',
      '/%49nstall.sh',
      '/en/%5csecret',
      '/en/%0asecret',
      '/%2f%2fevil.example',
      '/en//docs',
      '/%E0%A4%A',
      '/en/docs/foo%c2%80bar',
      '/%252e%252e/secret',
      '/en/%252e%252e/secret',
      '/%2561pi/search',
      '/%252f%252fevil.example',
      '/en/%255csecret',
      '/en/docs/foo%250abar',
      '/api%3fx=1',
      '/%25252e%25252e/secret',
    ]) {
      expect(isSafeHitUrl(unsafeUrl), unsafeUrl).toBe(false);
      expect(
        parseSearchV2Response({
          ...sampleSearchPayload,
          results: [{ ...first, url: unsafeUrl }],
        }),
        unsafeUrl
      ).toBeNull();
    }
  });
});

describe('use-docs-search cache and table adaptation', () => {
  it('evicts oldest LRU entry at cap 64 and drops expired TTL entries', () => {
    const cache = new Map<string, SearchCacheEntry>();
    for (let i = 0; i < SEARCH_CACHE_MAX_ENTRIES; i += 1) {
      writeSearchCache(
        cache,
        `k-${i}`,
        { ...sampleSearchPayload, query: `q-${i}` },
        1000
      );
    }
    expect(readSearchCache(cache, 'k-0', 1001)?.query).toBe('q-0');
    writeSearchCache(
      cache,
      'k-64',
      { ...sampleSearchPayload, query: 'q-64' },
      1002
    );
    expect(cache.size).toBe(SEARCH_CACHE_MAX_ENTRIES);
    expect(readSearchCache(cache, 'k-0', 1003)?.query).toBe('q-0');
    expect(readSearchCache(cache, 'k-1', 1003)).toBeUndefined();
    expect(
      readSearchCache(cache, 'k-0', 1000 + SEARCH_CACHE_TTL_MS)
    ).toBeUndefined();
  });

  it('adapts results into Fumadocs table groups without HTML parsing', () => {
    const adapted = toSearchResultData(sampleSearchPayload);
    expect(adapted.data.items).toHaveLength(2);
    expect(adapted.data.items[1]?.type).toBe('table');
    expect(adapted.itemMeta.get('p-1')?.matchedTerms).toEqual(['button']);
    expect(adapted.itemMeta.get('r-1')?.tier).toBe(1);
  });
});
