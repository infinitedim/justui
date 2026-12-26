import { expect, test } from '@playwright/test';
import { blockFlutter } from './helpers';
import { INSTALL_COMMANDS } from '../src/lib/constants/install-commands';

for (const locale of ['en', 'id', 'cn']) {
  const docs = `/${locale}/docs`;

  test(`${locale} Get Started has one title and working section links`, async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.setViewportSize({ width: 360, height: 900 });
    const article = page.locator('#nd-page');
    for (const slug of [
      'installation',
      'quick-start',
      'cli-setup',
      'theming',
      'introduction',
    ]) {
      await page.goto(`${docs}/${slug}`);
      if (slug === 'cli-setup') {
        await expect(
          article.getByRole('table').first().getByRole('link')
        ).toHaveCount(6);
      }
      if (slug === 'theming') {
        const slider = article.getByRole('slider').first();
        const snippet = article
          .locator('code')
          .filter({ hasText: 'JustSpacing.insets(' })
          .first();
        const initial = await snippet.innerText();
        await slider.press('ArrowRight');
        await expect(snippet).not.toHaveText(initial);
      }
      const title = article.getByRole('heading', { level: 1 });
      await expect(title).toHaveCount(1);
      await expect(title).toHaveAttribute('id', /.+/);
      const brokenLinks = await article
        .locator('.prose a[href^="#"]')
        .evaluateAll((links) =>
          links
            .map((link) =>
              decodeURIComponent(link.getAttribute('href')?.slice(1) ?? '')
            )
            .filter((id) => !document.getElementById(id))
        );
      expect(brokenLinks, slug).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(360);
    }

    const playground = article.locator('[data-playground="button"]');
    await expect(playground).toBeVisible();
    for (const slug of ['installation', 'quick-start']) {
      const link = article.locator(`.prose a[href$="/${slug}"]`);
      await expect(link).toBeInViewport();
      await expect(link).toHaveJSProperty('pathname', `${docs}/${slug}`);
    }
    const label = playground.getByRole('textbox').first();
    await label.fill('Continue');
    await expect(playground.locator('[data-playground-stage]')).toContainText(
      'Continue'
    );
  });

  test(`${locale} installation offers one copyable script per platform`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto(`${docs}/installation`);
    const article = page.locator('#nd-page');
    const tabs = article.getByRole('tab');
    const command = article.getByRole('tabpanel').locator('pre');
    await expect(command).toHaveText(INSTALL_COMMANDS.unix);
    expect(
      await command.evaluate((pre) => pre.scrollWidth - pre.clientWidth)
    ).toBe(0);
    await tabs.first().press('ArrowRight');
    await expect(tabs.nth(1)).toBeFocused();
    await tabs.nth(1).press('Enter');
    await expect(command).toHaveText(INSTALL_COMMANDS.windows);
    await expect(
      article.getByRole('tabpanel').getByRole('button', {
        name: 'Copy Text',
      })
    ).toBeVisible();
    await expect(
      article.locator(`.prose a[href$="/quick-start"]`)
    ).toBeVisible();
  });
}
