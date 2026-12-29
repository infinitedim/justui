import * as fs from 'node:fs';
import * as path from 'node:path';
import { structure } from 'fumadocs-core/mdx-plugins';
import {
  initAdvancedSearch,
  type AdvancedIndex,
} from 'fumadocs-core/search/server';
import { describe, expect, it } from 'vitest';
import {
  resolveSearchTag,
  searchStructureOptions,
} from '@/lib/helpers/search-tags';
import { searchLocaleIndex } from '@/lib/search/engine';
import {
  buildLocaleSearchIndex,
  type LocaleSearchIndex,
} from '@/lib/search/search-index';
import {
  HYBRID_TYPO_POLICY,
  POLICY_4_8,
  POLICY_5_9,
  type SearchSourcePage,
  type TypoLengthPolicy,
} from '@/lib/search/types';
import type { Locale } from '@/lib/types';
import goldenFixture from './fixtures/search-golden.json';

interface GoldenPositiveCase {
  readonly id: string;
  readonly locale: Locale;
  readonly query: string;
  readonly expectedUrl: string;
}

interface GoldenTrapCase {
  readonly id: string;
  readonly locale: Locale;
  readonly query: string;
  readonly expectedUrl?: string;
  readonly forbiddenTerms?: ReadonlyArray<string>;
}

interface GoldenNegativeCase {
  readonly id: string;
  readonly locale: Locale;
  readonly query: string;
  readonly kind: 'gibberish' | 'oov';
}

interface GoldenMetrics {
  readonly cqrr: number;
  readonly mrr10: number;
  readonly recall5: number;
  readonly ndcg5: number;
  readonly p1: number;
  readonly fprGibberish: number;
  readonly fprOov: number;
  readonly p95Ms: number;
}

const DOCS_ROOT = path.resolve(import.meta.dirname, '..');
const LOCALES: ReadonlyArray<Locale> = ['en', 'id', 'cn'];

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

function loadCorpus(): Map<Locale, Array<SearchSourcePage>> {
  const byLocale = new Map<Locale, Array<SearchSourcePage>>();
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
      const raw = fs.readFileSync(file, 'utf8');
      const fm = parseFrontmatter(raw);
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
    }
    byLocale.set(locale, pages);
  }
  return byLocale;
}

const corpus = loadCorpus();
const indexes = new Map<Locale, LocaleSearchIndex>();
for (const locale of LOCALES) {
  indexes.set(locale, buildLocaleSearchIndex(locale, corpus.get(locale) ?? []));
}

const baselineItems: Array<AdvancedIndex> = [];
for (const locale of LOCALES) {
  for (const p of corpus.get(locale) ?? []) {
    baselineItems.push({
      id: `${locale}:${p.url}`,
      title: p.title,
      description: p.description,
      url: p.url,
      locale,
      structuredData: p.structuredData,
      ...(p.tag !== undefined ? { tag: p.tag } : {}),
    });
  }
}
const zbBaseline = initAdvancedSearch({
  indexes: baselineItems,
  localeFilter: true,
});

function uniquePageUrls(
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

function measureNegatives(
  negs: ReadonlyArray<GoldenNegativeCase>,
  policy: TypoLengthPolicy,
  failures: Array<string>
): { fprGibberish: number; fprOov: number } {
  const gibs = negs.filter((n) => n.kind === 'gibberish');
  const oovs = negs.filter((n) => n.kind === 'oov');
  let gibHits = 0;
  for (const n of gibs) {
    const res = searchLocaleIndex(
      indexes.get(n.locale)!,
      n.query,
      { locale: n.locale },
      policy
    );
    if (res.results.length > 0) {
      gibHits += 1;
      failures.push(
        `${n.id} | ${n.query} | GIB HIT: ${uniquePageUrls(res.results).slice(0, 2).join(',')}`
      );
    }
  }
  let oovHits = 0;
  for (const n of oovs) {
    const res = searchLocaleIndex(
      indexes.get(n.locale)!,
      n.query,
      { locale: n.locale },
      policy
    );
    if (res.results.length > 0) {
      oovHits += 1;
      failures.push(
        `${n.id} | ${n.query} | OOV HIT: ${uniquePageUrls(res.results).slice(0, 2).join(',')}`
      );
    }
  }
  return { fprGibberish: gibHits / gibs.length, fprOov: oovHits / oovs.length };
}

function evaluatePolicy(policy: TypoLengthPolicy): {
  metrics: GoldenMetrics;
  failures: Array<string>;
} {
  const clean = goldenFixture.clean_exact as Array<GoldenPositiveCase>;
  const allPos = [
    ...clean,
    ...(goldenFixture.one_typo as Array<GoldenPositiveCase>),
    ...(goldenFixture.two_typo as Array<GoldenPositiveCase>),
    ...(goldenFixture.split_join as Array<GoldenPositiveCase>),
    ...(goldenFixture.qwerty_adjacent as Array<GoldenPositiveCase>),
    ...(goldenFixture.bilingual_id as Array<GoldenPositiveCase>),
    ...(goldenFixture.cn_hanzi_mixed as Array<GoldenPositiveCase>),
  ];
  const latencies: Array<number> = [];
  const failures: Array<string> = [];
  let cleanMiss = 0;
  let rrSum = 0;
  let r5Hits = 0;
  let ndcgSum = 0;
  let p1Hits = 0;
  for (const tc of allPos) {
    const t0 = performance.now();
    const res = searchLocaleIndex(
      indexes.get(tc.locale)!,
      tc.query,
      { locale: tc.locale },
      policy
    );
    latencies.push(performance.now() - t0);
    const urls = uniquePageUrls(res.results);
    const rank = urls.indexOf(tc.expectedUrl) + 1;
    if (clean.includes(tc) && urls[0] !== tc.expectedUrl) {
      cleanMiss += 1;
      failures.push(
        `${tc.id} | ${tc.query} | exp ${tc.expectedUrl} | got ${urls.slice(0, 3).join(',')}`
      );
    }
    if (rank === 1) p1Hits += 1;
    if (rank >= 1 && rank <= 10) rrSum += 1 / rank;
    if (rank >= 1 && rank <= 5) {
      r5Hits += 1;
      ndcgSum += 1 / Math.log2(rank + 1);
    } else if (!clean.includes(tc)) {
      failures.push(
        `${tc.id} | ${tc.query} | exp ${tc.expectedUrl} | got ${urls.slice(0, 3).join(',')} | tier=${res.matchTier}`
      );
    }
  }
  const neg = measureNegatives(
    goldenFixture.negative_controls as Array<GoldenNegativeCase>,
    policy,
    failures
  );
  return {
    metrics: {
      cqrr: cleanMiss / clean.length,
      mrr10: rrSum / allPos.length,
      recall5: r5Hits / allPos.length,
      ndcg5: ndcgSum / allPos.length,
      p1: p1Hits / allPos.length,
      ...neg,
      p95Ms: percentile95(latencies),
    },
    failures,
  };
}

async function evaluateZbBaseline(): Promise<GoldenMetrics> {
  const clean = goldenFixture.clean_exact as Array<GoldenPositiveCase>;
  const allPos = [
    ...clean,
    ...(goldenFixture.one_typo as Array<GoldenPositiveCase>),
    ...(goldenFixture.two_typo as Array<GoldenPositiveCase>),
    ...(goldenFixture.split_join as Array<GoldenPositiveCase>),
    ...(goldenFixture.qwerty_adjacent as Array<GoldenPositiveCase>),
    ...(goldenFixture.bilingual_id as Array<GoldenPositiveCase>),
    ...(goldenFixture.cn_hanzi_mixed as Array<GoldenPositiveCase>),
  ];
  const negs = goldenFixture.negative_controls as Array<GoldenNegativeCase>;
  let cleanMiss = 0;
  for (const tc of clean) {
    const hits = await zbBaseline.search(tc.query, { locale: tc.locale });
    if (uniquePageUrls(hits)[0] !== tc.expectedUrl) cleanMiss += 1;
  }
  let rrSum = 0;
  let r5 = 0;
  let ndcg = 0;
  let p1 = 0;
  const lat: Array<number> = [];
  for (const tc of allPos) {
    const t0 = performance.now();
    const hits = await zbBaseline.search(tc.query, { locale: tc.locale });
    lat.push(performance.now() - t0);
    const urls = uniquePageUrls(hits);
    const rank = urls.indexOf(tc.expectedUrl) + 1;
    if (rank === 1) p1 += 1;
    if (rank >= 1 && rank <= 10) rrSum += 1 / rank;
    if (rank >= 1 && rank <= 5) {
      r5 += 1;
      ndcg += 1 / Math.log2(rank + 1);
    }
  }
  const gibs = negs.filter((n) => n.kind === 'gibberish');
  const oovs = negs.filter((n) => n.kind === 'oov');
  let gibHits = 0;
  for (const n of gibs) {
    if ((await zbBaseline.search(n.query, { locale: n.locale })).length > 0)
      gibHits += 1;
  }
  let oovHits = 0;
  for (const n of oovs) {
    if ((await zbBaseline.search(n.query, { locale: n.locale })).length > 0)
      oovHits += 1;
  }
  return {
    cqrr: cleanMiss / clean.length,
    mrr10: rrSum / allPos.length,
    recall5: r5 / allPos.length,
    ndcg5: ndcg / allPos.length,
    p1: p1 / allPos.length,
    fprGibberish: gibHits / gibs.length,
    fprOov: oovHits / oovs.length,
    p95Ms: percentile95(lat),
  };
}

function fmtPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

function printComparison(
  rows: ReadonlyArray<readonly [string, GoldenMetrics]>,
  failures: ReadonlyArray<string>
): void {
  console.info('\n=== Search Eval Comparison (171 real MDX files) ===');
  console.info(
    'Engine   | CQRR   | MRR@10 | R@5    | nDCG@5 | P@1    | FPRgib | FPRoov | p95ms'
  );
  for (const [label, m] of rows) {
    console.info(
      `${label} | ${fmtPct(m.cqrr).padEnd(6)} | ${m.mrr10.toFixed(3).padEnd(6)} | ${fmtPct(m.recall5).padEnd(6)} | ${m.ndcg5.toFixed(3).padEnd(6)} | ${fmtPct(m.p1).padEnd(6)} | ${fmtPct(m.fprGibberish).padEnd(6)} | ${fmtPct(m.fprOov).padEnd(6)} | ${m.p95Ms.toFixed(2)}`
    );
  }
  if (failures.length > 0)
    console.info('Hybrid failures:\n' + failures.join('\n'));
}

function assertAllFixtureUrlsExist(): void {
  const groups = [
    goldenFixture.clean_exact,
    goldenFixture.one_typo,
    goldenFixture.two_typo,
    goldenFixture.split_join,
    goldenFixture.qwerty_adjacent,
    goldenFixture.bilingual_id,
    goldenFixture.cn_hanzi_mixed,
    goldenFixture.prefix_chains,
  ];
  for (const group of groups) {
    for (const tc of group) {
      const rel = tc.expectedUrl.replace(/^\/(en|id|cn)\/docs\//, '');
      const full = path.join(
        DOCS_ROOT,
        'content',
        'docs',
        tc.locale,
        `${rel}.mdx`
      );
      expect(fs.existsSync(full), `Missing MDX for ${tc.id}: ${full}`).toBe(
        true
      );
    }
  }
}

function assertTrapsAndHygiene(): void {
  const enIdx = indexes.get('en')!;
  for (const trap of goldenFixture.short_numeric_traps as Array<GoldenTrapCase>) {
    const res = searchLocaleIndex(enIdx, trap.query, { locale: trap.locale });
    if (trap.expectedUrl !== undefined)
      expect(uniquePageUrls(res.results)[0]).toBe(trap.expectedUrl);
    if (trap.forbiddenTerms !== undefined) {
      for (const hit of res.results) {
        for (const bad of trap.forbiddenTerms)
          expect(hit.matchedTerms ?? []).not.toContain(bad);
      }
    }
  }
  const cnIdx = indexes.get('cn')!;
  const toastHits = searchLocaleIndex(cnIdx, '\u5b89\u88c5', { locale: 'cn' });
  expect(uniquePageUrls(toastHits.results)).toContain(
    '/cn/docs/components/toast'
  );
  for (const rec of enIdx.records)
    expect(rec.displayContent).not.toMatch(/\{:[a-z0-9_-]+\}/i);
  expect(cnIdx.buildTimeMs).toBeLessThan(500);
}

describe('Golden search evaluation suite', () => {
  it(
    'verifies every expected URL exists under content/docs/{en,id,cn}',
    assertAllFixtureUrlsExist
  );

  it('records zbsearch@4.0.4 baseline vs 4/8, 5/9, and hybrid policies', async () => {
    const base = await evaluateZbBaseline();
    const res48 = evaluatePolicy(POLICY_4_8);
    const res59 = evaluatePolicy(POLICY_5_9);
    const resHy = evaluatePolicy(HYBRID_TYPO_POLICY);
    printComparison(
      [
        ['zbsearch', base],
        ['4/8     ', res48.metrics],
        ['5/9     ', res59.metrics],
        ['hybrid  ', resHy.metrics],
      ],
      resHy.failures
    );
    expect(resHy.metrics.cqrr).toBe(0);
    expect(resHy.metrics.fprGibberish).toBe(0);
    expect(resHy.metrics.fprOov).toBeLessThanOrEqual(0.05);
    expect(resHy.metrics.mrr10).toBeGreaterThanOrEqual(0.85);
    expect(resHy.metrics.recall5).toBeGreaterThanOrEqual(0.9);
    expect(resHy.metrics.ndcg5).toBeGreaterThanOrEqual(0.85);
    expect(resHy.metrics.p1).toBeGreaterThanOrEqual(0.85);
    expect(resHy.metrics.p95Ms).toBeLessThanOrEqual(10);
  });

  it(
    'guards short/numeric precision traps and prevents cn entity leaks',
    assertTrapsAndHygiene
  );

  it('completes adversarial 400-char query within 25ms', () => {
    const storm = Array.from({ length: 40 }, (_, i) => `zzzz${i}qxx`)
      .join(' ')
      .slice(0, 400);
    const t0 = performance.now();
    const res = searchLocaleIndex(indexes.get('en')!, storm, { locale: 'en' });
    expect(res.results.length).toBe(0);
    expect(performance.now() - t0).toBeLessThanOrEqual(25);
  });
});
