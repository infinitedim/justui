import * as z from 'zod/mini';
import type { SearchV2Response } from '@/lib/search/types';

/** Maximum search query length sent by the client dialog. */
export const MAX_QUERY_LEN = 400;
/** Maximum accepted length for search hit URLs. */
export const MAX_URL_LEN = 256;
/** Maximum accepted UTF-8 byte length for `/api/search?format=v2` bodies. */
export const MAX_RESPONSE_BYTES = 512 * 1024;

function hasControlChar(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

function isUnsafePathname(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return (
    pathname.includes('\\') ||
    pathname.includes('//') ||
    hasControlChar(pathname) ||
    lower === '/api' ||
    lower.startsWith('/api/') ||
    lower.startsWith('/install.') ||
    pathname.split('/').includes('..')
  );
}

/** Validates that a search hit URL is a safe relative docs pathname. */
export function isSafeHitUrl(value: string): boolean {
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
  let current = value.split(/[?#]/, 1)[0] ?? '';
  for (let pass = 0; pass < 3; pass += 1) {
    const [pathOnly = ''] = current.split(/[?#]/, 1);
    if (isUnsafePathname(pathOnly)) return false;
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathOnly);
    } catch {
      // Reject malformed percent-encoding instead of trusting raw text.
      return false;
    }
    if (decoded === pathOnly) return true;
    current = decoded;
  }
  // Fail closed when repeated percent-decoding does not stabilize.
  return false;
}

const strMax = (max: number) => z.string().check(z.maxLength(max));
const SearchMatchTierSchema = z.literal([0, 1, 2, 3, 4, 5, 6, 7]);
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

/** Streams a fetch response body as UTF-8 text while enforcing a strict byte cap. */
export async function readCappedText(res: Response): Promise<string | null> {
  if (res.body === null) {
    const text = await res.text();
    return new TextEncoder().encode(text).byteLength <= MAX_RESPONSE_BYTES
      ? text
      : null;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      return null;
    }
    out += decoder.decode(value, { stream: true });
  }
  return out + decoder.decode();
}
