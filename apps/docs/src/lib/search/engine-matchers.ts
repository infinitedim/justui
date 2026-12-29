import { lookupAlias } from '@/lib/search/aliases';
import {
  damerauLevenshtein,
  prefixDamerauLevenshtein,
  qwertyVisualTieBreakPenalty,
} from '@/lib/search/distance';
import {
  applySlugs,
  applyTerm,
  bm25fDelta,
  ensureAcc,
  makeCand,
  minTier,
  recordScore,
  type CandidateTerm,
  type SearchCtx,
} from '@/lib/search/engine-scoring';
import { containsHan } from '@/lib/search/normalize';
import type { LocaleSearchIndex, VocabEntry } from '@/lib/search/search-index';
import { splitIdentifierTokens } from '@/lib/search/tokenize';
import {
  MAX_DISTANCE_EVALS,
  MAX_EXPANSIONS_PER_TOKEN,
  MAX_FUZZY_TOKEN_LENGTH,
  type TypoLengthPolicy,
} from '@/lib/search/types';

/** Collects prefix expansions via binary search over sorted vocab terms. */
export function collectPrefixes(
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
    if (entry === undefined) continue;
    if (prefix.length === 1 && !entry.inTitleOrSlug) continue;
    matched.push({ entry, term });
  }
  matched.sort((a, b) => {
    if (a.entry.inTitleOrSlug !== b.entry.inTitleOrSlug) {
      return a.entry.inTitleOrSlug ? -1 : 1;
    }
    if (a.entry.titleWeight !== b.entry.titleWeight) {
      return b.entry.titleWeight - a.entry.titleWeight;
    }
    return a.term.length - b.term.length;
  });
  return matched.slice(0, MAX_EXPANSIONS_PER_TOKEN).map((m) => ({
    ...makeCand(m.term, 2, m.entry.inTitleOrSlug ? 0.92 : 0.78, idx),
    displayTerm: m.entry.surfaceForm,
    penalty: m.term.length - prefix.length,
  }));
}

function passesTwoTypoAnchor(q: string, c: string): boolean {
  if (q.charAt(0) === c.charAt(0)) return true;
  return (
    q.length >= 2 &&
    c.length >= 2 &&
    q.charAt(0) === c.charAt(1) &&
    q.charAt(1) === c.charAt(0)
  );
}

function maxEditsFor(
  len: number,
  policy: TypoLengthPolicy,
  allowLen4: boolean
): number {
  if (len >= policy.minLen2Typo) return 2;
  if (len >= policy.minLen1Typo) return 1;
  return policy.allowLen4FallbackOnly && len === 4 && allowLen4 ? 1 : 0;
}

function evalFuzzyEntry(
  entry: VocabEntry,
  queryTerm: string,
  qLen: number,
  len: number,
  maxDist: number,
  isLast: boolean,
  policy: TypoLengthPolicy,
  fromTokenIdx: number,
  budget: { evals: number }
): CandidateTerm | null {
  if (entry.noTypo || entry.term === queryTerm || containsHan(entry.term)) {
    return null;
  }
  if (len === 4 && queryTerm.charAt(0) !== entry.term.charAt(0)) return null;
  const fullCap = Math.abs(qLen - len) <= maxDist;
  if (!fullCap && !(isLast && qLen >= 5 && len > qLen && entry.inTitleOrSlug)) {
    return null;
  }
  budget.evals += 1;
  const dist = fullCap
    ? damerauLevenshtein(queryTerm, entry.term, maxDist)
    : prefixDamerauLevenshtein(queryTerm, entry.term, 1);
  if (dist === 0 || dist > (fullCap ? maxDist : 1)) return null;
  const ratioCap = dist === 2 ? policy.maxTwoTypoRatio : policy.maxEditRatio;
  if (dist / (fullCap ? Math.max(qLen, len) : qLen) > ratioCap) return null;
  if (dist === 2 && !passesTwoTypoAnchor(queryTerm, entry.term)) return null;
  return {
    term: entry.term,
    displayTerm: entry.surfaceForm,
    tier: dist === 2 ? 7 : entry.inTitleOrSlug ? 5 : 6,
    dist,
    penalty: qwertyVisualTieBreakPenalty(queryTerm, entry.term),
    weightScale: dist === 1 ? 0.72 : 0.45,
    isFuzzy: true,
    fromTokenIdx,
  };
}

/** Collects bounded true Damerau-Levenshtein candidate expansions. */
export function collectFuzzy(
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
      const cand = evalFuzzyEntry(
        entry,
        queryTerm,
        qLen,
        len,
        maxDist,
        isLast,
        policy,
        fromTokenIdx,
        budget
      );
      if (cand !== null) out.push(cand);
    }
  }
  out.sort((a, b) => {
    if (a.dist !== b.dist) return a.dist - b.dist;
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.penalty !== b.penalty) return a.penalty - b.penalty;
    return (
      (index.vocabMap.get(b.term)?.titleWeight ?? 0) -
      (index.vocabMap.get(a.term)?.titleWeight ?? 0)
    );
  });
  return out.slice(0, MAX_EXPANSIONS_PER_TOKEN);
}

function tryJoinKeys(ctx: SearchCtx, raw: string, tokenIdx: number): void {
  const flat = raw.replace(/[-_./:]+/g, '');
  const keys =
    flat.startsWith('just') && flat.length > 6 ? [flat, flat.slice(4)] : [flat];
  for (const key of keys) {
    for (const pageIdx of ctx.index.joinKeyToPages.get(key) ?? []) {
      const page = ctx.index.pages[pageIdx];
      if (
        page === undefined ||
        (ctx.tag !== undefined && page.tag !== ctx.tag)
      ) {
        continue;
      }
      const acc = ensureAcc(ctx, pageIdx, 3);
      acc.bestTier = minTier(acc.bestTier, 3);
      acc.terms.add(page.displayTitle);
      const prev = acc.tokenHits.get(tokenIdx);
      if (
        prev === undefined ||
        3 < prev.tier ||
        (3 === prev.tier && 2.6 > prev.delta)
      ) {
        acc.score += prev === undefined ? 2.6 : 2.6 - prev.delta;
        acc.tokenHits.set(tokenIdx, {
          tier: 3,
          delta: 2.6,
          displayTerm: page.displayTitle,
          isFuzzy: false,
        });
        acc.tokens.add(tokenIdx);
      }
      recordScore(acc, page.titleRecordIdx, 3, 2.6);
    }
  }
}

function trySingleSplit(ctx: SearchCtx, token: string, tokenIdx: number): void {
  if (token.length < 6 || containsHan(token) || ctx.index.postings.has(token)) {
    return;
  }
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
  const parts = splitIdentifierTokens(rawToken)
    .filter(
      (p) =>
        p.length >= 2 &&
        p !== 'just' &&
        !/[-_./:]/.test(p) &&
        ctx.index.postings.has(p)
    )
    .slice(0, MAX_EXPANSIONS_PER_TOKEN);
  if (parts.length < 2) return;
  const counts = new Map<number, number>();
  for (const part of parts) {
    for (const post of ctx.index.postings.get(part) ?? []) {
      counts.set(post.pageIdx, (counts.get(post.pageIdx) ?? 0) + 1);
    }
  }
  const need = Math.min(2, parts.length);
  for (const part of parts) {
    for (const post of ctx.index.postings.get(part) ?? []) {
      if ((counts.get(post.pageIdx) ?? 0) < need) continue;
      const page = ctx.index.pages[post.pageIdx];
      if (
        page === undefined ||
        (ctx.tag !== undefined && page.tag !== ctx.tag)
      ) {
        continue;
      }
      const delta = bm25fDelta(
        ctx.index,
        post,
        ctx.index.vocabMap.get(part)?.idf ?? 1,
        0.72
      );
      const acc = ensureAcc(ctx, post.pageIdx, 3);
      acc.bestTier = minTier(acc.bestTier, 3);
      const prev = acc.tokenHits.get(tokenIdx);
      if (
        prev === undefined ||
        3 < prev.tier ||
        (3 === prev.tier && delta > prev.delta)
      ) {
        acc.score += prev === undefined ? delta : delta - prev.delta;
        acc.tokenHits.set(tokenIdx, {
          tier: 3,
          delta,
          displayTerm: part,
          isFuzzy: false,
        });
        acc.tokens.add(tokenIdx);
      }
      acc.terms.add(part);
      for (const r of post.recordIndices) recordScore(acc, r, 3, delta);
    }
  }
}

/** Applies phrase/token aliases, compound join keys, splits, and identifier subwords. */
export function applySplitJoinAndAliases(
  ctx: SearchCtx,
  tokens: ReadonlyArray<string>,
  rawTokens: ReadonlyArray<string>,
  phrase: string
): void {
  const allIdx = tokens.map((_, idx) => idx);
  const phraseAlias = lookupAlias(ctx.index.locale, phrase);
  if (phraseAlias !== undefined) {
    applySlugs(ctx, phraseAlias.targetSlugs, 4, allIdx, phrase, 0.85);
    for (const tok of phraseAlias.targetTokens) {
      applyTerm(ctx, makeCand(tok, 4, 0.85, 0), allIdx);
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i] ?? '';
    tryJoinKeys(ctx, t, i);
    tryIdentifierSubwords(ctx, rawTokens[i] ?? t, i);
    trySingleSplit(ctx, t, i);
    const next = tokens[i + 1];
    if (next !== undefined) {
      const pair = t + next;
      if (ctx.index.postings.has(pair)) {
        applyTerm(ctx, makeCand(pair, 3, 0.9, i), [i, i + 1]);
      }
      const pairAlias = lookupAlias(ctx.index.locale, pair);
      if (pairAlias !== undefined) {
        applySlugs(ctx, pairAlias.targetSlugs, 4, [i, i + 1], pair, 0.86);
      }
    }
    const tokAlias = lookupAlias(ctx.index.locale, t);
    if (tokAlias !== undefined) {
      applySlugs(ctx, tokAlias.targetSlugs, 4, [i], t, 0.86);
      for (const target of tokAlias.targetTokens) {
        applyTerm(ctx, makeCand(target, 4, 0.84, i), [i]);
      }
    }
  }
}
