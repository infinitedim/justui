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

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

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
      .withTags(WCAG)
      .include(`section[aria-labelledby="${id ?? ''}"]`)
      .analyze();
    violations.push(...results.violations);
  }
  return violations;
}

test.describe('Accessibility (WCAG AA Compliance)', () => {
  const routes = [
    { path: '/en', status: 200 },
    { path: '/id', status: 200 },
    { path: '/en/docs/components', status: 200 },
    { path: '/id/docs/components', status: 200 },
    { path: '/en/docs/introduction', status: 200 },
    { path: '/id/docs/introduction', status: 200 },
    { path: '/en/buton', status: 404 },
  ];

  for (const { path, status } of routes) {
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        test(`meets WCAG AA on ${path} (${preset}, ${theme})`, async ({
          page,
        }) => {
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
          if (hasPartsIndex && hasFlutterBundle()) {
            test.slow();
            expect(await runnerViolations(page)).toEqual([]);
          } else {
            await flutterSettled(page);
          }
          const results = await new AxeBuilder({ page })
            .withTags(WCAG)
            .analyze();
          expect(results.violations).toEqual([]);
        });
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
