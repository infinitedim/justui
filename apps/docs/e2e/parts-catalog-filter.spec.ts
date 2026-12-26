import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { blockFlutter, fontsReady, visitAs } from './helpers';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('Components catalog filter and jump bar', () => {
  test('filters parts, handles empty state, and resets cleanly', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/components');
    await fontsReady(page);

    const main = page.getByRole('main');
    const nav = main.getByRole('navigation', { name: 'Jump to part group' });
    await expect(nav.getByRole('link')).toHaveCount(6);
    const status = main.getByRole('status', { name: 'Filter parts' });
    await expect(status).toHaveText('33 of 33 parts');

    const input = main.getByRole('searchbox', { name: 'Filter parts' });
    await input.fill('picker');
    await expect(status).toHaveText('3 of 33 parts');

    await input.fill('zzzzmissing');
    await expect(status).toHaveText('0 of 33 parts');
    await main.getByRole('button', { name: 'Reset filter' }).click();
    await expect(input).toHaveValue('');
    await expect(status).toHaveText('33 of 33 parts');
  });

  test('has zero overflow and passes WCAG 2.2 AA across widths', async ({
    page,
  }) => {
    await blockFlutter(page);
    await visitAs(page, 'default', 'light');
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en/docs/components');
      await fontsReady(page);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    }

    const scan = await new AxeBuilder({ page })
      .withTags(WCAG_AA)
      .include('main')
      .analyze();
    expect(scan.violations).toEqual([]);
  });
});
