import type { SearchIndexTag } from '@/lib/helpers/search-tags';
import type { Locale } from '@/lib/types';
import { getLocaleAliases } from '@/lib/search/aliases';
import { cleanDisplayText, normalizeText } from '@/lib/search/normalize';
import {
  extractSlugTokens,
  isNoTypoToken,
  tokenizeText,
} from '@/lib/search/tokenize';
import type { SearchSourcePage } from '@/lib/search/types';

/** BM25F field indices in canonical order. */
export const FIELD_INDEX = {
  title: 0,
  slug: 1,
  heading: 2,
  description: 3,
  tablePrimary: 4,
  tableSecondary: 5,
  body: 6,
} as const;

export const BM25F_WEIGHTS: readonly number[] = [6, 5, 3, 2.5, 2, 1, 1];
export const BM25F_B: readonly number[] = [0.4, 0.2, 0.5, 0.6, 0.4, 0.7, 0.75];
export const BM25F_K1 = 1.2;
export const MAX_IDF = 5.0;
const FIELD_COUNT = 7;

/** Indexed page metadata. */
export interface IndexedPage {
  readonly pageIdx: number;
  readonly pageId: string;
  readonly url: string;
  readonly leafSlug: string;
  readonly displayTitle: string;
  readonly normalizedTitle: string;
  readonly tag: SearchIndexTag | undefined;
  readonly breadcrumbs: readonly string[] | undefined;
  readonly fieldLengths: readonly number[];
  readonly recordIndices: readonly number[];
  readonly titleRecordIdx: number;
}

/** Indexed record corresponding to a Fumadocs `SortedResult` row. */
export interface IndexedRecord {
  readonly recordIdx: number;
  readonly pageIdx: number;
  readonly id: string;
  readonly url: string;
  readonly type: 'page' | 'heading' | 'text';
  readonly displayContent: string;
  readonly breadcrumbs: readonly string[] | undefined;
  readonly table: string | undefined;
  readonly isTitleOrSlug: boolean;
}

/** Term-to-page posting storing per-field term frequencies and hit records. */
export interface PagePosting {
  readonly pageIdx: number;
  readonly tf: readonly number[];
  readonly hasTitleOrSlug: boolean;
  readonly isStemOnly: boolean;
  readonly recordIndices: readonly number[];
}

/** Vocabulary entry used for exact lookup, prefix search, and fuzzy scans. */
export interface VocabEntry {
  readonly term: string;
  readonly df: number;
  readonly idf: number;
  readonly inTitleOrSlug: boolean;
  readonly inHeadingOrTable: boolean;
  readonly titleWeight: number;
  readonly noTypo: boolean;
  readonly isAliasTrigger: boolean;
  readonly surfaceForm: string;
}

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

interface MutablePosting {
  readonly tf: Array<number>;
  hasTitleOrSlug: boolean;
  hasNonStem: boolean;
  readonly recordSet: Set<number>;
}

interface IndexBuildCtx {
  readonly locale: Locale;
  readonly records: Array<IndexedRecord>;
  readonly postings: Map<string, Map<number, MutablePosting>>;
  readonly slugToPages: Map<string, Array<number>>;
  readonly joinKeyToPages: Map<string, Array<number>>;
}

function getLeafSlug(url: string): string {
  const [pathname = ''] = url.split(/[?#]/, 1);
  const parts = pathname.split('/').filter(Boolean);
  return (parts[parts.length - 1] ?? '').toLowerCase();
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function splitTableRow(raw: string): { primary: string; secondary: string } {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isTableSeparatorLine(l));
  const dataLine =
    lines.length >= 2 ? (lines[lines.length - 1] ?? '') : (lines[0] ?? '');
  const headerLine = lines.length >= 2 ? (lines[0] ?? '') : '';
  const cells = dataLine
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());
  return {
    primary: cells[0] ?? '',
    secondary: [headerLine, ...cells.slice(1)].filter(Boolean).join(' '),
  };
}

function addPosting(
  ctx: IndexBuildCtx,
  term: string,
  pageIdx: number,
  fieldIdx: number,
  recordIdx: number,
  isStem: boolean
): void {
  let perPage = ctx.postings.get(term);
  if (perPage === undefined) {
    perPage = new Map<number, MutablePosting>();
    ctx.postings.set(term, perPage);
  }
  let entry = perPage.get(pageIdx);
  if (entry === undefined) {
    entry = {
      tf: new Array<number>(FIELD_COUNT).fill(0),
      hasTitleOrSlug: false,
      hasNonStem: false,
      recordSet: new Set<number>(),
    };
    perPage.set(pageIdx, entry);
  }
  entry.tf[fieldIdx] = (entry.tf[fieldIdx] ?? 0) + 1;
  if (fieldIdx === FIELD_INDEX.title || fieldIdx === FIELD_INDEX.slug)
    entry.hasTitleOrSlug = true;
  if (!isStem) entry.hasNonStem = true;
  entry.recordSet.add(recordIdx);
}

function indexField(
  ctx: IndexBuildCtx,
  fieldLengths: Array<number>,
  rawText: string,
  pageIdx: number,
  fieldIdx: number,
  recordIdx: number
): void {
  for (const tok of tokenizeText(rawText, ctx.locale)) {
    if (tok.term.length === 0) continue;
    addPosting(ctx, tok.term, pageIdx, fieldIdx, recordIdx, tok.isStem);
    if (!tok.isDerived)
      fieldLengths[fieldIdx] = (fieldLengths[fieldIdx] ?? 0) + 1;
  }
}

function pushPageKey(
  map: Map<string, Array<number>>,
  key: string,
  pageIdx: number
): void {
  const low = key.toLowerCase();
  if (low.length === 0) return;
  let arr = map.get(low);
  if (arr === undefined) {
    arr = [];
    map.set(low, arr);
  }
  if (!arr.includes(pageIdx)) arr.push(pageIdx);
}

function computeIdf(docCount: number, df: number): number {
  return Math.min(
    MAX_IDF,
    Math.max(0.1, Math.log(1 + (docCount - df + 0.5) / (df + 0.5)))
  );
}

function pushRecord(
  ctx: IndexBuildCtx,
  pageRecordIndices: Array<number>,
  rec: Omit<IndexedRecord, 'recordIdx'>
): number {
  const recordIdx = ctx.records.length;
  ctx.records.push({ ...rec, recordIdx });
  pageRecordIndices.push(recordIdx);
  return recordIdx;
}

function indexTitleAndSlug(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  pageId: string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): number {
  const titleText = cleanDisplayText(page.title);
  const titleIdx = pushRecord(ctx, pageRecordIndices, {
    pageIdx,
    id: pageId,
    url: page.url,
    type: 'page',
    displayContent: titleText,
    breadcrumbs: page.breadcrumbs,
    table: undefined,
    isTitleOrSlug: true,
  });
  indexField(
    ctx,
    fieldLengths,
    titleText,
    pageIdx,
    FIELD_INDEX.title,
    titleIdx
  );
  for (const stok of extractSlugTokens(page.url)) {
    addPosting(ctx, stok, pageIdx, FIELD_INDEX.slug, titleIdx, false);
    fieldLengths[FIELD_INDEX.slug] = (fieldLengths[FIELD_INDEX.slug] ?? 0) + 1;
    if (!stok.includes('-') && stok.length >= 6)
      pushPageKey(ctx.joinKeyToPages, stok, pageIdx);
  }
  const joinedTitle = normalizeText(titleText, ctx.locale).replace(
    /[\s_-]+/g,
    ''
  );
  if (joinedTitle.length >= 6)
    pushPageKey(ctx.joinKeyToPages, joinedTitle, pageIdx);
  return titleIdx;
}

function indexPageBody(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  pageId: string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): void {
  let sub = 0;
  const nextId = (): string => `${pageId}#${sub++}`;
  const desc = page.description ? cleanDisplayText(page.description) : '';
  const data = page.structuredData;
  if (
    desc.length > 0 &&
    !data.contents.some((c) => cleanDisplayText(c.content) === desc)
  ) {
    const idx = pushRecord(ctx, pageRecordIndices, {
      pageIdx,
      id: nextId(),
      url: page.url,
      type: 'text',
      displayContent: desc,
      breadcrumbs: page.breadcrumbs,
      table: undefined,
      isTitleOrSlug: false,
    });
    indexField(ctx, fieldLengths, desc, pageIdx, FIELD_INDEX.description, idx);
  }
  for (const h of data.headings) {
    const text = cleanDisplayText(h.content);
    const idx = pushRecord(ctx, pageRecordIndices, {
      pageIdx,
      id: nextId(),
      url: `${page.url}#${h.id}`,
      type: 'heading',
      displayContent: text,
      breadcrumbs: page.breadcrumbs,
      table: undefined,
      isTitleOrSlug: false,
    });
    indexField(ctx, fieldLengths, text, pageIdx, FIELD_INDEX.heading, idx);
  }
  for (const item of data.contents) {
    const text = cleanDisplayText(item.content);
    const idx = pushRecord(ctx, pageRecordIndices, {
      pageIdx,
      id: nextId(),
      url: item.heading ? `${page.url}#${item.heading}` : page.url,
      type: 'text',
      displayContent: text,
      breadcrumbs: page.breadcrumbs,
      table: item.table,
      isTitleOrSlug: false,
    });
    if (item.table !== undefined) {
      const row = splitTableRow(text);
      indexField(
        ctx,
        fieldLengths,
        row.primary,
        pageIdx,
        FIELD_INDEX.tablePrimary,
        idx
      );
      indexField(
        ctx,
        fieldLengths,
        row.secondary,
        pageIdx,
        FIELD_INDEX.tableSecondary,
        idx
      );
    } else {
      indexField(ctx, fieldLengths, text, pageIdx, FIELD_INDEX.body, idx);
    }
  }
}

function finalizeTermEntry(
  term: string,
  docCount: number,
  perPage: Map<number, MutablePosting>
): {
  list: Array<PagePosting>;
  entry: VocabEntry;
} {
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
    if (
      (mp.tf[FIELD_INDEX.heading] ?? 0) +
        (mp.tf[FIELD_INDEX.tablePrimary] ?? 0) >
      0
    )
      inHeadingOrTable = true;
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
  const register = (entry: VocabEntry): void => {
    vocabMap.set(entry.term, entry);
    const len = Array.from(entry.term).length;
    let bucket = vocabByLength.get(len);
    if (bucket === undefined) {
      bucket = [];
      vocabByLength.set(len, bucket);
    }
    bucket.push(entry);
  };
  for (const [term, perPage] of rawPostings.entries()) {
    const finalized = finalizeTermEntry(term, docCount, perPage);
    postings.set(term, finalized.list);
    dfs.push(finalized.list.length);
    register(finalized.entry);
  }
  for (const trigger of getLocaleAliases(locale).keys()) {
    if (trigger.includes(' ') || vocabMap.has(trigger)) continue;
    register({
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

/**
 * Builds an immutable per-locale BM25F inverted index with length-bucketed
 * vocabulary, join keys, and capped IDF for typo-tolerant docs search.
 */
export function buildLocaleSearchIndex(
  locale: Locale,
  sourcePages: ReadonlyArray<SearchSourcePage>
): LocaleSearchIndex {
  const startMs = performance.now();
  const pages: Array<IndexedPage> = [];
  const ctx: IndexBuildCtx = {
    locale,
    records: [],
    postings: new Map<string, Map<number, MutablePosting>>(),
    slugToPages: new Map<string, Array<number>>(),
    joinKeyToPages: new Map<string, Array<number>>(),
  };
  const totals = new Array<number>(FIELD_COUNT).fill(0);
  for (const page of sourcePages) {
    const pageIdx = pages.length;
    const pageId = page.locale ? `${page.locale}:${page.url}` : page.url;
    const fieldLengths = new Array<number>(FIELD_COUNT).fill(0);
    const pageRecordIndices: Array<number> = [];
    const titleRecordIdx = indexTitleAndSlug(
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
    for (let f = 0; f < FIELD_COUNT; f++)
      totals[f] = (totals[f] ?? 0) + (fieldLengths[f] ?? 0);
    const displayTitle = cleanDisplayText(page.title);
    pages.push({
      pageIdx,
      pageId,
      url: page.url,
      leafSlug,
      displayTitle,
      normalizedTitle: normalizeText(displayTitle, locale)
        .replace(/\s+/g, ' ')
        .trim(),
      tag: page.tag,
      breadcrumbs: page.breadcrumbs,
      fieldLengths,
      recordIndices: pageRecordIndices,
      titleRecordIdx,
    });
  }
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
