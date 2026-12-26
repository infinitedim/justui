import type { StructureOptions } from 'fumadocs-core/mdx-plugins';
import { isLocale } from '@/lib/helpers/i18n';

/** Search scope filter chips shown in the docs search dialog. */
export const SEARCH_TAGS = ['all', 'components', 'guides', 'tokens'] as const;

/** Union of all search scope filter values including `all`. */
export type SearchTag = (typeof SEARCH_TAGS)[number];

/** Search scope tags indexed in the server search database and accepted by `/api/search`. */
export const SEARCH_INDEX_TAGS = ['components', 'guides', 'tokens'] as const;

/** Union of indexable search scope tags (excludes `all`). */
export type SearchIndexTag = Exclude<SearchTag, 'all'>;

function isSearchIndexTag(value: string): value is SearchIndexTag {
  return SEARCH_INDEX_TAGS.some((tag) => tag === value);
}

/**
 * Resolves the search scope tag for a docs URL after stripping query and hash segments.
 * Supports locale-prefixed (`/{locale}/docs/...`) and unprefixed (`/docs/...`) URLs.
 */
export function resolveSearchTag(url: string): SearchIndexTag | undefined {
  const [pathname = ''] = url.split(/[?#]/, 1);
  if (!pathname.startsWith('/')) {
    return undefined;
  }

  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];
  const docsIndex = first !== undefined && isLocale(first) ? 1 : 0;

  if (segments[docsIndex] !== 'docs') {
    return undefined;
  }

  const section = segments[docsIndex + 1];
  return section !== undefined && isSearchIndexTag(section)
    ? section
    : undefined;
}

/**
 * Fumadocs remark-structure options that index prose, blockquotes, Callout body text,
 * and Markdown tables while dropping raw JSX tags and interactive demo components.
 */
export const searchStructureOptions = {
  types: ['heading', 'paragraph', 'blockquote', 'table'],
  filterElement: () => false,
} satisfies StructureOptions;
