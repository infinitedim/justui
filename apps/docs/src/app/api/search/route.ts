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

const CANONICAL_LIMIT_RE = /^[1-9]\d{0,2}$/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const IPV6_CHARS_RE = /^[0-9a-fA-F:.]+$/;
const IPV6_GROUP_RE = /^[0-9a-fA-F]{1,4}$/;
const MAX_IP_LENGTH = 45;

const searchParamsSchema = z.strictObject({
  query: z
    .string()
    .max(MAX_QUERY_LENGTH, 'Query length exceeds 400 characters')
    .optional(),
  limit: z
    .string()
    .regex(CANONICAL_LIMIT_RE, 'Invalid limit parameter')
    .transform(Number)
    .refine((value) => value <= 100, 'Limit must be between 1 and 100')
    .optional(),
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

function isValidIpv4(value: string): boolean {
  if (!IPV4_RE.test(value)) return false;
  for (const part of value.split('.')) {
    if (part.length > 1 && part.startsWith('0')) return false;
    if (Number(part) > 255) return false;
  }
  return true;
}

function countIpv6Groups(segment: string, allowIpv4Tail: boolean): number {
  if (segment.length === 0) return 0;
  const parts = segment.split(':');
  let count = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? '';
    if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
      if (!isValidIpv4(part)) return -1;
      count += 2;
      continue;
    }
    if (!IPV6_GROUP_RE.test(part)) return -1;
    count += 1;
  }
  return count;
}

function isValidIp(value: string): boolean {
  if (value.length === 0 || value.length > MAX_IP_LENGTH) return false;
  if (isValidIpv4(value)) return true;
  if (!value.includes(':') || !IPV6_CHARS_RE.test(value)) return false;
  const halves = value.split('::');
  if (halves.length > 2) return false;
  const left = countIpv6Groups(halves[0] ?? '', halves.length === 1);
  if (left < 0) return false;
  if (halves.length === 1) return left === 8;
  const right = countIpv6Groups(halves[1] ?? '', true);
  return right >= 0 && left + right < 8;
}

function parseCandidateIp(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  return isValidIp(trimmed) ? trimmed.toLowerCase() : null;
}

/**
 * Extracts and validates a client IP from hosting-edge headers or socket info.
 * Reverse-proxy headers (`x-real-ip`, `x-forwarded-for`) are only trustworthy
 * behind the hosting edge (Vercel); invalid values fall back to `'unknown'`.
 */
function getClientIp(request: Request | NextRequest): string {
  const directIp =
    'ip' in request && typeof request.ip === 'string' ? request.ip : undefined;
  const fromDirect = parseCandidateIp(directIp);
  if (fromDirect !== null) return fromDirect;

  const fromReal = parseCandidateIp(request.headers.get('x-real-ip'));
  if (fromReal !== null) return fromReal;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded !== null) {
    const fromForwarded = parseCandidateIp(forwarded.split(',')[0]);
    if (fromForwarded !== null) return fromForwarded;
  }

  return 'unknown';
}

function pruneOrEvictRateLimit(now: number): void {
  for (const [key, value] of rateLimitStore.entries()) {
    if (now >= value.resetAt) {
      rateLimitStore.delete(key);
    }
  }
  if (rateLimitStore.size >= MAX_RATE_LIMIT_STORE_ENTRIES) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey !== undefined) {
      rateLimitStore.delete(oldestKey);
    }
  }
}

/**
 * Checks in-memory rate limit for a client IP with bounded LRU eviction.
 */
function checkRateLimit(
  ip: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const existing = rateLimitStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    if (existing !== undefined) {
      rateLimitStore.delete(ip);
    }
    if (rateLimitStore.size >= MAX_RATE_LIMIT_STORE_ENTRIES) {
      pruneOrEvictRateLimit(now);
    }
    rateLimitStore.set(ip, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  // Refresh LRU order so active and blocked clients stay at the MRU end.
  rateLimitStore.delete(ip);
  rateLimitStore.set(ip, existing);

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

function parseSearchRequestUrl(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; response: Promise<Response> } {
  try {
    const url = new URL(rawUrl);
    if (hasDuplicateParams(url.searchParams)) {
      return {
        ok: false,
        response: jsonResponse(
          { error: 'Duplicate query parameter' },
          400,
          NO_STORE_HEADERS
        ),
      };
    }
    return { ok: true, url };
  } catch {
    // Intentional fallback: malformed request URLs return 400 instead of 500.
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Invalid request URL' },
        400,
        NO_STORE_HEADERS
      ),
    };
  }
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

  const urlResult = parseSearchRequestUrl(request.url);
  if (!urlResult.ok) return urlResult.response;
  const rawParams = Object.fromEntries(urlResult.url.searchParams.entries());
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
