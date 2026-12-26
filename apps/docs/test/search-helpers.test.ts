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
