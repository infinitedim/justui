import { getLocaleAliases } from '@/lib/search/aliases';
import {
  applySplitJoinAndAliases,
  collectFuzzy,
  collectPrefixes,
} from '@/lib/search/engine-matchers';
import {
  applySlugs,
  applyTerm,
  groupResults,
  makeCand,
  recordScore,
  type PageAcc,
  type SearchCtx,
} from '@/lib/search/engine-scoring';
import { sanitizeQuery } from '@/lib/search/normalize';
import type { LocaleSearchIndex } from '@/lib/search/search-index';
import { tokenizeQuery, type AnalyzedToken } from '@/lib/search/tokenize';
import {
  DEFAULT_SEARCH_LIMIT,
  HYBRID_TYPO_POLICY,
  MAX_QUERY_LENGTH,
  MAX_QUERY_TOKENS,
  type SearchOptions,
  type SearchV2Response,
  type TypoLengthPolicy,
} from '@/lib/search/types';

function emptyResponse(query: string, strict: boolean): SearchV2Response {
  return {
    query,
    correctedQuery: null,
    strict,
    matchTier: null,
    suggestion: null,
    results: [],
  };
}

function resolveLimit(rawLimit: number | undefined): number {
  if (rawLimit === undefined || !Number.isFinite(rawLimit)) {
    return DEFAULT_SEARCH_LIMIT;
  }
  return Math.min(100, Math.max(1, Math.trunc(rawLimit)));
}

function applyExactAndPrefixBonuses(ctx: SearchCtx, phraseText: string): void {
  for (const [pageIdx, acc] of ctx.pagesAcc.entries()) {
    const page = ctx.index.pages[pageIdx];
    if (page === undefined) continue;
    const exactMatch =
      page.normalizedTitle === phraseText || page.leafSlug === phraseText;
    if (acc.bestTier === 0 && exactMatch) {
      acc.score += 2.0;
      recordScore(acc, page.titleRecordIdx, 0, 2.0);
    } else if (
      acc.bestTier === 2 &&
      phraseText.length >= 2 &&
      (page.normalizedTitle.startsWith(phraseText) ||
        page.leafSlug.startsWith(phraseText))
    ) {
      acc.score += 0.6;
      recordScore(acc, page.titleRecordIdx, 2, 0.6);
    }
  }
}

function runFuzzyPass(
  ctx: SearchCtx,
  tokens: ReadonlyArray<AnalyzedToken>,
  policy: TypoLengthPolicy
): Map<number, string> {
  const aliases = getLocaleAliases(ctx.index.locale);
  const hasTier0 = [...ctx.pagesAcc.values()].some((a) => a.bestTier === 0);
  const hasStrong = [...ctx.pagesAcc.values()].some(
    (a) => a.bestTier === 0 || a.bestTier === 3 || a.bestTier === 4
  );
  const budget = { evals: 0 };
  const replacements = new Map<number, string>();
  for (let i = 0; i < tokens.length; i++) {
    const qt = tokens[i];
    if (qt === undefined || qt.noTypo || qt.isHan) continue;
    if (hasTier0 && ctx.index.postings.has(qt.term)) continue;
    const isLast = i === tokens.length - 1;
    const cands = collectFuzzy(
      ctx.index,
      qt.term,
      i,
      isLast,
      policy,
      budget,
      !hasStrong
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
      if ((applied > 0 || aliasHits > 0) && !replacements.has(i)) {
        replacements.set(i, cand.displayTerm);
      }
    }
  }
  return replacements;
}

function buildTrustedCorrection(
  index: LocaleSearchIndex,
  tokens: ReadonlyArray<string>,
  replacements: ReadonlyMap<number, string>,
  topAcc: PageAcc | null,
  sanitized: string
): string | null {
  if (replacements.size === 0) return null;
  const aliases = getLocaleAliases(index.locale);
  const trusted: Array<string> = [];
  for (let i = 0; i < tokens.length; i++) {
    const winHit = topAcc?.tokenHits.get(i);
    const replaced =
      winHit !== undefined && winHit.isFuzzy
        ? winHit.displayTerm
        : replacements.get(i);
    if (replaced !== undefined) {
      trusted.push(replaced);
      continue;
    }
    const raw = tokens[i] ?? '';
    if (index.vocabMap.has(raw) || aliases.has(raw)) trusted.push(raw);
  }
  const candidate = trusted.join(' ').trim();
  if (candidate.length === 0) return null;
  return candidate.toLowerCase() !== sanitized.toLowerCase() ? candidate : null;
}

/**
 * Executes a Hybrid Tiered BM25F search against a prebuilt locale index,
 * enforcing work budgets, locale isolation, strict mode, anti-gibberish
 * ratio floors, page grouping, safe highlight spans, and trusted corrections.
 */
export function searchLocaleIndex(
  index: LocaleSearchIndex,
  rawQuery: string,
  options: SearchOptions,
  policy: TypoLengthPolicy = HYBRID_TYPO_POLICY
): SearchV2Response {
  const sanitized = sanitizeQuery(rawQuery, MAX_QUERY_LENGTH);
  const strict = options.strict === true;
  if (sanitized.length === 0 || options.locale !== index.locale) {
    return emptyResponse(sanitized, strict);
  }
  const limit = resolveLimit(options.limit);
  const analyzed = tokenizeQuery(sanitized, index.locale, MAX_QUERY_TOKENS);
  const tokenStrings = analyzed.primaryTokens.map((t) => t.term);
  const ctx: SearchCtx = {
    index,
    pagesAcc: new Map<number, PageAcc>(),
    tag: options.tag,
    strict,
  };
  for (let i = 0; i < analyzed.primaryTokens.length; i++) {
    const qt = analyzed.primaryTokens[i];
    if (qt === undefined) continue;
    applyTerm(ctx, makeCand(qt.term, 0, 1, i));
    if (i === analyzed.primaryTokens.length - 1 && !qt.isHan) {
      for (const pref of collectPrefixes(index, qt.term, i)) {
        applyTerm(ctx, pref);
      }
    }
  }
  applySplitJoinAndAliases(
    ctx,
    tokenStrings,
    analyzed.rawTokens,
    analyzed.phraseText
  );
  applyExactAndPrefixBonuses(ctx, analyzed.phraseText);
  const replacements = strict
    ? new Map<number, string>()
    : runFuzzyPass(ctx, analyzed.primaryTokens, policy);
  const minCoverage =
    tokenStrings.length <= 1 ? 1 : Math.ceil(0.6 * tokenStrings.length);
  const { results, bestTier, topAcc } = groupResults(ctx, minCoverage, limit);
  const corr = buildTrustedCorrection(
    index,
    tokenStrings,
    replacements,
    topAcc,
    sanitized
  );
  return {
    query: sanitized,
    correctedQuery: results.length > 0 && replacements.size > 0 ? corr : null,
    strict,
    matchTier: bestTier,
    suggestion: results.length === 0 && !strict ? corr : null,
    results,
  };
}
