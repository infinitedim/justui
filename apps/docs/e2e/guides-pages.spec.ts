import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fontsReady, visitAs } from './helpers';

const GUIDE_SLUGS = [
  'copy-paste-workflow',
  'presets',
  'custom-theme',
  'forms-and-validation',
  'responsive-design',
  'accessibility',
  'testing',
  'migration',
  'migrate-ink-and-paper',
  'troubleshooting',
  'contributing',
  'changelog',
] as const;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 768, height: 900 },
  { width: 1280, height: 800 },
] as const;

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe('Guides docs pages', () => {
  for (const slug of GUIDE_SLUGS) {
    test(`${slug} renders cleanly with zero overflow at 360, 768, and 1280px`, async ({
      page,
    }) => {
      const consoleErrors: Array<string> = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      await visitAs(page, 'default', 'light');
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const res = await page.goto(`/en/docs/guides/${slug}`);
        expect(res?.status()).toBe(200);
        await fontsReady(page);
        const article = page.locator('#nd-page');
        await expect(article.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(article).not.toContainText('$\\le$');
        await expect(article).not.toContainText('$\\ge$');
        const brokenAnchors = await article
          .locator('.prose a[href^="#"]')
          .evaluateAll((links) =>
            links
              .map((link) =>
                decodeURIComponent(link.getAttribute('href')?.slice(1) ?? '')
              )
              .filter((id) => id.length > 0 && !document.getElementById(id))
          );
        expect(brokenAnchors, slug).toEqual([]);
        await assertNoHorizontalOverflow(page);
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test('all guide pages pass WCAG 2.2 AA in light and dark mode', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const theme of ['light', 'dark'] as const) {
      await visitAs(page, 'default', theme);
      for (const slug of GUIDE_SLUGS) {
        const res = await page.goto(`/en/docs/guides/${slug}`);
        expect(res?.status()).toBe(200);
        await fontsReady(page);
        const results = await new AxeBuilder({ page })
          .withTags(WCAG_AA)
          .analyze();
        expect(
          results.violations,
          `${slug} (${theme}) has axe violations`
        ).toEqual([]);
      }
    }
  });

  test('interactive guide demos and FAQ accordions work', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto('/en/docs/guides/presets');
    await expect(page.locator('[data-preset-compare]')).toBeVisible();

    await page.goto('/en/docs/guides/custom-theme');
    await page.getByRole('radio', { name: 'Graphite' }).click();
    await expect(page.locator('[data-tint-preview]')).toContainText(
      'JustTint.graphite'
    );

    await page.goto('/en/docs/guides/accessibility');
    const toggle = page.getByRole('switch', { name: /48x48/i });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    await page.goto('/en/docs/guides/forms-and-validation');
    await page.getByRole('radio', { name: 'Error' }).click();
    await expect(page.locator('[aria-live="polite"]')).toContainText(/email/i);

    await page.goto('/en/docs/guides/troubleshooting');
    const faq = page
      .getByRole('button', { name: /remove a component/i })
      .first();
    await faq.click();
    await expect(faq).toHaveAttribute('aria-expanded', 'true');
  });

  test('cn guides decode HTML entities in prose and headings', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const slug of ['copy-paste-workflow', 'accessibility', 'troubleshooting']) {
      const res = await page.goto(`/cn/docs/guides/${slug}`);
      expect(res?.status()).toBe(200);
      await fontsReady(page);
      await expect(page.locator('#nd-page')).not.toContainText('&#');
      await assertNoHorizontalOverflow(page);
    }
  });
});
