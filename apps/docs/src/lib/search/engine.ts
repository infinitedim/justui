import { getLocaleAliases, lookupAlias } from '@/lib/search/aliases';
import {
  computeMatchSpans,
  damerauLevenshtein,
  prefixDamerauLevenshtein,
  qwertyVisualTieBreakPenalty,
} from '@/lib/search/distance';
import { containsHan, sanitizeQuery } from '@/lib/search/normalize';
import {
  BM25F_B,
  BM25F_K1,
  BM25F_WEIGHTS,
  type LocaleSearchIndex,
  type PagePosting,
  type VocabEntry,
} from '@/lib/search/search-index';
import {
  splitIdentifierTokens,
  tokenizeQuery,
  type AnalyzedToken,
} from '@/lib/search/tokenize';
import {
  DEFAULT_SEARCH_LIMIT,
  HYBRID_TYPO_POLICY,
  MAX_DISTANCE_EVALS,
  MAX_EXPANSIONS_PER_TOKEN,
  MAX_FUZZY_TOKEN_LENGTH,
  MAX_HITS_PER_PAGE,
  MAX_QUERY_LENGTH,
  MAX_QUERY_TOKENS,
  type SearchHitItem,
  type SearchMatchTier,
  type SearchOptions,
  type SearchV2Response,
  type TypoLengthPolicy,
} from '@/lib/search/types';

interface CandidateTerm {
  readonly term: string;
  readonly displayTerm: string;
  readonly tier: SearchMatchTier;
  readonly dist: number;
  readonly penalty: number;
  readonly weightScale: number;
  readonly isFuzzy: boolean;
  readonly fromTokenIdx: number;
}
interface TokenHit {
  tier: SearchMatchTier;
  delta: number;
}
interface PageAcc {
  bestTier: SearchMatchTier;
  score: number;
  readonly tokenHits: Map<number, TokenHit>;
  readonly tokens: Set<number>;
  readonly terms: Set<string>;
  readonly recTiers: Map<number, SearchMatchTier>;
  readonly recScores: Map<number, number>;
}
interface SearchCtx {
  readonly index: LocaleSearchIndex;
  readonly pagesAcc: Map<number, PageAcc>;
  readonly tag: SearchOptions['tag'];
}

const minTier = (a: SearchMatchTier, b: SearchMatchTier): SearchMatchTier =>
  a <= b ? a : b;

function ensureAcc(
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

function applyTokenScore(
  acc: PageAcc,
  tokenIdx: number,
  tier: SearchMatchTier,
  delta: number
): void {
  const prev = acc.tokenHits.get(tokenIdx);
  if (prev === undefined) {
    acc.tokenHits.set(tokenIdx, { tier, delta });
    acc.score += delta;
    acc.tokens.add(tokenIdx);
    return;
  }
  if (tier < prev.tier || (tier === prev.tier && delta > prev.delta)) {
    acc.score += delta - prev.delta;
    prev.tier = tier;
    prev.delta = delta;
  }
}

function recordScore(
  acc: PageAcc,
  recIdx: number,
  tier: SearchMatchTier,
  delta: number
): void {
  const prev = acc.recTiers.get(recIdx);
  acc.recTiers.set(recIdx, prev === undefined ? tier : minTier(prev, tier));
  acc.recScores.set(recIdx, (acc.recScores.get(recIdx) ?? 0) + delta);
}

function bm25fDelta(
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
    tfHat +=
      (w * tf) /
      (1 -
        b +
        (b * (page.fieldLengths[f] ?? 0)) / (index.avgFieldLengths[f] ?? 1));
  }
  return idf * (tfHat / (BM25F_K1 + tfHat)) * scale;
}

function applySlugs(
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
      if (page === undefined || (ctx.tag !== undefined && page.tag !== ctx.tag))
        continue;
      const acc = ensureAcc(ctx, pageIdx, tier);
      acc.bestTier = minTier(acc.bestTier, tier);
      for (const idx of tokenIndices)
        applyTokenScore(acc, idx, tier, 3 * scale);
      acc.terms.add(displayTerm);
      recordScore(acc, page.titleRecordIdx, tier, 3 * scale);
      hits += 1;
    }
  }
  return hits;
}

function applyTerm(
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
    if (page === undefined || (ctx.tag !== undefined && page.tag !== ctx.tag))
      continue;
    let tier: SearchMatchTier = cand.tier;
    if (tier === 0 && !posting.hasTitleOrSlug) tier = 1;
    if (tier === 5 && !posting.hasTitleOrSlug) tier = 6;
    if (posting.isStemOnly && tier < 1) tier = 1;
    const delta = bm25fDelta(
      ctx.index,
      posting,
      idf,
      posting.isStemOnly ? cand.weightScale * 0.85 : cand.weightScale
    );
    const acc = ensureAcc(ctx, posting.pageIdx, tier);
    acc.bestTier = minTier(acc.bestTier, tier);
    for (const idx of tokenIndices) applyTokenScore(acc, idx, tier, delta);
    acc.terms.add(cand.displayTerm);
    for (const r of posting.recordIndices) recordScore(acc, r, tier, delta);
    hits += 1;
  }
  return hits;
}

const makeCand = (
  term: string,
  tier: SearchMatchTier,
  weightScale: number,
  fromTokenIdx: number
): CandidateTerm => ({
  term,
  displayTerm: term,
  tier,
  dist: 0,
  penalty: 0,
  weightScale,
  isFuzzy: false,
  fromTokenIdx,
});

function collectPrefixes(
  index: LocaleSearchIndex,
  prefix: string,
  idx: number
): Array<CandidateTerm> {
  const sorted = index.sortedVocabTerms;
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if ((sorted[mid] ?? '') < prefix) lo = mid + 1;
    else hi = mid;
  }
  const matched: Array<{ entry: VocabEntry; term: string }> = [];
  for (
    let i = lo;
    i < sorted.length && matched.length < MAX_EXPANSIONS_PER_TOKEN * 4;
    i++
  ) {
    const term = sorted[i];
    if (term === undefined || !term.startsWith(prefix)) break;
    const entry = term === prefix ? undefined : index.vocabMap.get(term);
    if (
      entry === undefined ||
      (prefix.length === 1 && !entry.inTitleOrSlug && !entry.inHeadingOrTable)
    )
      continue;
    matched.push({ entry, term });
  }
  matched.sort((a, b) =>
    a.entry.inTitleOrSlug !== b.entry.inTitleOrSlug
      ? a.entry.inTitleOrSlug
        ? -1
        : 1
      : a.entry.titleWeight !== b.entry.titleWeight
        ? b.entry.titleWeight - a.entry.titleWeight
        : a.term.length - b.term.length
  );
  return matched.slice(0, MAX_EXPANSIONS_PER_TOKEN).map((m) => ({
    ...makeCand(m.term, 2, m.entry.inTitleOrSlug ? 0.92 : 0.78, idx),
    displayTerm: m.entry.surfaceForm,
    penalty: m.term.length - prefix.length,
  }));
}

const passesTwoTypoAnchor = (q: string, c: string): boolean =>
  q.charAt(0) === c.charAt(0) ||
  (q.length >= 2 &&
    c.length >= 2 &&
    q.charAt(0) === c.charAt(1) &&
    q.charAt(1) === c.charAt(0));

const maxEditsFor = (
  len: number,
  policy: TypoLengthPolicy,
  allowLen4: boolean
): number =>
  len >= policy.minLen2Typo
    ? 2
    : len >= policy.minLen1Typo
      ? 1
      : policy.allowLen4FallbackOnly && len === 4 && allowLen4
        ? 1
        : 0;

function collectFuzzy(
  index: LocaleSearchIndex,
  queryTerm: string,
  fromTokenIdx: number,
  isLast: boolean,
  policy: TypoLengthPolicy,
  budget: { evals: number },
  allowLen4: boolean
): Array<CandidateTerm> {
  const qLen = Array.from(queryTerm).length;
  const maxDist =
    qLen > MAX_FUZZY_TOKEN_LENGTH || containsHan(queryTerm)
      ? 0
      : maxEditsFor(qLen, policy, allowLen4);
  if (maxDist === 0) return [];
  const out: Array<CandidateTerm> = [];
  const maxLen = qLen + (isLast && qLen >= 5 ? 6 : maxDist);
  for (
    let len = Math.max(4, qLen - maxDist);
    len <= maxLen && budget.evals < MAX_DISTANCE_EVALS;
    len++
  ) {
    for (const entry of index.vocabByLength.get(len) ?? []) {
      if (budget.evals >= MAX_DISTANCE_EVALS) break;
      if (entry.noTypo || entry.term === queryTerm || containsHan(entry.term))
        continue;
      if (len === 4 && queryTerm.charAt(0) !== entry.term.charAt(0)) continue;
      const fullCap = Math.abs(qLen - len) <= maxDist;
      if (
        !fullCap &&
        !(isLast && qLen >= 5 && len > qLen && entry.inTitleOrSlug)
      )
        continue;
      budget.evals += 1;
      const dist = fullCap
        ? damerauLevenshtein(queryTerm, entry.term, maxDist)
        : prefixDamerauLevenshtein(queryTerm, entry.term, 1);
      if (dist === 0 || dist > (fullCap ? maxDist : 1)) continue;
      const ratioCap =
        dist === 2 ? policy.maxTwoTypoRatio : policy.maxEditRatio;
      if (dist / (fullCap ? Math.max(qLen, len) : qLen) > ratioCap) continue;
      if (dist === 2 && !passesTwoTypoAnchor(queryTerm, entry.term)) continue;
      out.push({
        term: entry.term,
        displayTerm: entry.surfaceForm,
        tier: dist === 2 ? 7 : entry.inTitleOrSlug ? 5 : 6,
        dist,
        penalty: qwertyVisualTieBreakPenalty(queryTerm, entry.term),
        weightScale: dist === 1 ? 0.72 : 0.45,
        isFuzzy: true,
        fromTokenIdx,
      });
    }
  }
  out.sort((a, b) =>
    a.dist !== b.dist
      ? a.dist - b.dist
      : a.penalty !== b.penalty
        ? a.penalty - b.penalty
        : a.tier !== b.tier
          ? a.tier - b.tier
          : (index.vocabMap.get(b.term)?.titleWeight ?? 0) -
            (index.vocabMap.get(a.term)?.titleWeight ?? 0)
  );
  return out.slice(0, MAX_EXPANSIONS_PER_TOKEN);
}

function tryJoinKeys(ctx: SearchCtx, raw: string, tokenIdx: number): void {
  const flat = raw.replace(/[-_./:]+/g, '');
  const keys =
    flat.startsWith('just') && flat.length > 6 ? [flat, flat.slice(4)] : [flat];
  for (const key of keys) {
    for (const pageIdx of ctx.index.joinKeyToPages.get(key) ?? []) {
      const page = ctx.index.pages[pageIdx];
      if (page === undefined || (ctx.tag !== undefined && page.tag !== ctx.tag))
        continue;
      const acc = ensureAcc(ctx, pageIdx, 3);
      acc.bestTier = minTier(acc.bestTier, 3);
      applyTokenScore(acc, tokenIdx, 3, 2.6);
      acc.terms.add(page.displayTitle);
      recordScore(acc, page.titleRecordIdx, 3, 2.6);
    }
  }
}

function trySingleSplit(ctx: SearchCtx, token: string, tokenIdx: number): void {
  if (token.length < 6 || containsHan(token) || ctx.index.postings.has(token))
    return;
  for (let s = 2; s <= token.length - 2; s++) {
    const left = token.slice(0, s);
    const right = token.slice(s);
    const lp = ctx.index.postings.get(left);
    const rp = ctx.index.postings.get(right);
    if (lp === undefined || rp === undefined) continue;
    const leftSet = new Set(lp.map((p) => p.pageIdx));
    if (!rp.some((p) => leftSet.has(p.pageIdx))) continue;
    applyTerm(ctx, makeCand(left, 3, 0.78, tokenIdx));
    applyTerm(ctx, makeCand(right, 3, 0.78, tokenIdx));
    return;
  }
}

function tryIdentifierSubwords(
  ctx: SearchCtx,
  rawToken: string,
  tokenIdx: number
): void {
  if (!/[-_./:]/.test(rawToken) && !/[a-z][A-Z]/.test(rawToken)) return;
  const parts = splitIdentifierTokens(rawToken).filter(
    (p) =>
      p.length >= 2 &&
      p !== 'just' &&
      !/[-_./:]/.test(p) &&
      ctx.index.postings.has(p)
  );
  if (parts.length < 2) return;
  const counts = new Map<number, number>();
  for (const part of parts) {
    for (const post of ctx.index.postings.get(part) ?? [])
      counts.set(post.pageIdx, (counts.get(post.pageIdx) ?? 0) + 1);
  }
  const need = Math.min(2, parts.length);
  for (const part of parts) {
    for (const post of ctx.index.postings.get(part) ?? []) {
      if ((counts.get(post.pageIdx) ?? 0) < need) continue;
      const page = ctx.index.pages[post.pageIdx];
      if (page === undefined || (ctx.tag !== undefined && page.tag !== ctx.tag))
        continue;
      const delta = bm25fDelta(
        ctx.index,
        post,
        ctx.index.vocabMap.get(part)?.idf ?? 1,
        0.72
      );
      const acc = ensureAcc(ctx, post.pageIdx, 3);
      acc.bestTier = minTier(acc.bestTier, 3);
      applyTokenScore(acc, tokenIdx, 3, delta);
      acc.terms.add(part);
      for (const r of post.recordIndices) recordScore(acc, r, 3, delta);
    }
  }
}

function applySplitJoinAndAliases(
  ctx: SearchCtx,
  tokens: ReadonlyArray<string>,
  rawTokens: ReadonlyArray<string>,
  phrase: string
): void {
  const allIdx = tokens.map((_, idx) => idx);
  const phraseAlias = lookupAlias(ctx.index.locale, phrase);
  if (phraseAlias !== undefined) {
    applySlugs(ctx, phraseAlias.targetSlugs, 4, allIdx, phrase, 0.85);
    for (const tok of phraseAlias.targetTokens)
      applyTerm(ctx, makeCand(tok, 4, 0.85, 0), allIdx);
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i] ?? '';
    tryJoinKeys(ctx, t, i);
    tryIdentifierSubwords(ctx, rawTokens[i] ?? t, i);
    trySingleSplit(ctx, t, i);
    const next = tokens[i + 1];
    if (next !== undefined) {
      const pair = t + next;
      if (ctx.index.postings.has(pair))
        applyTerm(ctx, makeCand(pair, 3, 0.9, i), [i, i + 1]);
      const pairAlias = lookupAlias(ctx.index.locale, pair);
      if (pairAlias !== undefined)
        applySlugs(ctx, pairAlias.targetSlugs, 4, [i, i + 1], pair, 0.86);
    }
    const tokAlias = lookupAlias(ctx.index.locale, t);
    if (tokAlias !== undefined) {
      applySlugs(ctx, tokAlias.targetSlugs, 4, [i], t, 0.86);
      for (const target of tokAlias.targetTokens)
        applyTerm(ctx, makeCand(target, 4, 0.84, i), [i]);
    }
  }
}

function buildHit(
  rec: LocaleSearchIndex['records'][number],
  tier: SearchMatchTier,
  terms: ReadonlyArray<string>,
  score: number
): SearchHitItem {
  return {
    id: rec.id,
    url: rec.url,
    type: rec.type,
    content: rec.displayContent,
    ...(rec.breadcrumbs !== undefined ? { breadcrumbs: rec.breadcrumbs } : {}),
    ...(rec.table !== undefined ? { table: rec.table } : {}),
    tier,
    matchedTerms: terms,
    matchSpans: computeMatchSpans(rec.displayContent, terms),
    score: Number(score.toFixed(4)),
  };
}

function groupResults(
  ctx: SearchCtx,
  minCoverage: number,
  limit: number
): { results: Array<SearchHitItem>; bestTier: SearchMatchTier | null } {
  const ranked = [...ctx.pagesAcc.entries()]
    .filter(([, a]) => a.tokens.size >= minCoverage)
    .sort(([ai, a], [bi, b]) =>
      a.bestTier !== b.bestTier
        ? a.bestTier - b.bestTier
        : Math.abs(a.score - b.score) > 1e-6
          ? b.score - a.score
          : (ctx.index.pages[ai]?.url ?? '').localeCompare(
              ctx.index.pages[bi]?.url ?? ''
            )
    );
  const results: Array<SearchHitItem> = [];
  for (const [pageIdx, acc] of ranked) {
    if (results.length >= limit) break;
    const page = ctx.index.pages[pageIdx];
    const titleRec =
      page !== undefined ? ctx.index.records[page.titleRecordIdx] : undefined;
    if (page === undefined || titleRec === undefined) continue;
    const terms = [...acc.terms];
    results.push(buildHit(titleRec, acc.bestTier, terms, acc.score));
    const subs = [...acc.recTiers.entries()]
      .filter(([r]) => r !== page.titleRecordIdx)
      .sort(([ar, at], [br, bt]) =>
        at !== bt
          ? at - bt
          : Math.abs(
                (acc.recScores.get(ar) ?? 0) - (acc.recScores.get(br) ?? 0)
              ) > 1e-6
            ? (acc.recScores.get(br) ?? 0) - (acc.recScores.get(ar) ?? 0)
            : (ctx.index.records[ar]?.url ?? '').localeCompare(
                ctx.index.records[br]?.url ?? ''
              )
      )
      .slice(0, MAX_HITS_PER_PAGE - 1);
    for (const [recIdx, tier] of subs) {
      if (results.length >= limit) break;
      const rec = ctx.index.records[recIdx];
      if (rec !== undefined)
        results.push(
          buildHit(rec, tier, terms, acc.recScores.get(recIdx) ?? 0)
        );
    }
  }
  return { results, bestTier: ranked[0]?.[1].bestTier ?? null };
}

function runFuzzyPass(
  ctx: SearchCtx,
  tokens: ReadonlyArray<AnalyzedToken>,
  policy: TypoLengthPolicy
): Map<number, string> {
  const aliases = getLocaleAliases(ctx.index.locale);
  const hasTier0 = [...ctx.pagesAcc.values()].some((a) => a.bestTier === 0);
  const hasExactOrAlias = [...ctx.pagesAcc.values()].some(
    (a) => a.bestTier === 0 || a.bestTier === 3 || a.bestTier === 4
  );
  const budget = { evals: 0 };
  const replacements = new Map<number, string>();
  for (let i = 0; i < tokens.length; i++) {
    const qt = tokens[i];
    if (
      qt === undefined ||
      qt.noTypo ||
      qt.isHan ||
      (hasTier0 && ctx.index.postings.has(qt.term))
    )
      continue;
    const cands = collectFuzzy(
      ctx.index,
      qt.term,
      i,
      i === tokens.length - 1,
      policy,
      budget,
      !hasExactOrAlias
    );
    for (const cand of cands) {
      const applied = applyTerm(ctx, cand);
      const aliasExp = aliases.get(cand.term);
      const aliasHits =
        aliasExp !== undefined
          ? applySlugs(
              ctx,
              aliasExp.targetSlugs,
              cand.tier === 7 ? 7 : 5,
              [i],
              cand.displayTerm,
              cand.weightScale * 0.95
            )
          : 0;
      if ((applied > 0 || aliasHits > 0) && !replacements.has(i))
        replacements.set(i, cand.displayTerm);
    }
  }
  return replacements;
}

/**
 * Executes a Hybrid Tiered BM25F search against a prebuilt locale index,
 * enforcing work budgets, strict mode, anti-gibberish ratio floors, page
 * grouping, safe highlight spans, and transparent correction metadata.
 */
export function searchLocaleIndex(
  index: LocaleSearchIndex,
  rawQuery: string,
  options: SearchOptions,
  policy: TypoLengthPolicy = HYBRID_TYPO_POLICY
): SearchV2Response {
  const sanitized = sanitizeQuery(rawQuery, MAX_QUERY_LENGTH);
  const strict = options.strict === true;
  const limit = Math.min(
    100,
    Math.max(1, options.limit ?? DEFAULT_SEARCH_LIMIT)
  );
  if (sanitized.length === 0) {
    return {
      query: '',
      correctedQuery: null,
      strict,
      matchTier: null,
      suggestion: null,
      results: [],
    };
  }
  const analyzed = tokenizeQuery(sanitized, index.locale, MAX_QUERY_TOKENS);
  const tokenStrings = analyzed.primaryTokens.map((t) => t.term);
  const ctx: SearchCtx = {
    index,
    pagesAcc: new Map<number, PageAcc>(),
    tag: options.tag,
  };
  for (let i = 0; i < analyzed.primaryTokens.length; i++) {
    const qt = analyzed.primaryTokens[i];
    if (qt === undefined) continue;
    applyTerm(ctx, makeCand(qt.term, 0, 1, i));
    if (i === analyzed.primaryTokens.length - 1 && !qt.isHan) {
      for (const pref of collectPrefixes(index, qt.term, i))
        applyTerm(ctx, pref);
    }
  }
  applySplitJoinAndAliases(
    ctx,
    tokenStrings,
    analyzed.rawTokens,
    analyzed.phraseText
  );
  for (const [pageIdx, acc] of ctx.pagesAcc.entries()) {
    const page = index.pages[pageIdx];
    if (
      acc.bestTier === 0 &&
      page !== undefined &&
      (page.normalizedTitle === analyzed.phraseText ||
        page.leafSlug === analyzed.phraseText)
    ) {
      acc.score += 2.0;
      recordScore(acc, page.titleRecordIdx, 0, 2.0);
    }
  }
  const replacements = strict
    ? new Map<number, string>()
    : runFuzzyPass(ctx, analyzed.primaryTokens, policy);
  const minCoverage =
    tokenStrings.length <= 1 ? 1 : Math.ceil(0.6 * tokenStrings.length);
  const { results, bestTier } = groupResults(ctx, minCoverage, limit);
  const rawCorr =
    replacements.size === 0
      ? null
      : tokenStrings
          .map((t, i) => replacements.get(i) ?? t)
          .join(' ')
          .trim();
  const corr =
    rawCorr !== null &&
    rawCorr.length > 0 &&
    rawCorr.toLowerCase() !== sanitized.toLowerCase()
      ? rawCorr
      : null;
  return {
    query: sanitized,
    correctedQuery:
      results.length > 0 && bestTier !== null && bestTier >= 5 ? corr : null,
    strict,
    matchTier: bestTier,
    suggestion: results.length === 0 && !strict ? corr : null,
    results,
  };
}
