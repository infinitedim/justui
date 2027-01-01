import { test, expect } from '@playwright/test';
import { flutterSettled } from './helpers';

test.describe('Routes and Locales', () => {
  test('an invalid locale is a 404 with the runner page', async ({ page }) => {
    const response = await page.goto('/fr');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      "Part 404 isn't on this runner."
    );
    await expect(page).toHaveTitle('Part not found | JustUI');
  });

  test('an unknown part under /id is a 404 in Indonesian', async ({ page }) => {
    const response = await page.goto('/id/buton');
    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Part 404 tidak ada di runner ini.'
    );
    await expect(page.getByRole('textbox', { name: 'Cari part' })).toHaveValue(
      'buton'
    );
    await expect(page.getByRole('status')).toHaveText(
      'Tidak ada part bernama buton. Maksudnya button?'
    );
  });

  test('an unknown docs page is a 404 too', async ({ page }) => {
    const response = await page.goto('/en/docs/nope');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      "Part 404 isn't on this runner."
    );
  });

  test('removed pages redirect to their replacements', async ({ page }) => {
    await page.goto('/en/components/button');
    await expect(page).toHaveURL(/\/en\/docs\/components\/button$/);
    await page.goto('/components');
    await expect(page).toHaveURL(/\/en\/docs\/components$/);
    await page.goto('/studio');
    await expect(page).toHaveURL(/\/en$/);
  });

  test('homepages render correct <html lang> and <title>', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('One command. One file. Yours. | JustUI');

    await page.goto('/id');
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
    await expect(page).toHaveTitle(
      'Satu perintah. Satu file. Milikmu. | JustUI'
    );

    await page.goto('/cn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await expect(page).toHaveTitle(
      '\u4e00\u6761\u547d\u4ee4\u3002\u4e00\u4e2a\u6587\u4ef6\u3002\u5f52\u4f60\u6240\u6709\u3002 | JustUI'
    );
  });

  test('docs pages render correct <html lang> and localized <title>', async ({
    page,
  }) => {
    await page.goto('/en/docs/introduction');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Introduction | JustUI');

    await page.goto('/id/docs/introduction');
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
    await expect(page).toHaveTitle('Pendahuluan | JustUI');

    await page.goto('/cn/docs/introduction');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  });
});

test.describe('Locale switch query and hash preservation', () => {
  test('landing locale switch preserves query string and hash fragment', async ({
    page,
  }) => {
    await page.goto('/en?ref=nav#parts');
    await page
      .getByRole('button', { name: /EN - .*English/i })
      .first()
      .click();
    await page.getByRole('menuitemradio', { name: 'Bahasa Indonesia' }).click();
    await expect(page).toHaveURL(/\/id\?ref=nav#parts$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  });

  test('docs locale switch preserves query string and hash fragment', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en/docs/introduction?from=docs#overview');
    await page.getByRole('button', { name: /Choose a language/i }).click();
    await page.getByRole('button', { name: 'Bahasa Indonesia' }).click();
    await expect(page).toHaveURL(
      /\/id\/docs\/introduction\?from=docs#overview$/
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  });
});

test('the 404 lookup only takes up feedback space when it has a message', async ({
  page,
}) => {
  await page.goto('/en/buton');
  const field = page.getByRole('textbox', { name: 'Look up a part' });
  const main = page.getByRole('main');
  const status = main.getByRole('status');
  const home = main.getByRole('link', { name: 'Back to home' });
  const feedbackSpace = async () => {
    const inputBox = await field.boundingBox();
    const homeBox = await home.boundingBox();
    if (!inputBox || !homeBox) throw new Error('Missing lookup or home link');
    return homeBox.y - inputBox.y - inputBox.height;
  };
  await expect(status).toHaveText('No part named buton. Did you mean button?');
  const withMessage = await feedbackSpace();
  await field.clear();
  await expect(status).toBeEmpty();
  expect(withMessage - (await feedbackSpace())).toBeGreaterThanOrEqual(25);
  await field.fill('card');
  await expect(status).toHaveText('card is 08 on this runner.');
});

test(
  'keeps the 404 title localized after Flutter and metadata settle',
  { tag: '@flutter' },
  async ({ page }) => {
    for (const [path, title] of [
      ['/id/buton', 'Part tidak ditemukan | JustUI'],
      ['/cn/buton', '\u672a\u627e\u5230\u7ec4\u4ef6 | JustUI'],
    ] as const) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await flutterSettled(page);
      await expect(page).toHaveTitle(title);
    }
  }
);
