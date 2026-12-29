import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { searchLocaleIndex } from '@/lib/search/engine';
import { HYBRID_TYPO_POLICY, POLICY_4_8, POLICY_5_9 } from '@/lib/search/types';
import {
  DOCS_ROOT,
  evaluatePolicy,
  evaluateZbBaseline,
  goldenFixture,
  loadRealCorpus,
  uniquePageUrls,
  type GoldenMetrics,
} from './search-eval-helpers';

const { indexes, zbBaseline } = loadRealCorpus();

function fmtPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

function printComparison(
  rows: ReadonlyArray<readonly [string, GoldenMetrics]>,
  failures: ReadonlyArray<string>
): void {
  console.info('\n=== Search Eval Comparison (171 real MDX files) ===');
  console.info(
    'Engine   | CQRR   | MRR@10 | R@5    | nDCG@5 | P@1    | FPRgib | FPRoov | PfP@1  | PfMRR  | p95ms'
  );
  for (const [label, m] of rows) {
    console.info(
      `${label} | ${fmtPct(m.cqrr).padEnd(6)} | ${m.mrr10.toFixed(3).padEnd(6)} | ${fmtPct(m.recall5).padEnd(6)} | ${m.ndcg5.toFixed(3).padEnd(6)} | ${fmtPct(m.p1).padEnd(6)} | ${fmtPct(m.fprGibberish).padEnd(6)} | ${fmtPct(m.fprOov).padEnd(6)} | ${fmtPct(m.prefixP1).padEnd(6)} | ${m.prefixMrr10.toFixed(3).padEnd(6)} | ${m.p95Ms.toFixed(2)}`
    );
  }
  if (failures.length > 0) {
    console.info('Hybrid failures:\n' + failures.join('\n'));
  }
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
  for (const trap of goldenFixture.short_numeric_traps) {
    const res = searchLocaleIndex(enIdx, trap.query, { locale: trap.locale });
    if (trap.expectedUrl !== undefined) {
      expect(uniquePageUrls(res.results)[0]).toBe(trap.expectedUrl);
    }
    if (trap.forbiddenTerms !== undefined) {
      for (const hit of res.results) {
        for (const bad of trap.forbiddenTerms) {
          expect(hit.matchedTerms ?? []).not.toContain(bad);
        }
      }
    }
  }
  for (const [q, slug] of [
    ['table', '/en/docs/components/table'],
    ['tabs', '/en/docs/components/tabs'],
    ['radio', '/en/docs/components/radio'],
    ['radius', '/en/docs/tokens/radius'],
  ] as const) {
    const res = searchLocaleIndex(enIdx, q, { locale: 'en' });
    expect(uniquePageUrls(res.results)[0]).toBe(slug);
    expect(res.correctedQuery).toBeNull();
  }
  const cnIdx = indexes.get('cn')!;
  expect(
    uniquePageUrls(
      searchLocaleIndex(cnIdx, '\u5b89\u88c5', { locale: 'cn' }).results
    )
  ).toContain('/cn/docs/components/toast');
  for (const rec of enIdx.records) {
    expect(rec.displayContent).not.toMatch(/\{:[a-z0-9_-]+\}/i);
  }
  expect(cnIdx.buildTimeMs).toBeLessThan(500);
}

describe('Golden search evaluation suite', () => {
  it(
    'verifies every expected URL exists under content/docs/{en,id,cn}',
    assertAllFixtureUrlsExist
  );

  it('records zbsearch@4.0.4 baseline vs 4/8, 5/9, and hybrid policies', async () => {
    const base = await evaluateZbBaseline(zbBaseline);
    const res48 = evaluatePolicy(indexes, POLICY_4_8);
    const res59 = evaluatePolicy(indexes, POLICY_5_9);
    const resHy = evaluatePolicy(indexes, HYBRID_TYPO_POLICY);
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
    'guards short/numeric/collision traps and prevents cn entity leaks',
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
