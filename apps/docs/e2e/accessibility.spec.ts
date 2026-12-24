import { expect, test, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import {
  PRESETS,
  THEMES,
  flutterSettled,
  fontsReady,
  hasFlutterBundle,
  visitAs,
} from './helpers';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const WCAG_DOCS_AAA = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
  'wcag2aaa',
];

/**
 * The components page is long and loads its live parts near the viewport,
 * so not every part is live at once. Each runner is brought to the middle
 * of the screen, its parts go live, and axe scans it with the Flutter DOM.
 */
async function runnerViolations(page: Page): Promise<Array<unknown>> {
  const violations: Array<unknown> = [];
  const runners = page.locator('section[aria-labelledby^="runner-"]');
  const count = await runners.count();
  for (let index = 0; index < count; index++) {
    const runner = runners.nth(index);
    await runner.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    const parts = runner.locator('[data-live-part]');
    for (const part of await parts.all()) {
      await expect(part).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
    }
    const id = await runner.getAttribute('aria-labelledby');
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA)
      .include(`section[aria-labelledby="${id ?? ''}"]`)
      .analyze();
    violations.push(...results.violations);
  }
  return violations;
}

test.describe('Accessibility (WCAG AA Compliance)', () => {
  const routes = [
    { path: '/en', status: 200, reportOnly: true },
    { path: '/id', status: 200, reportOnly: true },
    { path: '/en/docs/components', status: 200, reportOnly: false },
    { path: '/id/docs/components', status: 200, reportOnly: false },
    { path: '/en/buton', status: 404, reportOnly: true },
  ];

  for (const { path, status, reportOnly } of routes) {
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        const check = reportOnly ? 'reports' : 'gates';
        test(
          `${check} WCAG AA on ${path} (${preset}, ${theme})`,
          { tag: '@flutter' },
          async ({ page }, testInfo) => {
            await visitAs(page, preset, theme);
            const response = await page.goto(path);
            expect(response?.status()).toBe(status);
            await fontsReady(page);
            // Live Flutter parts load near the viewport, so scroll each runner
            // into view on pages that render PartsIndex before axe scans it.
            const hasPartsIndex =
              path.endsWith('/docs/components') ||
              path === '/en' ||
              path === '/id';
            let runnerIssues: Array<unknown> = [];
            if (hasPartsIndex && hasFlutterBundle()) {
              test.slow();
              runnerIssues = await runnerViolations(page);
            } else {
              await flutterSettled(page);
            }
            const results = await new AxeBuilder({ page })
              .withTags(WCAG_AA)
              .analyze();
            const violations = [...runnerIssues, ...results.violations];
            if (reportOnly) {
              await testInfo.attach('WCAG AA violations', {
                body: JSON.stringify(violations, null, 2),
                contentType: 'application/json',
              });
            } else {
              expect(violations).toEqual([]);
            }
          }
        );
      }
    }
  }

  test('keyboard navigation and focus management on search dialog', async ({
    page,
  }) => {
    await page.goto('/en');
    await page.keyboard.press('Control+k');
    const searchDialog = page.getByRole('dialog');
    await expect(searchDialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(searchDialog).not.toBeVisible();
  });
});

test.describe('Accessibility (Docs WCAG 2.2 AA & AAA Compliance)', () => {
  const docsRoutes = [
    '/en/docs/introduction',
    '/id/docs/introduction',
    '/en/docs/theming',
    '/en/docs/tokens/colors',
    '/en/docs/components/button',
  ];

  for (const path of docsRoutes) {
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        test(
          `meets WCAG 2.2 AA and AAA on ${path} (${preset}, ${theme})`,
          { tag: path === '/en/docs/components/button' ? ['@flutter'] : [] },
          async ({ page }) => {
            await visitAs(page, preset, theme);
            const response = await page.goto(path);
            expect(response?.status()).toBe(200);
            await fontsReady(page);
            await flutterSettled(page);
            const results = await new AxeBuilder({ page })
              .withTags(WCAG_DOCS_AAA)
              .analyze();
            expect(results.violations).toEqual([]);
          }
        );
      }
    }
  }

  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      test(`meets WCAG 2.2 AA and AAA on CheckoutDemo preview and dialog (${preset}, ${theme})`, async ({
        page,
      }) => {
        await visitAs(page, preset, theme);
        await page.goto('/en/docs/components/button');
        await fontsReady(page);

        await page.getByRole('tab', { name: 'Preview' }).click();
        await expect(
          page.getByRole('button', { name: 'Pay now' })
        ).toBeVisible();
        const previewScan = await new AxeBuilder({ page })
          .withTags(WCAG_DOCS_AAA)
          .analyze();
        expect(previewScan.violations).toEqual([]);

        await page.getByRole('button', { name: 'Discard order' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        const dialogScan = await new AxeBuilder({ page })
          .withTags(WCAG_DOCS_AAA)
          .analyze();
        expect(dialogScan.violations).toEqual([]);
      });
    }
  }
});
