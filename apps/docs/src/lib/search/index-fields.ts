import type { SearchIndexTag } from '@/lib/helpers/search-tags';
import type { Locale } from '@/lib/types';
import { cleanDisplayText, normalizeQueryText } from '@/lib/search/normalize';
import { extractSlugTokens, tokenizeText } from '@/lib/search/tokenize';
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

/** Per-field BM25F boost weights aligned to `FIELD_INDEX`. */
export const BM25F_WEIGHTS: readonly number[] = [6, 5, 3, 2.5, 2, 1, 1];

/** Per-field BM25F length-normalization factors (`b`) aligned to `FIELD_INDEX`. */
export const BM25F_B: readonly number[] = [0.4, 0.2, 0.5, 0.6, 0.4, 0.7, 0.75];

/** BM25F term-frequency saturation parameter (`k1`). */
export const BM25F_K1 = 1.2;

/** Upper cap on computed inverse document frequency (prevents rare-term spikes). */
export const MAX_IDF = 5.0;

/** Total number of BM25F fields indexed per page. */
export const FIELD_COUNT = 7;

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

/** Mutable per-page posting accumulator during index construction. */
export interface MutablePosting {
  readonly tf: Array<number>;
  hasTitleOrSlug: boolean;
  hasNonStem: boolean;
  readonly recordSet: Set<number>;
}

/** Shared mutable build context passed between index builder helpers. */
export interface IndexBuildCtx {
  readonly locale: Locale;
  readonly records: Array<IndexedRecord>;
  readonly postings: Map<string, Map<number, MutablePosting>>;
  readonly slugToPages: Map<string, Array<number>>;
  readonly joinKeyToPages: Map<string, Array<number>>;
}

/** Extracts the lowercased last path segment of a docs URL. */
export function getLeafSlug(url: string): string {
  const [pathname = ''] = url.split(/[?#]/, 1);
  const parts = pathname.split('/').filter(Boolean);
  return (parts[parts.length - 1] ?? '').toLowerCase();
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

/** Splits a Markdown table row into primary (first cell) and secondary text. */
export function splitTableRow(raw: string): {
  primary: string;
  secondary: string;
} {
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

/** Computes capped smoothed IDF for a document frequency. */
export function computeIdf(docCount: number, df: number): number {
  const raw = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
  return Math.min(MAX_IDF, Math.max(0.1, raw));
}

/** Appends a page index to a lowercased key bucket without duplicates. */
export function pushPageKey(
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
  if (fieldIdx === FIELD_INDEX.title || fieldIdx === FIELD_INDEX.slug) {
    entry.hasTitleOrSlug = true;
  }
  if (!isStem) entry.hasNonStem = true;
  entry.recordSet.add(recordIdx);
}

function indexField(
  ctx: IndexBuildCtx,
  fieldLengths: Array<number>,
  cleanText: string,
  pageIdx: number,
  fieldIdx: number,
  recordIdx: number
): void {
  for (const tok of tokenizeText(cleanText, ctx.locale)) {
    if (tok.term.length === 0) continue;
    addPosting(ctx, tok.term, pageIdx, fieldIdx, recordIdx, tok.isStem);
    if (!tok.isDerived) {
      fieldLengths[fieldIdx] = (fieldLengths[fieldIdx] ?? 0) + 1;
    }
  }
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

/** Indexes a page's title, URL slug tokens, and compound join keys. */
export function indexTitleAndSlug(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  pageId: string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): { titleIdx: number; displayTitle: string } {
  const displayTitle = cleanDisplayText(page.title);
  const titleIdx = pushRecord(ctx, pageRecordIndices, {
    pageIdx,
    id: pageId,
    url: page.url,
    type: 'page',
    displayContent: displayTitle,
    breadcrumbs: page.breadcrumbs,
    table: undefined,
    isTitleOrSlug: true,
  });
  indexField(
    ctx,
    fieldLengths,
    displayTitle,
    pageIdx,
    FIELD_INDEX.title,
    titleIdx
  );
  const slugTokens = extractSlugTokens(page.url);
  for (const stok of slugTokens) {
    addPosting(ctx, stok, pageIdx, FIELD_INDEX.slug, titleIdx, false);
    if (!stok.includes('-') && stok.length >= 6) {
      pushPageKey(ctx.joinKeyToPages, stok, pageIdx);
    }
  }
  const leaf = getLeafSlug(page.url);
  const baseCount = Math.max(1, leaf.split('-').filter(Boolean).length);
  fieldLengths[FIELD_INDEX.slug] =
    (fieldLengths[FIELD_INDEX.slug] ?? 0) + baseCount;
  const joinedTitle = normalizeQueryText(displayTitle, ctx.locale).replace(
    /[\s_-]+/g,
    ''
  );
  if (joinedTitle.length >= 6)
    pushPageKey(ctx.joinKeyToPages, joinedTitle, pageIdx);
  return { titleIdx, displayTitle };
}

function indexDescription(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  nextId: () => string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): void {
  const desc = page.description ? cleanDisplayText(page.description) : '';
  if (desc.length === 0) return;
  if (
    page.structuredData.contents.some(
      (c) => cleanDisplayText(c.content) === desc
    )
  ) {
    return;
  }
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

function indexContents(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  nextId: () => string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): void {
  for (const item of page.structuredData.contents) {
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

/** Indexes a page's description, headings, prose, and Markdown table rows. */
export function indexPageBody(
  ctx: IndexBuildCtx,
  page: SearchSourcePage,
  pageIdx: number,
  pageId: string,
  fieldLengths: Array<number>,
  pageRecordIndices: Array<number>
): void {
  let sub = 0;
  const nextId = (): string => `${pageId}#${sub++}`;
  indexDescription(ctx, page, pageIdx, nextId, fieldLengths, pageRecordIndices);
  for (const h of page.structuredData.headings) {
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
  indexContents(ctx, page, pageIdx, nextId, fieldLengths, pageRecordIndices);
}
