import { test, expect } from '@playwright/test';
import { fontsReady } from './helpers';

interface ShiftEntry {
  value: number;
  sources: Array<string>;
}

const MAX_CLS = 0.05;

const ROUTES = [
  '/en',
  '/id',
  '/cn',
  '/en/docs/components',
  '/id/docs/components',
  '/cn/docs/components',
  '/en/docs/introduction',
  '/id/docs/introduction',
  '/cn/docs/introduction',
  '/en/docs/components/button',
  '/cn/docs/components/button',
] as const;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const;

test.describe('Initial-load layout stability (CLS)', () => {
  for (const viewport of VIEWPORTS) {
    test(`keeps CLS <= ${MAX_CLS} at ${viewport.width}x${viewport.height}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ viewport });
      try {
        for (const route of ROUTES) {
          const page = await context.newPage();
          try {
            await page.addInitScript(() => {
              const shifts: Array<ShiftEntry> = [];
              Reflect.set(window, '__clsShifts', shifts);
              new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                  if (Reflect.get(entry, 'hadRecentInput') === true) continue;
                  const value = Number(Reflect.get(entry, 'value') ?? 0);
                  const rawSources: Array<{ node?: Node | null }> =
                    Reflect.get(entry, 'sources') ?? [];
                  const sources = rawSources.map((source) => {
                    const node = source.node;
                    if (!(node instanceof Element)) {
                      return node ? node.nodeName : 'null';
                    }
                    const id = node.id ? `#${node.id}` : '';
                    return `${node.tagName.toLowerCase()}${id}`;
                  });
                  shifts.push({ value, sources });
                }
              }).observe({ type: 'layout-shift', buffered: true });
            });

            await page.goto(route, { waitUntil: 'load' });
            await fontsReady(page);
            await page.waitForTimeout(800);

            const shifts = await page.evaluate(
              (): Array<ShiftEntry> => Reflect.get(window, '__clsShifts') ?? []
            );
            const total = shifts.reduce((sum, entry) => sum + entry.value, 0);
            expect(
              total,
              `${route} at ${viewport.width}x${viewport.height}: ${JSON.stringify(shifts)}`
            ).toBeLessThanOrEqual(MAX_CLS);
          } finally {
            await page.close();
          }
        }
      } finally {
        await context.close();
      }
    });
  }
});
