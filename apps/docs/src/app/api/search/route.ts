import { defaultLocale, locales } from '@/lib/constants/i18n';
import { source } from '@/lib/constants/source';
import { SEARCH_INDEX_TAGS, resolveSearchTag } from '@/lib/helpers/search-tags';
import { searchLocaleIndex } from '@/lib/search/engine';
import {
  buildLocaleSearchIndex,
  type LocaleSearchIndex,
} from '@/lib/search/search-index';
import {
  MAX_QUERY_LENGTH,
  type SearchHitItem,
  type SearchSourcePage,
  type SearchV2Response,
} from '@/lib/search/types';
import type { Locale } from '@/lib/types';
import type { NextRequest } from 'next/server';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_RATE_LIMIT_STORE_ENTRIES = 5_000;

const SUCCESS_HEADERS = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
  'Content-Type': 'application/json',
  'X-Content-Type-Options': 'nosniff',
};

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
  'X-Content-Type-Options': 'nosniff',
};

const searchParamsSchema = z.object({
  query: z
    .string()
    .max(MAX_QUERY_LENGTH, 'Query length exceeds 400 characters')
    .optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  locale: z.enum(locales).optional(),
  tag: z.enum(SEARCH_INDEX_TAGS).optional(),
  mode: z.enum(['full']).optional(),
  format: z.enum(['v2']).optional(),
  strict: z.enum(['0', '1']).optional(),
});

interface SortedSearchResult {
  id: string;
  url: string;
  type: 'page' | 'heading' | 'text';
  content: string;
  breadcrumbs?: readonly string[];
  table?: string;
}

const localeIndexCache = new Map<Locale, LocaleSearchIndex>();

function getLocaleIndex(locale: Locale): LocaleSearchIndex {
  const cached = localeIndexCache.get(locale);
  if (cached !== undefined) {
    return cached;
  }

  const pages: Array<SearchSourcePage> = [];
  for (const page of source.getPages()) {
    const pageLocale = page.locale ?? defaultLocale;
    if (pageLocale !== locale) {
      continue;
    }
    const tag = resolveSearchTag(page.url);
    pages.push({
      url: page.url,
      ...(page.locale !== undefined ? { locale: page.locale } : {}),
      title: page.data.title,
      ...(page.data.description !== undefined
        ? { description: page.data.description }
        : {}),
      ...(tag !== undefined ? { tag } : {}),
      structuredData: page.data.structuredData,
    });
  }

  const index = buildLocaleSearchIndex(locale, pages);
  localeIndexCache.set(locale, index);
  return index;
}

function toSortedResult(hit: SearchHitItem): SortedSearchResult {
  return {
    id: hit.id,
    url: hit.url,
    type: hit.type,
    content: hit.content,
    ...(hit.breadcrumbs !== undefined ? { breadcrumbs: hit.breadcrumbs } : {}),
    ...(hit.table !== undefined ? { table: hit.table } : {}),
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string>
): Promise<Response> {
  return Promise.resolve(Response.json(body, { status, headers }));
}

function emptyV2Response(strict: boolean): SearchV2Response {
  return {
    query: '',
    correctedQuery: null,
    strict,
    matchTier: null,
    suggestion: null,
    results: [],
  };
}

function hasDuplicateParams(searchParams: URLSearchParams): boolean {
  const seen = new Set<string>();
  for (const key of searchParams.keys()) {
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * Extracts client IP from trusted reverse proxy headers or direct socket info.
 * Prioritizes x-real-ip, then x-forwarded-for, capped at 64 characters.
 */
function getClientIp(request: Request | NextRequest): string {
  const directIp =
    'ip' in request && typeof request.ip === 'string' ? request.ip : undefined;
  if (directIp && directIp.trim().length > 0) {
    return directIp.trim().slice(0, 64);
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim().slice(0, 64);
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0];
    if (first && first.trim().length > 0) {
      return first.trim().slice(0, 64);
    }
  }

  return '127.0.0.1';
}

/**
 * Checks in-memory rate limit for a client IP with strictly capped memory usage.
 */
function checkRateLimit(
  ip: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  if (rateLimitStore.size >= MAX_RATE_LIMIT_STORE_ENTRIES) {
    for (const [key, value] of rateLimitStore.entries()) {
      if (now >= value.resetAt) {
        rateLimitStore.delete(key);
      }
    }
    // If still at capacity after pruning expired items, evict oldest entry
    if (rateLimitStore.size >= MAX_RATE_LIMIT_STORE_ENTRIES) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey !== undefined) {
        rateLimitStore.delete(oldestKey);
      }
    }
  }

  const existing = rateLimitStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    rateLimitStore.set(ip, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Search API endpoint backed by the pure-TS per-locale BM25F search engine.
 *
 * Security notes:
 * - Query parameters parsed and strictly validated with Zod (locale enum, caps).
 * - In-memory rate limiting per client IP (60 req / 60 s) with 429 Retry-After.
 * - Memory usage strictly bounded with eviction on store capacity.
 * - Strict query length limit capped at 400 characters (returns 400 on breach).
 * - 400 and 429 responses send Cache-Control: no-store (never s-maxage).
 * - 200 responses preserve Edge CDN cache headers (s-maxage=60) to mitigate DoS.
 * - Raw user queries are never logged; only pre-indexed docs content is served.
 */
export function GET(request: NextRequest): Promise<Response> {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(ip);

  if (!rateLimit.allowed) {
    return jsonResponse({ error: 'Too many requests' }, 429, {
      ...NO_STORE_HEADERS,
      'Retry-After': String(rateLimit.retryAfterSeconds),
    });
  }

  const url = new URL(request.url);
  if (hasDuplicateParams(url.searchParams)) {
    return jsonResponse(
      { error: 'Duplicate query parameter' },
      400,
      NO_STORE_HEADERS
    );
  }

  const rawParams = Object.fromEntries(url.searchParams.entries());
  const parsed = searchParamsSchema.safeParse(rawParams);

  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? 'Invalid query parameters';
    return jsonResponse({ error: message }, 400, NO_STORE_HEADERS);
  }

  const params = parsed.data;
  const locale: Locale = params.locale ?? defaultLocale;
  const strict = params.strict === '1';
  const rawQuery = params.query ?? '';

  if (rawQuery.trim().length === 0) {
    const body = params.format === 'v2' ? emptyV2Response(strict) : [];
    return jsonResponse(body, 200, SUCCESS_HEADERS);
  }

  const index = getLocaleIndex(locale);
  const result = searchLocaleIndex(index, rawQuery, {
    locale,
    strict,
    ...(params.tag !== undefined ? { tag: params.tag } : {}),
    ...(params.limit !== undefined ? { limit: params.limit } : {}),
    ...(params.mode !== undefined ? { mode: params.mode } : {}),
  });

  const body =
    params.format === 'v2' ? result : result.results.map(toSortedResult);

  return jsonResponse(body, 200, SUCCESS_HEADERS);
}
