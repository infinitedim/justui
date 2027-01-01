import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { PRESETS, THEMES, visitAs } from './helpers';

async function findRawJsxLeaks(page: Page): Promise<Array<string>> {
  return page.evaluate(async () => {
    const queries = ['button', 'carousel', 'install'];
    const leaks: Array<string> = [];
    const tagRe =
      /<(?:ComponentPlayground|Card|PresetCompare|TintPreview|TouchTargetOverlay|FormValidationDemo)\b/;
    for (const q of queries) {
      const res = await fetch(
        `/api/search?query=${encodeURIComponent(q)}&locale=en`
      );
      if (!res.ok) leaks.push(`${q}:status=${res.status}`);
      const rows = (await res.json()) as Array<{ content?: string }>;
      for (const row of rows) {
        if (typeof row.content === 'string' && tagRe.test(row.content)) {
          leaks.push(`${q}:${row.content.slice(0, 60)}`);
        }
      }
    }
    return leaks;
  });
}

test.describe('Search dialog overlay, index purity, and clear', () => {
  test('renders scrim overlay without blur and strips raw JSX', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const overlay = page.locator('[data-state="open"].fixed.inset-0');
    await expect(overlay).toHaveCount(1);
    await expect(overlay).toHaveCSS('backdrop-filter', 'none');

    await expect(dialog.getByText('Get started')).toBeVisible();
    await expect(dialog.getByText('Components').last()).toBeVisible();
    await expect(dialog.locator('[data-search-item-highlight]')).toHaveCount(1);

    const tableOption = dialog.getByRole('option', { name: 'Table' });
    await tableOption.hover();
    await expect(
      dialog.getByRole('button', { name: /justui add table/ })
    ).toBeVisible();
    const withCopyHeight = (await dialog.boundingBox())?.height;
    const formsOption = dialog.getByRole('option', { name: 'Forms' });
    await formsOption.hover();
    await expect(
      dialog.getByRole('button', { name: /justui add/ })
    ).toHaveCount(0);
    const withoutCopyHeight = (await dialog.boundingBox())?.height;
    expect(withoutCopyHeight).toBe(withCopyHeight);

    expect(await findRawJsxLeaks(page)).toEqual([]);

    const input = dialog.getByRole('combobox');
    await input.fill('button');
    await expect(dialog.getByRole('listbox')).toBeVisible();
    await expect(dialog.getByText('componentplayground')).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Clear search' }).click();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await expect(dialog.getByText('Get started')).toBeVisible();
  });
});

test.describe('Search dialog scope filters and recovery', () => {
  test('filters by scope chips and recovers from empty filtered results', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });

    const trigger = page.locator('button[data-search-full]:visible');
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog');
    const scopes = dialog.getByRole('group', { name: 'Filter results' });

    await scopes.getByRole('button', { name: 'Guides' }).click();
    const input = dialog.getByRole('combobox');
    await input.fill('justtable');
    await expect(
      dialog
        .getByRole('status')
        .filter({ hasText: 'No results for "justtable" (Guides)' })
    ).toBeVisible();

    await dialog.getByRole('button', { name: 'Clear filter' }).click();
    await expect(input).toBeFocused();
    await expect(scopes.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(dialog.getByRole('listbox')).toBeVisible();

    await dialog.getByRole('button', { name: /Close search/i }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test.describe('Search dialog recents and CLI copy shortcut', () => {
  test('saves recent selections, removes them, and copies CLI command', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('combobox');
    await input.fill('button');
    const firstOption = dialog.getByRole('option', { name: /Button/ }).first();
    await expect(firstOption).toHaveAttribute('aria-selected', 'true');

    const copyChip = dialog.getByRole('button', {
      name: /justui add button/,
    });
    await expect(copyChip).toContainText('justui add button');

    await input.selectText();
    await page.keyboard.press('Control+c');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'button'
    );

    await input.press('ArrowRight');
    await page.keyboard.press('Control+c');
    await expect(
      dialog.getByRole('status').filter({ hasText: 'Copied' })
    ).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'justui add button'
    );

    await firstOption.click();
    await expect(page).toHaveURL(/\/en\/docs\/components\/button/);
    await page.waitForLoadState('networkidle');

    await page.keyboard.press('Control+k');
    await expect(dialog.getByRole('region', { name: 'Recent' })).toBeVisible();
    const recentScan = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    expect(recentScan.violations).toEqual([]);
    const removeBtn = dialog.getByRole('button', {
      name: /Remove Button from recent searches/,
    });
    await expect(removeBtn).toBeVisible();
    await removeBtn.click();
    await expect(input).toBeFocused();
    await expect(dialog.getByRole('region', { name: 'Recent' })).toHaveCount(0);
  });
});

test.describe('Search dialog mobile and accessibility', () => {
  test('hides desktop hints and keeps no overflow on 360px mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });
    await page
      .locator('#nd-subnav')
      .getByRole('button', { name: 'Open Search' })
      .click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Navigate')).toBeHidden();
    await expect(
      dialog.getByRole('button', { name: /Close Search/i })
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
    const scan = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    expect(scan.violations).toEqual([]);
  });

  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      test(`empty state passes axe (${preset}, ${theme})`, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await visitAs(page, preset, theme);
        await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });
        await page.locator('button[data-search-full]:visible').click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const scan = await new AxeBuilder({ page })
          .include('[role="dialog"]')
          .analyze();
        expect(scan.violations).toEqual([]);
      });
    }
  }
});

test.describe('Typo tolerance, bilingual aliases, and cn entities', () => {
  test('corrects transpositions, toggles strict mode, and highlights mark AAA', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('combobox');

    await input.fill('butotn');
    await expect(
      dialog.getByText(/Showing results for/i).filter({ hasText: 'button' })
    ).toBeVisible();
    await expect(
      dialog.getByRole('option', { name: /Button/ }).first()
    ).toBeVisible();

    const firstMark = dialog.locator('mark').first();
    await expect(firstMark).toBeVisible();
    const markStyle = await firstMark.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        textDecorationLine: style.textDecorationLine,
        color: style.color,
        backgroundColor: style.backgroundColor,
      };
    });
    expect(markStyle.textDecorationLine).toContain('underline');

    const insteadBtn = dialog.getByRole('button', {
      name: /Search instead for/i,
    });
    await expect(insteadBtn).toBeVisible();
    const [strictReq] = await Promise.all([
      page.waitForRequest(
        (req) =>
          req.url().includes('/api/search') &&
          req.url().includes('strict=1') &&
          req.url().includes('format=v2')
      ),
      insteadBtn.click(),
    ]);
    expect(strictReq.url()).toContain('strict=1');
    await expect(input).toBeFocused();
    await expect(dialog.getByText(/Exact search for/i)).toBeVisible();
  });

  test('resolves split/join, Indonesian aliases, cn entities, and gibberish', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('combobox');

    await input.fill('datepicker');
    await expect(
      dialog.getByRole('option', { name: /Date Picker/ }).first()
    ).toBeVisible();

    await input.fill('asdfghjkl');
    await expect(dialog.getByRole('option')).toHaveCount(0);
    await expect(dialog.getByText(/No results for/i)).toBeVisible();

    await page.goto('/id/docs/introduction', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    await dialog.getByRole('combobox').fill('tombol');
    await expect(
      dialog.getByRole('option', { name: /Button/ }).first()
    ).toBeVisible();

    await page.goto('/cn/docs/introduction', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    await dialog.getByRole('combobox').fill('\u5b89\u88c5');
    await expect(dialog.getByRole('option').first()).toBeVisible();
  });
});

test.describe('Typo banner mobile layout and axe', () => {
  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      test(`typo banner passes axe and fits 360x640 (${preset}, ${theme})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 360, height: 640 });
        await visitAs(page, preset, theme);
        await page.goto('/en/docs/introduction', { waitUntil: 'networkidle' });
        await page
          .locator('#nd-subnav')
          .getByRole('button', { name: 'Open Search' })
          .click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('combobox').fill('butotn');
        await expect(dialog.getByText(/Showing results for/i)).toBeVisible();
        await expect(dialog.locator('mark').first()).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth
          )
        ).toBe(true);
        const scan = await new AxeBuilder({ page })
          .include('[role="dialog"]')
          .analyze();
        expect(scan.violations).toEqual([]);
      });
    }
  }
});
