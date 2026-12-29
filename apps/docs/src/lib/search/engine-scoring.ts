import { computeMatchSpans } from '@/lib/search/distance';
import {
  BM25F_B,
  BM25F_K1,
  BM25F_WEIGHTS,
  type LocaleSearchIndex,
  type PagePosting,
} from '@/lib/search/search-index';
import {
  MAX_HIGHLIGHT_SPANS,
  MAX_HITS_PER_PAGE,
  type SearchHitItem,
  type SearchMatchTier,
  type SearchOptions,
} from '@/lib/search/types';

/** Internal expanded query candidate scored against the inverted index. */
export interface CandidateTerm {
  readonly term: string;
  readonly displayTerm: string;
  readonly tier: SearchMatchTier;
  readonly dist: number;
  readonly penalty: number;
  readonly weightScale: number;
  readonly isFuzzy: boolean;
  readonly fromTokenIdx: number;
}

/** Best score contribution recorded for one query token on one page. */
export interface TokenHit {
  tier: SearchMatchTier;
  delta: number;
  displayTerm: string;
  isFuzzy: boolean;
}

/** Per-page match accumulator used during ranking and grouping. */
export interface PageAcc {
  bestTier: SearchMatchTier;
  score: number;
  readonly tokenHits: Map<number, TokenHit>;
  readonly tokens: Set<number>;
  readonly terms: Set<string>;
  readonly recTiers: Map<number, SearchMatchTier>;
  readonly recScores: Map<number, number>;
}

/** Shared context threaded through scoring and matcher helpers. */
export interface SearchCtx {
  readonly index: LocaleSearchIndex;
  readonly pagesAcc: Map<number, PageAcc>;
  readonly tag: SearchOptions['tag'];
  readonly strict: boolean;
}

/** Returns the stronger (numerically lower) of two match tiers. */
export function minTier(
  a: SearchMatchTier,
  b: SearchMatchTier
): SearchMatchTier {
  return a <= b ? a : b;
}

/** Deterministic UTF-16 code-unit string comparator independent of host ICU locale. */
export function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Gets or initializes a page accumulator. */
export function ensureAcc(
  ctx: SearchCtx,
  pageIdx: number,
  tier: SearchMatchTier
): PageAcc {
  let acc = ctx.pagesAcc.get(pageIdx);
  if (acc === undefined) {
    acc = {
      bestTier: tier,
      score: 0,
      tokenHits: new Map<number, TokenHit>(),
      tokens: new Set<number>(),
      terms: new Set<string>(),
      recTiers: new Map<number, SearchMatchTier>(),
      recScores: new Map<number, number>(),
    };
    ctx.pagesAcc.set(pageIdx, acc);
  }
  return acc;
}

/** Retains the single best (lowest tier, highest delta) match per query token. */
export function applyTokenScore(
  acc: PageAcc,
  tokenIdx: number,
  tier: SearchMatchTier,
  delta: number,
  displayTerm: string,
  isFuzzy: boolean
): void {
  const prev = acc.tokenHits.get(tokenIdx);
  if (prev === undefined) {
    acc.tokenHits.set(tokenIdx, { tier, delta, displayTerm, isFuzzy });
    acc.score += delta;
    acc.tokens.add(tokenIdx);
    return;
  }
  if (tier < prev.tier || (tier === prev.tier && delta > prev.delta)) {
    acc.score += delta - prev.delta;
    prev.tier = tier;
    prev.delta = delta;
    prev.displayTerm = displayTerm;
    prev.isFuzzy = isFuzzy;
  }
}

/** Updates a record's best tier and accumulated score. */
export function recordScore(
  acc: PageAcc,
  recIdx: number,
  tier: SearchMatchTier,
  delta: number
): void {
  const prev = acc.recTiers.get(recIdx);
  acc.recTiers.set(recIdx, prev === undefined ? tier : minTier(prev, tier));
  acc.recScores.set(recIdx, (acc.recScores.get(recIdx) ?? 0) + delta);
}

/** Computes a single BM25F score contribution for a term posting. */
export function bm25fDelta(
  index: LocaleSearchIndex,
  posting: PagePosting,
  idf: number,
  scale: number
): number {
  const page = index.pages[posting.pageIdx];
  if (page === undefined) return 0;
  let tfHat = 0;
  for (let f = 0; f < posting.tf.length; f++) {
    const tf = posting.tf[f] ?? 0;
    if (tf === 0) continue;
    const w = BM25F_WEIGHTS[f] ?? 1;
    const b = BM25F_B[f] ?? 0.5;
    const norm =
      1 -
      b +
      (b * (page.fieldLengths[f] ?? 0)) / (index.avgFieldLengths[f] ?? 1);
    tfHat += (w * tf) / norm;
  }
  return idf * (tfHat / (BM25F_K1 + tfHat)) * scale;
}

/** Constructs a non-fuzzy candidate descriptor. */
export function makeCand(
  term: string,
  tier: SearchMatchTier,
  weightScale: number,
  fromTokenIdx: number
): CandidateTerm {
  return {
    term,
    displayTerm: term,
    tier,
    dist: 0,
    penalty: 0,
    weightScale,
    isFuzzy: false,
    fromTokenIdx,
  };
}

/** Applies direct slug-targeted matches (aliases and compound keys). */
export function applySlugs(
  ctx: SearchCtx,
  slugs: ReadonlyArray<string>,
  tier: SearchMatchTier,
  tokenIndices: ReadonlyArray<number>,
  displayTerm: string,
  scale: number
): number {
  let hits = 0;
  for (const slug of slugs) {
    for (const pageIdx of ctx.index.slugToPages.get(slug) ?? []) {
      const page = ctx.index.pages[pageIdx];
      if (
        page === undefined ||
        (ctx.tag !== undefined && page.tag !== ctx.tag)
      ) {
        continue;
      }
      const acc = ensureAcc(ctx, pageIdx, tier);
      acc.bestTier = minTier(acc.bestTier, tier);
      for (const idx of tokenIndices)
        applyTokenScore(acc, idx, tier, 3 * scale, displayTerm, tier >= 5);
      acc.terms.add(displayTerm);
      recordScore(acc, page.titleRecordIdx, tier, 3 * scale);
      hits += 1;
    }
  }
  return hits;
}

/** Applies an inverted-index term posting using capped IDF on fuzzy hits. */
export function applyTerm(
  ctx: SearchCtx,
  cand: CandidateTerm,
  tokenIndices: ReadonlyArray<number> = [cand.fromTokenIdx]
): number {
  const postings = ctx.index.postings.get(cand.term);
  if (postings === undefined) return 0;
  const rawIdf = ctx.index.vocabMap.get(cand.term)?.idf ?? 1;
  const idf = cand.isFuzzy ? Math.min(rawIdf, ctx.index.fuzzyIdfCap) : rawIdf;
  let hits = 0;
  for (const posting of postings) {
    const page = ctx.index.pages[posting.pageIdx];
    if (page === undefined || (ctx.tag !== undefined && page.tag !== ctx.tag)) {
      continue;
    }
    let tier: SearchMatchTier = cand.tier;
    if (tier === 0 && !posting.hasTitleOrSlug) tier = 1;
    // Demote body-only prefix hits below title 1-typo hits when fuzzy matching
    // is active so `tostringasfixed` never shadows `tost -> toast`.
    // In strict mode fuzzy passes are disabled, so keep them at tier 2.
    if (tier === 2 && !posting.hasTitleOrSlug && !ctx.strict) tier = 6;
    if (tier === 5 && !posting.hasTitleOrSlug) tier = 6;
    if (posting.isStemOnly && tier < 1) tier = 1;
    const scale = posting.isStemOnly
      ? cand.weightScale * 0.85
      : cand.weightScale;
    const delta = bm25fDelta(ctx.index, posting, idf, scale);
    const acc = ensureAcc(ctx, posting.pageIdx, tier);
    acc.bestTier = minTier(acc.bestTier, tier);
    for (const idx of tokenIndices)
      applyTokenScore(acc, idx, tier, delta, cand.displayTerm, cand.isFuzzy);
    acc.terms.add(cand.displayTerm);
    for (const r of posting.recordIndices) recordScore(acc, r, tier, delta);
    hits += 1;
  }
  return hits;
}

function buildHit(
  rec: LocaleSearchIndex['records'][number],
  tier: SearchMatchTier,
  terms: ReadonlyArray<string>,
  score: number
): SearchHitItem {
  const cappedTerms = terms.slice(0, MAX_HIGHLIGHT_SPANS);
  return {
    id: rec.id,
    url: rec.url,
    type: rec.type,
    content: rec.displayContent,
    ...(rec.breadcrumbs !== undefined ? { breadcrumbs: rec.breadcrumbs } : {}),
    ...(rec.table !== undefined ? { table: rec.table } : {}),
    tier,
    matchedTerms: cappedTerms,
    matchSpans: computeMatchSpans(rec.displayContent, cappedTerms),
    score: Number(score.toFixed(4)),
  };
}

function compareSubRecord(
  ctx: SearchCtx,
  acc: PageAcc,
  a: readonly [number, SearchMatchTier],
  b: readonly [number, SearchMatchTier]
): number {
  const [ar, at] = a;
  const [br, bt] = b;
  if (at !== bt) return at - bt;
  const sa = acc.recScores.get(ar) ?? 0;
  const sb = acc.recScores.get(br) ?? 0;
  if (Math.abs(sa - sb) > 1e-6) return sb - sa;
  const urlCmp = compareCodeUnits(
    ctx.index.records[ar]?.url ?? '',
    ctx.index.records[br]?.url ?? ''
  );
  return urlCmp !== 0
    ? urlCmp
    : compareCodeUnits(
        ctx.index.records[ar]?.id ?? '',
        ctx.index.records[br]?.id ?? ''
      );
}

function collectPageHits(
  ctx: SearchCtx,
  pageIdx: number,
  acc: PageAcc,
  remaining: number
): Array<SearchHitItem> {
  const page = ctx.index.pages[pageIdx];
  const titleRec =
    page !== undefined ? ctx.index.records[page.titleRecordIdx] : undefined;
  if (page === undefined || titleRec === undefined || remaining <= 0) return [];
  const terms = [...acc.terms];
  const hits: Array<SearchHitItem> = [
    buildHit(titleRec, acc.bestTier, terms, acc.score),
  ];
  const subs = [...acc.recTiers.entries()]
    .filter(([r]) => r !== page.titleRecordIdx)
    .sort((a, b) => compareSubRecord(ctx, acc, a, b))
    .slice(0, Math.min(MAX_HITS_PER_PAGE - 1, remaining - 1));
  for (const [recIdx, tier] of subs) {
    const rec = ctx.index.records[recIdx];
    if (rec !== undefined) {
      hits.push(buildHit(rec, tier, terms, acc.recScores.get(recIdx) ?? 0));
    }
  }
  return hits;
}

/** Groups page hits deterministically with the page row first (max 8 per page). */
export function groupResults(
  ctx: SearchCtx,
  minCoverage: number,
  limit: number
): {
  results: Array<SearchHitItem>;
  bestTier: SearchMatchTier | null;
  topAcc: PageAcc | null;
} {
  const ranked = [...ctx.pagesAcc.entries()]
    .filter(([, a]) => a.tokens.size >= minCoverage)
    .sort(([ai, a], [bi, b]) => {
      if (a.bestTier !== b.bestTier) return a.bestTier - b.bestTier;
      if (Math.abs(a.score - b.score) > 1e-6) return b.score - a.score;
      return compareCodeUnits(
        ctx.index.pages[ai]?.url ?? '',
        ctx.index.pages[bi]?.url ?? ''
      );
    });
  const results: Array<SearchHitItem> = [];
  for (const [pageIdx, acc] of ranked) {
    if (results.length >= limit) break;
    results.push(...collectPageHits(ctx, pageIdx, acc, limit - results.length));
  }
  return {
    results,
    bestTier: ranked[0]?.[1].bestTier ?? null,
    topAcc: ranked[0]?.[1] ?? null,
  };
}
