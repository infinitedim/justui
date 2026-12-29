import * as fs from 'node:fs';
import * as path from 'node:path';
import { structure } from 'fumadocs-core/mdx-plugins';
import {
  initAdvancedSearch,
  type AdvancedIndex,
} from 'fumadocs-core/search/server';
import { z } from 'zod';
import {
  resolveSearchTag,
  searchStructureOptions,
} from '@/lib/helpers/search-tags';
import { searchLocaleIndex } from '@/lib/search/engine';
import {
  buildLocaleSearchIndex,
  type LocaleSearchIndex,
} from '@/lib/search/search-index';
import type { SearchSourcePage, TypoLengthPolicy } from '@/lib/search/types';
import type { Locale } from '@/lib/types';
import rawGoldenFixture from './fixtures/search-golden.json';

const localeSchema = z.enum(['en', 'id', 'cn']);

const positiveCaseSchema = z.object({
  id: z.string(),
  locale: localeSchema,
  query: z.string(),
  expectedUrl: z.string(),
});
const trapCaseSchema = z.object({
  id: z.string(),
  locale: localeSchema,
  query: z.string(),
  expectedUrl: z.string().optional(),
  forbiddenTerms: z.array(z.string()).optional(),
});
const negativeCaseSchema = z.object({
  id: z.string(),
  locale: localeSchema,
  query: z.string(),
  kind: z.enum(['gibberish', 'oov']),
});

const goldenFixtureSchema = z.object({
  clean_exact: z.array(positiveCaseSchema),
  one_typo: z.array(positiveCaseSchema),
  two_typo: z.array(positiveCaseSchema),
  split_join: z.array(positiveCaseSchema),
  qwerty_adjacent: z.array(positiveCaseSchema),
  bilingual_id: z.array(positiveCaseSchema),
  cn_hanzi_mixed: z.array(positiveCaseSchema),
  prefix_chains: z.array(positiveCaseSchema),
  short_numeric_traps: z.array(trapCaseSchema),
  negative_controls: z.array(negativeCaseSchema),
});

export type GoldenPositiveCase = z.infer<typeof positiveCaseSchema>;
export type GoldenNegativeCase = z.infer<typeof negativeCaseSchema>;
export type GoldenFixture = z.infer<typeof goldenFixtureSchema>;

export const goldenFixture: GoldenFixture =
  goldenFixtureSchema.parse(rawGoldenFixture);

export interface GoldenMetrics {
  readonly cqrr: number;
  readonly mrr10: number;
  readonly recall5: number;
  readonly ndcg5: number;
  readonly p1: number;
  readonly fprGibberish: number;
  readonly fprOov: number;
  readonly p95Ms: number;
  readonly prefixP1: number;
  readonly prefixMrr10: number;
}

export const DOCS_ROOT = path.resolve(import.meta.dirname, '..');
export const LOCALES: ReadonlyArray<Locale> = ['en', 'id', 'cn'];

function decodeYamlEscapes(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed
      .slice(1, -1)
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
        String.fromCodePoint(Number.parseInt(hex, 16))
      )
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function parseFrontmatter(raw: string): {
  title: string;
  description: string | undefined;
  body: string;
} {
  if (!raw.startsWith('---')) {
    return { title: 'Untitled', description: undefined, body: raw };
  }
  const end = raw.indexOf('\n---', 3);
  if (end === -1) {
    return { title: 'Untitled', description: undefined, body: raw };
  }
  const header = raw.slice(3, end);
  const body = raw.slice(end + 4).replace(/^\r?\n/, '');
  const titleMatch = /^title:\s*(.+)$/m.exec(header);
  const descMatch = /^description:\s*(.+)$/m.exec(header);
  return {
    title: titleMatch?.[1] ? decodeYamlEscapes(titleMatch[1]) : 'Untitled',
    description: descMatch?.[1] ? decodeYamlEscapes(descMatch[1]) : undefined,
    body,
  };
}

function walkMdx(dir: string, out: Array<string>): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMdx(full, out);
    else if (entry.isFile() && entry.name.endsWith('.mdx')) out.push(full);
  }
}

export function loadRealCorpus(): {
  indexes: Map<Locale, LocaleSearchIndex>;
  zbBaseline: ReturnType<typeof initAdvancedSearch>;
} {
  const indexes = new Map<Locale, LocaleSearchIndex>();
  const baselineItems: Array<AdvancedIndex> = [];
  for (const locale of LOCALES) {
    const dir = path.join(DOCS_ROOT, 'content', 'docs', locale);
    const files: Array<string> = [];
    walkMdx(dir, files);
    const pages: Array<SearchSourcePage> = [];
    for (const file of files.sort()) {
      const rel = path
        .relative(dir, file)
        .split(path.sep)
        .join('/')
        .replace(/\.mdx$/, '');
      const url = `/${locale}/docs/${rel}`;
      const fm = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      const sd = structure(fm.body, undefined, searchStructureOptions);
      pages.push({
        url,
        locale,
        title: fm.title,
        ...(fm.description !== undefined
          ? { description: fm.description }
          : {}),
        tag: resolveSearchTag(url),
        structuredData: sd,
      });
      baselineItems.push({
        id: `${locale}:${url}`,
        title: fm.title,
        description: fm.description,
        url,
        locale,
        structuredData: sd,
        ...(resolveSearchTag(url) !== undefined
          ? { tag: resolveSearchTag(url) }
          : {}),
      });
    }
    indexes.set(locale, buildLocaleSearchIndex(locale, pages));
  }
  return {
    indexes,
    zbBaseline: initAdvancedSearch({
      indexes: baselineItems,
      localeFilter: true,
    }),
  };
}

export function uniquePageUrls(
  rows: ReadonlyArray<{ readonly url: string }>
): Array<string> {
  const out: Array<string> = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const [base = ''] = row.url.split('#', 1);
    if (!seen.has(base)) {
      seen.add(base);
      out.push(base);
    }
  }
  return out;
}

function percentile95(samples: ReadonlyArray<number>): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return Number((sorted[idx] ?? 0).toFixed(3));
}

function positiveCases(): {
  clean: ReadonlyArray<GoldenPositiveCase>;
  allPos: ReadonlyArray<GoldenPositiveCase>;
} {
  const clean = goldenFixture.clean_exact;
  const allPos = [
    ...clean,
    ...goldenFixture.one_typo,
    ...goldenFixture.two_typo,
    ...goldenFixture.split_join,
    ...goldenFixture.qwerty_adjacent,
    ...goldenFixture.bilingual_id,
    ...goldenFixture.cn_hanzi_mixed,
  ];
  return { clean, allPos };
}

function measureNegatives(
  indexes: Map<Locale, LocaleSearchIndex>,
  negs: ReadonlyArray<GoldenNegativeCase>,
  policy: TypoLengthPolicy,
  failures: Array<string>
): { fprGibberish: number; fprOov: number } {
  const countKind = (kind: 'gibberish' | 'oov'): number => {
    const items = negs.filter((n) => n.kind === kind);
    let hits = 0;
    for (const n of items) {
      if (
        searchLocaleIndex(
          indexes.get(n.locale)!,
          n.query,
          { locale: n.locale },
          policy
        ).results.length > 0
      ) {
        hits += 1;
        failures.push(`${n.id} | ${n.query} | ${kind.toUpperCase()} HIT`);
      }
    }
    return hits / items.length;
  };
  return { fprGibberish: countKind('gibberish'), fprOov: countKind('oov') };
}

function measurePrefixChains(
  indexes: Map<Locale, LocaleSearchIndex>,
  policy: TypoLengthPolicy
): { prefixP1: number; prefixMrr10: number } {
  let p1 = 0;
  let rrSum = 0;
  for (const tc of goldenFixture.prefix_chains) {
    const res = searchLocaleIndex(
      indexes.get(tc.locale)!,
      tc.query,
      { locale: tc.locale },
      policy
    );
    const rank = uniquePageUrls(res.results).indexOf(tc.expectedUrl) + 1;
    if (rank === 1) p1 += 1;
    if (rank >= 1 && rank <= 10) rrSum += 1 / rank;
  }
  const n = Math.max(1, goldenFixture.prefix_chains.length);
  return { prefixP1: p1 / n, prefixMrr10: rrSum / n };
}

function recordHit(
  rank: number,
  totals: { rr: number; r5: number; ndcg: number; p1: number }
): void {
  if (rank === 1) totals.p1 += 1;
  if (rank >= 1 && rank <= 10) totals.rr += 1 / rank;
  if (rank >= 1 && rank <= 5) {
    totals.r5 += 1;
    totals.ndcg += 1 / Math.log2(rank + 1);
  }
}

export function evaluatePolicy(
  indexes: Map<Locale, LocaleSearchIndex>,
  policy: TypoLengthPolicy
): { metrics: GoldenMetrics; failures: Array<string> } {
  const { clean, allPos } = positiveCases();
  const lat: Array<number> = [];
  const failures: Array<string> = [];
  const t = { rr: 0, r5: 0, ndcg: 0, p1: 0 };
  let cleanMiss = 0;
  for (const tc of allPos) {
    const t0 = performance.now();
    const res = searchLocaleIndex(
      indexes.get(tc.locale)!,
      tc.query,
      { locale: tc.locale },
      policy
    );
    lat.push(performance.now() - t0);
    const urls = uniquePageUrls(res.results);
    const rank = urls.indexOf(tc.expectedUrl) + 1;
    if (clean.includes(tc) && urls[0] !== tc.expectedUrl) {
      cleanMiss += 1;
      failures.push(
        `${tc.id} | ${tc.query} | exp ${tc.expectedUrl} | got ${urls.slice(0, 3).join(',')}`
      );
    }
    recordHit(rank, t);
    if ((rank < 1 || rank > 5) && !clean.includes(tc)) {
      failures.push(
        `${tc.id} | ${tc.query} | exp ${tc.expectedUrl} | got ${urls.slice(0, 3).join(',')} | tier=${res.matchTier}`
      );
    }
  }
  const neg = measureNegatives(
    indexes,
    goldenFixture.negative_controls,
    policy,
    failures
  );
  const pf = measurePrefixChains(indexes, policy);
  return {
    metrics: {
      cqrr: cleanMiss / clean.length,
      mrr10: t.rr / allPos.length,
      recall5: t.r5 / allPos.length,
      ndcg5: t.ndcg / allPos.length,
      p1: t.p1 / allPos.length,
      ...neg,
      ...pf,
      p95Ms: percentile95(lat),
    },
    failures,
  };
}

export async function evaluateZbBaseline(
  zbBaseline: ReturnType<typeof initAdvancedSearch>
): Promise<GoldenMetrics> {
  const { clean, allPos } = positiveCases();
  const negs = goldenFixture.negative_controls;
  let cleanMiss = 0;
  for (const tc of clean) {
    if (
      uniquePageUrls(
        await zbBaseline.search(tc.query, { locale: tc.locale })
      )[0] !== tc.expectedUrl
    )
      cleanMiss += 1;
  }
  const t = { rr: 0, r5: 0, ndcg: 0, p1: 0 };
  const lat: Array<number> = [];
  for (const tc of allPos) {
    const t0 = performance.now();
    const hits = await zbBaseline.search(tc.query, { locale: tc.locale });
    lat.push(performance.now() - t0);
    recordHit(uniquePageUrls(hits).indexOf(tc.expectedUrl) + 1, t);
  }
  let pfP1 = 0;
  let pfRr = 0;
  for (const tc of goldenFixture.prefix_chains) {
    const rank =
      uniquePageUrls(
        await zbBaseline.search(tc.query, { locale: tc.locale })
      ).indexOf(tc.expectedUrl) + 1;
    if (rank === 1) pfP1 += 1;
    if (rank >= 1 && rank <= 10) pfRr += 1 / rank;
  }
  const gibs = negs.filter((n) => n.kind === 'gibberish');
  const oovs = negs.filter((n) => n.kind === 'oov');
  let gibHits = 0;
  let oovHits = 0;
  for (const n of gibs)
    if ((await zbBaseline.search(n.query, { locale: n.locale })).length > 0)
      gibHits += 1;
  for (const n of oovs)
    if ((await zbBaseline.search(n.query, { locale: n.locale })).length > 0)
      oovHits += 1;
  const pfn = Math.max(1, goldenFixture.prefix_chains.length);
  return {
    cqrr: cleanMiss / clean.length,
    mrr10: t.rr / allPos.length,
    recall5: t.r5 / allPos.length,
    ndcg5: t.ndcg / allPos.length,
    p1: t.p1 / allPos.length,
    fprGibberish: gibHits / gibs.length,
    fprOov: oovHits / oovs.length,
    prefixP1: pfP1 / pfn,
    prefixMrr10: pfRr / pfn,
    p95Ms: percentile95(lat),
  };
}
