import type { Locale } from '@/lib/types';
import { getLocaleAliases } from '@/lib/search/aliases';
import {
  BM25F_B,
  BM25F_K1,
  BM25F_WEIGHTS,
  computeIdf,
  FIELD_COUNT,
  FIELD_INDEX,
  getLeafSlug,
  indexPageBody,
  indexTitleAndSlug,
  MAX_IDF,
  pushPageKey,
  type IndexBuildCtx,
  type IndexedPage,
  type IndexedRecord,
  type MutablePosting,
  type PagePosting,
  type VocabEntry,
} from '@/lib/search/index-fields';
import { normalizeQueryText } from '@/lib/search/normalize';
import { isNoTypoToken } from '@/lib/search/tokenize';
import type { SearchSourcePage } from '@/lib/search/types';

export {
  BM25F_B,
  BM25F_K1,
  BM25F_WEIGHTS,
  FIELD_INDEX,
  MAX_IDF,
  type IndexedPage,
  type IndexedRecord,
  type PagePosting,
  type VocabEntry,
};

/** Immutable per-locale inverted index consumed by `searchLocaleIndex()`. */
export interface LocaleSearchIndex {
  readonly locale: Locale;
  readonly docCount: number;
  readonly avgFieldLengths: readonly number[];
  readonly medianDfFloor: number;
  readonly fuzzyIdfCap: number;
  readonly pages: readonly IndexedPage[];
  readonly records: readonly IndexedRecord[];
  readonly postings: ReadonlyMap<string, readonly PagePosting[]>;
  readonly slugToPages: ReadonlyMap<string, readonly number[]>;
  readonly joinKeyToPages: ReadonlyMap<string, readonly number[]>;
  readonly vocabMap: ReadonlyMap<string, VocabEntry>;
  readonly vocabByLength: ReadonlyMap<number, readonly VocabEntry[]>;
  readonly sortedVocabTerms: readonly string[];
  readonly buildTimeMs: number;
}

function finalizeTermEntry(
  term: string,
  docCount: number,
  perPage: Map<number, MutablePosting>
): { list: Array<PagePosting>; entry: VocabEntry } {
  const list: Array<PagePosting> = [];
  let inTitleOrSlug = false;
  let inHeadingOrTable = false;
  let titleWeight = 0;
  for (const [pageIdx, mp] of perPage.entries()) {
    list.push({
      pageIdx,
      tf: mp.tf,
      hasTitleOrSlug: mp.hasTitleOrSlug,
      isStemOnly: !mp.hasNonStem,
      recordIndices: [...mp.recordSet],
    });
    if (mp.hasTitleOrSlug) {
      inTitleOrSlug = true;
      titleWeight += 1;
    }
    const headCount =
      (mp.tf[FIELD_INDEX.heading] ?? 0) +
      (mp.tf[FIELD_INDEX.tablePrimary] ?? 0);
    if (headCount > 0) inHeadingOrTable = true;
  }
  return {
    list,
    entry: {
      term,
      df: list.length,
      idf: computeIdf(docCount, list.length),
      inTitleOrSlug,
      inHeadingOrTable,
      titleWeight,
      noTypo: isNoTypoToken(term),
      isAliasTrigger: false,
      surfaceForm: term,
    },
  };
}

function registerVocabEntry(
  vocabMap: Map<string, VocabEntry>,
  vocabByLength: Map<number, Array<VocabEntry>>,
  entry: VocabEntry
): void {
  vocabMap.set(entry.term, entry);
  const len = Array.from(entry.term).length;
  let bucket = vocabByLength.get(len);
  if (bucket === undefined) {
    bucket = [];
    vocabByLength.set(len, bucket);
  }
  bucket.push(entry);
}

function buildVocab(
  locale: Locale,
  docCount: number,
  rawPostings: Map<string, Map<number, MutablePosting>>
): Pick<
  LocaleSearchIndex,
  | 'postings'
  | 'vocabMap'
  | 'vocabByLength'
  | 'sortedVocabTerms'
  | 'medianDfFloor'
  | 'fuzzyIdfCap'
> {
  const postings = new Map<string, readonly PagePosting[]>();
  const vocabMap = new Map<string, VocabEntry>();
  const vocabByLength = new Map<number, Array<VocabEntry>>();
  const dfs: Array<number> = [];
  for (const [term, perPage] of rawPostings.entries()) {
    const finalized = finalizeTermEntry(term, docCount, perPage);
    postings.set(term, finalized.list);
    dfs.push(finalized.list.length);
    registerVocabEntry(vocabMap, vocabByLength, finalized.entry);
  }
  for (const trigger of getLocaleAliases(locale).keys()) {
    if (trigger.includes(' ') || vocabMap.has(trigger)) continue;
    registerVocabEntry(vocabMap, vocabByLength, {
      term: trigger,
      df: 1,
      idf: computeIdf(docCount, 1),
      inTitleOrSlug: true,
      inHeadingOrTable: false,
      titleWeight: 1,
      noTypo: isNoTypoToken(trigger),
      isAliasTrigger: true,
      surfaceForm: trigger,
    });
  }
  dfs.sort((a, b) => a - b);
  const medianDfFloor = Math.max(
    docCount >= 10 ? 3 : 1,
    dfs[Math.floor(dfs.length / 2)] ?? 1
  );
  return {
    postings,
    vocabMap,
    vocabByLength,
    sortedVocabTerms: [...vocabMap.keys()].sort(),
    medianDfFloor,
    fuzzyIdfCap: computeIdf(docCount, medianDfFloor),
  };
}

function indexSinglePage(
  ctx: IndexBuildCtx,
  locale: Locale,
  page: SearchSourcePage,
  pageIdx: number,
  totals: Array<number>
): IndexedPage {
  const pageId = page.locale ? `${page.locale}:${page.url}` : page.url;
  const fieldLengths = new Array<number>(FIELD_COUNT).fill(0);
  const pageRecordIndices: Array<number> = [];
  const { titleIdx, displayTitle } = indexTitleAndSlug(
    ctx,
    page,
    pageIdx,
    pageId,
    fieldLengths,
    pageRecordIndices
  );
  indexPageBody(ctx, page, pageIdx, pageId, fieldLengths, pageRecordIndices);
  const leafSlug = getLeafSlug(page.url);
  pushPageKey(ctx.slugToPages, leafSlug, pageIdx);
  for (let f = 0; f < FIELD_COUNT; f++) {
    totals[f] = (totals[f] ?? 0) + (fieldLengths[f] ?? 0);
  }
  return {
    pageIdx,
    pageId,
    url: page.url,
    leafSlug,
    displayTitle,
    normalizedTitle: normalizeQueryText(displayTitle, locale)
      .replace(/\s+/g, ' ')
      .trim(),
    tag: page.tag,
    breadcrumbs: page.breadcrumbs,
    fieldLengths,
    recordIndices: pageRecordIndices,
    titleRecordIdx: titleIdx,
  };
}

/**
 * Builds an immutable per-locale BM25F inverted index with length-bucketed
 * vocabulary, join keys, and capped IDF for typo-tolerant docs search.
 */
export function buildLocaleSearchIndex(
  locale: Locale,
  sourcePages: ReadonlyArray<SearchSourcePage>
): LocaleSearchIndex {
  const startMs = performance.now();
  const ctx: IndexBuildCtx = {
    locale,
    records: [],
    postings: new Map<string, Map<number, MutablePosting>>(),
    slugToPages: new Map<string, Array<number>>(),
    joinKeyToPages: new Map<string, Array<number>>(),
  };
  const totals = new Array<number>(FIELD_COUNT).fill(0);
  const pages = sourcePages.map((page, pageIdx) =>
    indexSinglePage(ctx, locale, page, pageIdx, totals)
  );
  const docCount = Math.max(1, pages.length);
  const vocab = buildVocab(locale, docCount, ctx.postings);
  return {
    locale,
    docCount: pages.length,
    avgFieldLengths: totals.map((s) => Math.max(1, s / docCount)),
    pages,
    records: ctx.records,
    slugToPages: ctx.slugToPages,
    joinKeyToPages: ctx.joinKeyToPages,
    ...vocab,
    buildTimeMs: performance.now() - startMs,
  };
}
