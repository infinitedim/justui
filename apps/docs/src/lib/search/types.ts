import type { StructuredData } from 'fumadocs-core/mdx-plugins';
import type { SearchIndexTag } from '@/lib/helpers/search-tags';
import type { Locale } from '@/lib/types';

/** Hard cap on raw incoming search query length (characters). */
export const MAX_QUERY_LENGTH = 400;

/** Maximum unique query tokens evaluated per search request. */
export const MAX_QUERY_TOKENS = 8;

/** Tokens longer than this skip fuzzy edit-distance expansion. */
export const MAX_FUZZY_TOKEN_LENGTH = 32;

/** Maximum candidate term expansions retained per query token. */
export const MAX_EXPANSIONS_PER_TOKEN = 50;

/** Maximum Damerau-Levenshtein evaluations allowed per request. */
export const MAX_DISTANCE_EVALS = 4_000;

/** Maximum merged highlight spans emitted on a single search hit. */
export const MAX_HIGHLIGHT_SPANS = 32;

/** Default maximum total search result rows returned. */
export const DEFAULT_SEARCH_LIMIT = 60;

/** Maximum result rows emitted under a single grouped page. */
export const MAX_HITS_PER_PAGE = 8;

/**
 * Lexicographical match-quality tiers (lower is stronger).
 *
 * - 0: exact whole-token match in page title or URL slug
 * - 1: exact whole-token match in heading, description, table, or body
 * - 2: prefix match (last token)
 * - 3: split, join, or separator normalization match (0 char edits)
 * - 4: curated synonym or bilingual alias match
 * - 5: 1-typo Damerau-Levenshtein match in title or slug
 * - 6: 1-typo Damerau-Levenshtein match in heading, description, table, or body
 * - 7: 2-typo Damerau-Levenshtein match on long non-numeric tokens
 */
export type SearchMatchTier = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * UTF-16 code-unit highlight range within `SearchHitItem.content`.
 *
 * Always sorted, merged, non-overlapping, clamped to `[0, content.length]`,
 * and aligned to Unicode code-point boundaries so surrogate pairs are never
 * split when slicing in React.
 */
export interface SearchHighlightSpan {
  readonly start: number;
  readonly end: number;
}

/**
 * Result item returned by `/api/search` (compatible with Fumadocs `SortedResult`).
 *
 * Security note: `content` is untrusted plain text (never feed into HTML or
 * Markdown parsers such as `dangerouslySetInnerHTML` or `micromark`).
 */
export interface SearchHitItem {
  readonly id: string;
  readonly url: string;
  readonly type: 'page' | 'heading' | 'text';
  readonly content: string;
  readonly breadcrumbs?: readonly string[];
  readonly table?: string;
  readonly tier: SearchMatchTier;
  readonly matchedTerms?: readonly string[];
  readonly matchSpans?: readonly SearchHighlightSpan[];
  readonly score: number;
}

/**
 * Envelope returned by `/api/search?format=v2`.
 *
 * Security note: `query`, `correctedQuery`, and `suggestion` are untrusted
 * plain text; always render them via React text nodes, never raw HTML.
 */
export interface SearchV2Response {
  readonly query: string;
  readonly correctedQuery: string | null;
  readonly strict: boolean;
  readonly matchTier: SearchMatchTier | null;
  readonly suggestion: string | null;
  readonly results: readonly SearchHitItem[];
}

/** Minimal page shape required to build a locale search index. */
export interface SearchSourcePage {
  readonly url: string;
  readonly locale?: string;
  readonly title: string;
  readonly description?: string;
  readonly tag?: SearchIndexTag;
  readonly breadcrumbs?: readonly string[];
  readonly structuredData: StructuredData;
}

/** Runtime options accepted by the pure-TS search engine. */
export interface SearchOptions {
  readonly locale: Locale;
  readonly tag?: SearchIndexTag;
  readonly limit?: number;
  readonly strict?: boolean;
  readonly mode?: 'full';
}

/** Configurable length and ratio policy for fuzzy typo expansion. */
export interface TypoLengthPolicy {
  readonly name: string;
  readonly minLen1Typo: number;
  readonly minLen2Typo: number;
  readonly allowLen4FallbackOnly: boolean;
  readonly maxEditRatio: number;
  readonly maxTwoTypoRatio: number;
}

/** Balanced length policy: len 1-3 exact, len 4 fallback-only, len 5-8 1-typo, len 9+ 2-typo. */
export const HYBRID_TYPO_POLICY: TypoLengthPolicy = {
  name: 'hybrid',
  minLen1Typo: 5,
  minLen2Typo: 9,
  allowLen4FallbackOnly: true,
  maxEditRatio: 0.3,
  maxTwoTypoRatio: 0.25,
};

/** Algolia-style length policy: len 4-7 1-typo, len 8+ 2-typo. */
export const POLICY_4_8: TypoLengthPolicy = {
  name: '4/8',
  minLen1Typo: 4,
  minLen2Typo: 8,
  allowLen4FallbackOnly: false,
  maxEditRatio: 0.3,
  maxTwoTypoRatio: 0.25,
};

/** Meilisearch-style conservative length policy: len 5-8 1-typo, len 9+ 2-typo. */
export const POLICY_5_9: TypoLengthPolicy = {
  name: '5/9',
  minLen1Typo: 5,
  minLen2Typo: 9,
  allowLen4FallbackOnly: false,
  maxEditRatio: 0.3,
  maxTwoTypoRatio: 0.25,
};
