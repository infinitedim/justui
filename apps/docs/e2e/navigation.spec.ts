import { test, expect } from '@playwright/test';

test.describe('Navigation Flow', () => {
  test('homepage loads and displays core elements', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /One command\. One file\. Yours\./i })
    ).toBeVisible();
    const hero = page.locator('section').first();
    await expect(
      hero.getByRole('tablist', { name: 'Operating system' })
    ).toBeVisible();
    await expect(hero.getByText(/install\.sh/)).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Docs' })
    ).toHaveAttribute('href', '/en/docs/introduction');
  });

  test('can navigate from homepage to docs page', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Docs' })
      .click();
    await expect(page).toHaveURL(/\/en\/docs\/introduction$/);
  });

  test('the menu carries the links below 960px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .locator('#site-nav-menu')
      .getByRole('link', { name: 'Docs' })
      .click();
    await expect(page).toHaveURL(/\/en\/docs\/introduction$/);
  });
});

test.describe('Language menu', () => {
  test('keeps language dropdown within viewport bounds at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en');
    const trigger = page.getByRole('button', { name: /Language/ });
    await trigger.click();
    const menu = page.getByRole('menu', { name: 'Language' });
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
    }

    const items = menu.getByRole('menuitemradio');
    await expect(items).toHaveCount(3);
    for (const target of [trigger, ...(await items.all())]) {
      const bounds = await target.boundingBox();
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('switches language via dropdown menu with keyboard and pointer', async ({
    page,
  }) => {
    await page.goto('/en');

    const trigger = page.getByRole('button', { name: /Language/ });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();

    const menu = page.getByRole('menu', { name: 'Language' });
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole('menuitemradio', { name: 'English' })
    ).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await expect(
      menu.getByRole('menuitemradio', { name: 'Bahasa Indonesia' })
    ).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await menu.getByRole('menuitemradio', { name: 'Bahasa Indonesia' }).click();
    await expect(page).toHaveURL(/\/id$/);
    await expect(page.getByRole('button', { name: /Bahasa/ })).toBeVisible();
  });
});

for (const { lang, name, key } of [
  { lang: 'id', name: 'Bahasa', key: 'Enter' },
  { lang: 'cn', name: '\u8bed\u8a00', key: 'Space' },
]) {
  test(`${key} opens the ${lang} language menu on its first item`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/${lang}`);
    const trigger = page.getByRole('button', {
      name: new RegExp(`^${lang.toUpperCase()} - ${name}`),
    });
    const menu = page.getByRole('menu', { name, exact: true });
    const items = menu.getByRole('menuitemradio');

    await trigger.press(key);
    await expect(items.first()).toBeFocused();
    await expect(
      menu.getByRole('menuitemradio', { checked: true })
    ).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.press('ArrowUp');
    await expect(items.last()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.press('ArrowDown');
    await expect(items.first()).toBeFocused();
  });
}
