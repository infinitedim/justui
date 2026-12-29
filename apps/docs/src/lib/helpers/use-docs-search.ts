'use client';

// Client hook: debounced, abortable, zod/mini-validated fetch client with LRU cache and IME guard.
import { useEffect, useRef, useState } from 'react';
import * as z from 'zod/mini';
import type {
  SearchResult,
  SearchResultItem,
  SearchResultRecord,
  SearchResultTable,
} from 'fumadocs-core/search/client';
import { stripInlineMd } from '@/lib/helpers/search-highlight';
import type { SearchIndexTag } from '@/lib/helpers/search-tags';
import type {
  SearchHighlightSpan,
  SearchMatchTier,
  SearchV2Response,
} from '@/lib/search/types';
import type { Locale } from '@/lib/types';

/** Default debounce delay before sending a `/api/search` request (ms). */
export const SEARCH_DEBOUNCE_MS = 200;
/** Maximum cached query envelopes kept per mounted search dialog. */
export const SEARCH_CACHE_MAX_ENTRIES = 64;
/** Lifetime of cached search responses (ms). */
export const SEARCH_CACHE_TTL_MS = 60_000;

/** Cached `/api/search?format=v2` envelope with expiry timestamp. */
export interface SearchCacheEntry {
  readonly value: SearchV2Response;
  readonly expiresAt: number;
}
/** Sidecar match metadata keyed by hit ID for safe React highlighting. */
export interface SearchHitMeta {
  readonly tier: SearchMatchTier;
  readonly matchedTerms?: readonly string[];
  readonly matchSpans?: readonly SearchHighlightSpan[];
  readonly rawContent: string;
  readonly score: number;
}
/** Options accepted by `useDocsSearch`. */
export interface UseDocsSearchOptions {
  readonly locale: Locale;
  readonly tag?: SearchIndexTag;
  readonly delayMs?: number;
}
/** Return contract exposed by `useDocsSearch`. */
export interface UseDocsSearchReturn {
  readonly search: string;
  readonly setSearch: (value: string) => void;
  readonly strict: boolean;
  readonly setStrict: (value: boolean) => void;
  readonly isComposing: boolean;
  readonly setIsComposing: (value: boolean) => void;
  readonly response: SearchV2Response | undefined;
  readonly data: SearchResult | undefined;
  readonly isLoading: boolean;
  readonly error: Error | undefined;
  readonly itemMeta: ReadonlyMap<string, SearchHitMeta>;
  readonly getItemMeta: (id: string) => SearchHitMeta | undefined;
}

const MAX_QUERY_LEN = 400;
const MAX_URL_LEN = 256;
const EMPTY_META: ReadonlyMap<string, SearchHitMeta> = new Map();

function hasControlChar(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

function isSafeHitUrl(value: string): boolean {
  if (
    value.length === 0 ||
    value.length > MAX_URL_LEN ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasControlChar(value)
  ) {
    return false;
  }
  const [pathname = ''] = value.split(/[?#]/, 1);
  return (
    pathname !== '/api' &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/install.') &&
    !pathname.split('/').includes('..')
  );
}

const strMax = (max: number) => z.string().check(z.maxLength(max));
const SearchMatchTierSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);
const SearchHighlightSpanSchema = z
  .object({
    start: z.number().check(z.int(), z.gte(0)),
    end: z.number().check(z.int(), z.gte(0)),
  })
  .check(z.refine((s) => s.end >= s.start));
const SearchHitItemSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(256)),
  url: z
    .string()
    .check(z.minLength(1), z.maxLength(MAX_URL_LEN), z.refine(isSafeHitUrl)),
  type: z.enum(['page', 'heading', 'text']),
  content: strMax(8192),
  breadcrumbs: z.optional(z.array(strMax(256)).check(z.maxLength(16))),
  table: z.optional(strMax(128)),
  tier: SearchMatchTierSchema,
  matchedTerms: z.optional(z.array(strMax(128)).check(z.maxLength(32))),
  matchSpans: z.optional(
    z.array(SearchHighlightSpanSchema).check(z.maxLength(32))
  ),
  score: z.number().check(z.refine(Number.isFinite)),
});
const SearchV2ResponseSchema = z.object({
  query: strMax(MAX_QUERY_LEN),
  correctedQuery: z.nullable(strMax(MAX_QUERY_LEN)),
  strict: z.boolean(),
  matchTier: z.nullable(SearchMatchTierSchema),
  suggestion: z.nullable(strMax(MAX_QUERY_LEN)),
  results: z.array(SearchHitItemSchema).check(z.maxLength(100)),
});

/** Validates an untrusted JSON payload against the `SearchV2Response` schema. */
export const parseSearchV2Response = (raw: unknown): SearchV2Response | null =>
  SearchV2ResponseSchema.safeParse(raw).data ?? null;

/** Builds a cache key partitioned by locale, tag, strict mode, and query. */
export function buildSearchCacheKey(
  query: string,
  locale: Locale,
  tag: SearchIndexTag | undefined,
  strict: boolean
): string {
  return `${locale}|${tag ?? ''}|${strict ? '1' : '0'}|${query}`;
}

/** Builds the `/api/search?format=v2` request URL with encoded parameters. */
export function buildSearchApiUrl(
  query: string,
  locale: Locale,
  tag: SearchIndexTag | undefined,
  strict: boolean
): string {
  const params = new URLSearchParams({ query, locale, format: 'v2' });
  if (tag !== undefined) params.set('tag', tag);
  if (strict) params.set('strict', '1');
  return `/api/search?${params.toString()}`;
}

/** Reads an unexpired entry from the LRU cache and promotes it to most-recent. */
export function readSearchCache(
  cache: Map<string, SearchCacheEntry>,
  key: string,
  now: number = Date.now()
): SearchV2Response | undefined {
  const entry = cache.get(key);
  if (entry === undefined) return undefined;
  if (now >= entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.value;
}

/** Inserts an entry into the bounded LRU cache, evicting oldest when full. */
export function writeSearchCache(
  cache: Map<string, SearchCacheEntry>,
  key: string,
  value: SearchV2Response,
  now: number = Date.now(),
  maxEntries: number = SEARCH_CACHE_MAX_ENTRIES,
  ttlMs: number = SEARCH_CACHE_TTL_MS
): void {
  if (maxEntries <= 0) return;
  if (cache.has(key)) cache.delete(key);
  else if (cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: now + ttlMs });
}

function parseTableHeader(content: string): {
  columns: number;
  headerText: string | undefined;
} {
  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const split = (s: string) => s.split('|').map(stripInlineMd).filter(Boolean);
  const hasHeader = lines.length >= 2 && /^[|\s:-]+$/.test(lines[1] ?? '');
  const hdr = hasHeader ? split(lines[0] ?? '') : [];
  const row = split(lines.filter((l) => !/^[|\s:-]+$/.test(l)).at(-1) ?? '');
  return {
    columns: Math.max(1, hdr.length, row.length),
    headerText: hdr.length > 0 ? hdr.join(' ') : undefined,
  };
}
const plainRoot = (value: string) => ({
  type: 'root' as const,
  children: [{ type: 'text' as const, value }],
});
/** Adapts `SearchV2Response` into Fumadocs `SearchResult` plus sidecar highlight metadata. */
export function toSearchResultData(response: SearchV2Response): {
  readonly data: SearchResult;
  readonly itemMeta: ReadonlyMap<string, SearchHitMeta>;
} {
  const items: Array<SearchResultItem> = [];
  const tables = new Map<string, SearchResultTable>();
  const itemMeta = new Map<string, SearchHitMeta>();
  for (const hit of response.results) {
    if (hit.type === 'page') tables.clear();
    itemMeta.set(hit.id, {
      tier: hit.tier,
      matchedTerms: hit.matchedTerms,
      matchSpans: hit.matchSpans,
      rawContent: hit.content,
      score: hit.score,
    });
    const record: SearchResultRecord = {
      id: hit.id,
      url: hit.url,
      type: hit.type,
      content: hit.content,
      ...(hit.breadcrumbs ? { breadcrumbs: [...hit.breadcrumbs] } : {}),
      ...(hit.table !== undefined ? { table: hit.table } : {}),
      // Plain-text HAST node only; client never parses HTML or Markdown.
      hastContent: plainRoot(hit.content),
    };
    if (hit.table === undefined) {
      items.push(record);
      continue;
    }
    let tableEntry = tables.get(hit.table);
    if (!tableEntry) {
      const { columns, headerText } = parseTableHeader(hit.content);
      tableEntry = {
        type: 'table',
        id: hit.id,
        columns,
        ...(headerText ? { header: plainRoot(headerText) } : {}),
        rows: [],
      };
      tables.set(hit.table, tableEntry);
      items.push(tableEntry);
    }
    tableEntry.rows.push(record);
  }
  return { data: { query: response.query, items }, itemMeta };
}

interface SearchFetchState {
  readonly settledKey: string;
  readonly response?: SearchV2Response;
  readonly data?: SearchResult;
  readonly itemMeta: ReadonlyMap<string, SearchHitMeta>;
  readonly error?: Error;
}

const INITIAL_STATE: SearchFetchState = {
  settledKey: '',
  itemMeta: EMPTY_META,
};

interface FetchTask {
  url: string;
  key: string;
  signal: AbortSignal;
  cache: Map<string, SearchCacheEntry>;
  onSuccess: (payload: SearchV2Response) => void;
  onError: (message: string) => void;
}
async function runSearchFetch(t: FetchTask): Promise<void> {
  try {
    const res = await fetch(t.url, { signal: t.signal });
    if (!res.ok) return t.onError(`Search request failed (${res.status})`);
    const parsed = parseSearchV2Response(await res.json());
    if (parsed === null) return t.onError('Invalid search response');
    writeSearchCache(t.cache, t.key, parsed);
    t.onSuccess(parsed);
  } catch (err: unknown) {
    if (t.signal.aborted || (err instanceof Error && err.name === 'AbortError'))
      return;
    t.onError(err instanceof Error ? err.message : 'Search failed');
  }
}
function scheduleSearchEffect(
  cache: Map<string, SearchCacheEntry>,
  url: string,
  key: string,
  delayMs: number,
  setState: React.Dispatch<React.SetStateAction<SearchFetchState>>
): () => void {
  let cancelled = false;
  const controller = new AbortController();
  const onSuccess = (response: SearchV2Response): void => {
    if (cancelled) return;
    const { data, itemMeta } = toSearchResultData(response);
    setState({ settledKey: key, response, data, itemMeta });
  };
  const onError = (msg: string): void => {
    if (!cancelled)
      setState({
        settledKey: key,
        itemMeta: EMPTY_META,
        error: new Error(msg),
      });
  };
  const cached = readSearchCache(cache, key);
  const run = (): void => {
    if (cached !== undefined) onSuccess(cached);
    else
      void runSearchFetch({
        url,
        key,
        signal: controller.signal,
        cache,
        onSuccess,
        onError,
      });
  };
  const timer = setTimeout(run, cached !== undefined ? 0 : delayMs);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    controller.abort();
  };
}

/**
 * Queries `/api/search?format=v2` with debouncing, `AbortController`,
 * bounded LRU+TTL caching, `zod/mini` validation, and IME composition guard.
 */
export function useDocsSearch({
  locale,
  tag,
  delayMs = SEARCH_DEBOUNCE_MS,
}: UseDocsSearchOptions): UseDocsSearchReturn {
  const [search, setSearchRaw] = useState('');
  const [strict, setStrict] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [state, setState] = useState<SearchFetchState>(INITIAL_STATE);
  const cacheRef = useRef<Map<string, SearchCacheEntry>>(new Map());
  const trimmed = search.trim().slice(0, MAX_QUERY_LEN);
  const isEmpty = trimmed.length === 0;
  const requestKey = buildSearchCacheKey(trimmed, locale, tag, strict);

  useEffect(() => {
    if (isEmpty || isComposing) return undefined;
    const url = buildSearchApiUrl(trimmed, locale, tag, strict);
    return scheduleSearchEffect(
      cacheRef.current,
      url,
      requestKey,
      delayMs,
      setState
    );
  }, [trimmed, locale, tag, strict, delayMs, isEmpty, isComposing, requestKey]);

  const settled = !isEmpty && !isComposing && state.settledKey === requestKey;
  const isCurrent = settled && state.error === undefined;
  const itemMeta = isCurrent ? state.itemMeta : EMPTY_META;
  return {
    search,
    setSearch: (value: string) => {
      setSearchRaw(value);
      setStrict(false);
    },
    strict,
    setStrict,
    isComposing,
    setIsComposing,
    response: isCurrent ? state.response : undefined,
    data: isCurrent ? state.data : undefined,
    isLoading: !isEmpty && !isComposing && !settled,
    error: settled ? state.error : undefined,
    itemMeta,
    getItemMeta: (id: string) => itemMeta.get(id),
  };
}
