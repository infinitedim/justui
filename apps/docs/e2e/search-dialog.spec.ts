import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { PRESETS, THEMES, visitAs } from './helpers';

test.describe('Search dialog', () => {
  test('Ctrl+K opens exactly one dialog, with locale-aware placeholder', async ({
    page,
  }) => {
    await page.goto('/en');

    // Opening through the client trigger confirms its global shortcut handler is ready.
    const dialogs = page.getByRole('dialog');
    await page.getByRole('button', { name: 'Search docs' }).click();
    await expect(dialogs).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialogs).toHaveCount(0);
    await page.keyboard.press('Control+k');

    await expect(dialogs).toHaveCount(1);
    await expect(dialogs.locator('input')).toHaveAttribute(
      'placeholder',
      'Search'
    );
  });

  test('Escape closes the dialog and returns focus, with no leftover dialog', async ({
    page,
  }) => {
    await page.goto('/id', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.getByRole('dialog').locator('input')).toHaveAttribute(
      'placeholder',
      'Cari...'
    );

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('closing search returns focus to the button that opened it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    const trigger = page
      .locator('header')
      .getByRole('button', { name: 'Search docs' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('focus moves into the dialog input when opened', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Search docs' }).click();

    const input = page.getByRole('dialog').locator('input');
    await expect(input).toBeFocused();
  });

  test('the nav search button opens the same single dialog', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    await page.getByRole('button', { name: /Search docs/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });
});

test.describe('Long search results', () => {
  for (const width of [360, 768, 1280]) {
    test(`keeps wrapped keyboard search results visible at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/en/docs/introduction');
      if (width === 768) {
        await expect(page.locator('#nd-docs-layout')).toHaveAttribute(
          'data-sidebar-collapsed',
          'true'
        );
      }
      const searchRegion =
        width === 360 ? '#nd-subnav' : '[data-sidebar-panel]';
      const trigger =
        width <= 768
          ? page
              .locator(searchRegion)
              .getByRole('button', { name: 'Open Search' })
          : page.locator('#nd-sidebar button[data-search-full]:visible');
      await trigger.press('Enter');
      const dialog = page.getByRole('dialog');
      const input = dialog.getByRole('combobox');
      const listbox = dialog.getByRole('listbox');
      const options = listbox.getByRole('option');
      const first = options.first();
      const last = options.last();

      await input.fill('button');
      await expect.poll(() => options.count()).toBeGreaterThan(20);
      await expect(listbox).toHaveCSS('max-height', '400px');
      await expect
        .poll(() => listbox.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeGreaterThan(0);
      await expect(first).toHaveAttribute('aria-selected', 'true');

      for (const [key, option] of [
        ['ArrowUp', last],
        ['ArrowDown', first],
      ] as const) {
        await input.press(key);
        await expect(option).toHaveAttribute('aria-selected', 'true');
        await expect(option).toBeInViewport({ ratio: 0.99 });
        await expect(input).toHaveAttribute(
          'aria-activedescendant',
          (await option.getAttribute('id')) ?? ''
        );
        await expect(input).toBeFocused();
      }
      const scan = await new AxeBuilder({ page })
        .withRules('scrollable-region-focusable')
        .include('[role="dialog"]')
        .analyze();
      expect(scan.violations).toEqual([]);

      await input.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  }
});

test.describe('Documentation search and navigation', () => {
  const locales = [
    ['en', 'Installation', 'No results for "zqxvnosuchjustuipart"'],
    ['id', 'Instalasi', 'Tidak ada hasil untuk "zqxvnosuchjustuipart"'],
  ] as const;
  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      for (const [locale, query, empty] of locales) {
        test(`docs search and GitHub link in ${locale} (${preset}, ${theme})`, async ({
          page,
        }) => {
          await page.setViewportSize({ width: 1280, height: 900 });
          await visitAs(page, preset, theme);
          await page.goto(`/${locale}/docs/introduction`);
          const github = page.getByRole('link', {
            name: 'GitHub',
            exact: true,
          });
          await expect(github).toHaveAttribute(
            'href',
            'https://github.com/infinitedim/justui'
          );
          await expect(github.locator('svg')).toHaveAttribute(
            'aria-hidden',
            'true'
          );

          const trigger = page.locator('button[data-search-full]:visible');
          await trigger.press('Enter');
          const dialog = page.getByRole('dialog');
          const input = dialog.getByRole('combobox');
          await expect(input).toBeFocused();
          expect((await input.boundingBox())?.width).toBeGreaterThan(120);

          await input.fill('zqxvnosuchjustuipart');
          await expect(
            dialog.getByRole('status').filter({ hasText: empty })
          ).toBeVisible();
          const scan = () =>
            new AxeBuilder({ page })
              .withRules('color-contrast')
              .include('[role="dialog"]')
              .analyze();
          expect((await scan()).violations).toEqual([]);

          await input.fill(query);
          await expect(
            dialog.getByRole('option', { name: query, exact: true }).first()
          ).toBeVisible();
          expect((await scan()).violations).toEqual([]);
          await input.press('Escape');
          await expect(dialog).toBeHidden();
          await expect(trigger).toBeFocused();
        });
      }
    }
  }
});
