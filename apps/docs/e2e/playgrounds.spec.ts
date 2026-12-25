import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { PRESET_LABELS } from '../src/lib/constants';
import {
  blockFlutter,
  fontsReady,
  hasFlutterBundle,
  PRESETS,
  THEMES,
  visitAs,
} from './helpers';

const PILOTS = ['button', 'input', 'dialog'] as const;
const PREVIEW_HEIGHT = { button: 192, input: 240, dialog: 344 } as const;

test.describe('Playground fallback visuals', () => {
  for (const slug of PILOTS) {
    for (const width of [360, 768, 1280]) {
      for (const preset of PRESETS) {
        for (const theme of THEMES) {
          test(`${slug} ${width} ${preset} ${theme}`, async ({ page }) => {
            await blockFlutter(page);
            await visitAs(page, preset, theme);
            await page.emulateMedia({
              reducedMotion: 'reduce',
              colorScheme: theme,
            });
            // Fit the full playground so sticky docs chrome cannot cover its crop.
            await page.setViewportSize({ width, height: 1800 });
            await page.goto(`/en/docs/components/${slug}`);
            const playground = page.locator(`[data-playground="${slug}"]`);
            await expect(
              playground
                .getByRole('radio', {
                  name: PRESET_LABELS[preset],
                  exact: true,
                })
                .first()
            ).toHaveAttribute('aria-checked', 'true');
            await fontsReady(page);
            await playground.scrollIntoViewIfNeeded();
            expect(
              (
                await playground
                  .locator('[data-playground-stage]')
                  .boundingBox()
              )?.height
            ).toBe(PREVIEW_HEIGHT[slug]);
            await expect(playground).toHaveScreenshot(
              `${slug}-${width}-${preset}-${theme}.png`
            );
            expect(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= window.innerWidth
              )
            ).toBe(true);
          });
        }
      }
    }
  }
});

test.describe('Playground control alignment and combobox', () => {
  test('aligns Size, Variant, and Label heights at 44px on desktop and mobile', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.goto('/en/docs/components/button');
    const sandbox = page.locator('[data-playground="button"]');
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const variantHeight = (
        await sandbox.getByRole('combobox', { name: 'Variant' }).boundingBox()
      )?.height;
      const labelHeight = (
        await sandbox.getByRole('textbox', { name: 'Label' }).boundingBox()
      )?.height;
      const sizeHeight = (
        await sandbox.getByRole('radiogroup', { name: 'Size' }).boundingBox()
      )?.height;
      expect(variantHeight).toBe(44);
      expect(labelHeight).toBe(44);
      expect(sizeHeight).toBe(44);
    }
  });

  test('opens Variant as a custom combobox with keyboard and pointer dismissal', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/en/docs/components/button');
    const sandbox = page.locator('[data-playground="button"]');
    expect(await sandbox.locator('select').count()).toBe(0);
    const variant = sandbox.getByRole('combobox', { name: 'Variant' });
    await expect(variant).not.toHaveAttribute('aria-controls');
    await variant.click();
    const listbox = sandbox.getByRole('listbox', { name: 'Variant' });
    await expect(listbox).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(variant).toHaveText('secondary');
    await expect(listbox).toHaveCount(0);
    await expect(variant).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(listbox).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(listbox).toHaveCount(0);
    await expect(variant).toBeFocused();
    await expect(variant).toHaveText('secondary');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await expect(listbox).toHaveCount(0);
    await variant.click();
    await expect(listbox).toBeVisible();
    await sandbox.getByText('Preview', { exact: true }).click();
    await expect(listbox).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });
});

test.describe('Playground controls and behavior', () => {
  test('edits the button, copies the current Dart, and resets locally', async ({
    page,
    context,
  }) => {
    await blockFlutter(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/en/docs/components/button');
    const sandbox = page.locator('[data-playground="button"]');
    const label = sandbox.getByRole('textbox', { name: 'Label' });
    await label.fill("O'Brien");
    await expect(
      sandbox.getByRole('button', { name: "O'Brien" })
    ).toBeVisible();
    const variant = sandbox.getByRole('combobox', { name: 'Variant' });
    await variant.click();
    await sandbox
      .getByRole('listbox', { name: 'Variant' })
      .getByRole('option', { name: 'destructive' })
      .click();
    await expect(variant).toHaveText('destructive');
    await sandbox.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "label: 'O\\'Brien'"
    );
    await sandbox.getByRole('radio', { name: 'Neobrutalism' }).click();
    await sandbox.getByRole('button', { name: 'Reset props' }).click();
    await expect(label).toHaveValue('Save');
    await expect(
      sandbox.getByRole('radio', { name: 'Neobrutalism' })
    ).toHaveAttribute('aria-checked', 'true');
  });

  test('validates Input and restores Dialog focus with keyboard', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.goto('/en/docs/components/input');
    const input = page
      .locator('[data-playground="input"]')
      .getByRole('textbox', { name: 'Project name' });
    await input.fill('Bad name');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await page.goto('/en/docs/components/dialog');
    const sandbox = page.locator('[data-playground="dialog"]');
    const trigger = sandbox.getByRole('button', { name: 'Discard' });
    await trigger.click();
    const dialog = sandbox.getByRole('dialog', { name: 'Discard changes?' });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Discard' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
});

test.describe('Playground narrow layout', () => {
  test('keeps a narrow preview and long button contents within the page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    const flutterRequests: Array<string> = [];
    page.on('request', (request) => {
      if (request.url().includes('/flutter/'))
        flutterRequests.push(request.url());
    });
    await page.goto('/en/docs/components/button');
    const playground = page.locator('[data-playground="button"]');
    await playground
      .getByRole('textbox', { name: 'Label' })
      .fill('W'.repeat(40));
    await playground.getByRole('radio', { name: 'xl' }).click();
    await expect(
      playground.getByRole('button', { name: 'W'.repeat(40) })
    ).toBeVisible();
    await expect(playground.locator('[data-live-part]')).toHaveAttribute(
      'data-state',
      'fallback'
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
    expect(flutterRequests).toEqual([]);
  });
});

test.describe('Mobile playground layout', () => {
  test('keeps the mobile input preview reachable after editing and code collapsed', async ({
    page,
    context,
  }) => {
    await blockFlutter(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/en/docs/components/input');
    const playground = page.locator('[data-playground="input"]');
    const stage = playground.locator('[data-playground-stage]');
    await expect(
      playground.getByRole('button', { name: 'View code' })
    ).toHaveAttribute('aria-expanded', 'false');
    await playground
      .getByRole('textbox', { name: 'Initial value' })
      .fill('new_project');
    await playground.getByText('Advanced options').click();
    expect((await stage.boundingBox())?.height).toBe(240);
    await playground.getByRole('button', { name: 'Back to preview' }).click();
    await expect(stage).toBeInViewport({ ratio: 0.9 });
    await expect(
      stage.getByRole('textbox', { name: 'Project name' })
    ).toHaveValue('new_project');
    await playground.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      'new_project'
    );
  });
});

test.describe('Playground accessibility', () => {
  test('long labels wrap and empty input placeholders use the tertiary role', async ({
    page,
  }) => {
    await blockFlutter(page);
    await visitAs(page, 'default', 'light');
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/en/docs/components/input');
    const playground = page.locator('[data-playground="input"]');
    const long = 'W'.repeat(40);
    await playground.getByRole('textbox', { name: 'Label' }).fill(long);
    const input = playground.getByRole('textbox', { name: long });
    await input.fill('');
    await expect(input).toHaveValue('');
    const color = await input.evaluate(
      (node) => getComputedStyle(node, '::placeholder').color
    );
    expect(color).toBe('rgb(81, 80, 77)');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });

  test('dialog actions satisfy touch targets and outside focus dismisses the example', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/en/docs/components/dialog');
    const playground = page.locator('[data-playground="dialog"]');
    const trigger = playground.getByRole('button', { name: 'Discard' });
    expect((await trigger.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await trigger.click();
    const dialog = playground.getByRole('dialog');
    await expect(
      playground.getByRole('button', { name: 'Discard' })
    ).toHaveCount(1);
    await expect(
      playground.getByRole('button', { name: 'Cancel' })
    ).toHaveCount(1);
    expect(
      (await dialog.getByRole('button', { name: 'Discard' }).boundingBox())
        ?.height
    ).toBeGreaterThanOrEqual(44);
    await playground.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      playground.getByRole('button', { name: /^(Copy|Copied)$/ })
    ).toBeFocused();
  });

  for (const slug of PILOTS) {
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        test(`${slug} fallback accessibility ${preset} ${theme}`, async ({
          page,
        }) => {
          await blockFlutter(page);
          await visitAs(page, preset, theme);
          await page.goto(`/en/docs/components/${slug}`);
          const playground = page.locator(`[data-playground="${slug}"]`);
          await expect(playground).toBeVisible();
          const results = await new AxeBuilder({ page })
            .include(`[data-playground="${slug}"]`)
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();
          expect(results.violations).toEqual([]);
        });
      }
    }
  }
});

test.describe('Live Flutter playground', { tag: '@flutter' }, () => {
  test('button updates the real Flutter view from the same controls', async ({
    page,
  }) => {
    test.skip(!hasFlutterBundle(), 'no Flutter bundle: run flutter:build');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/components/button');
    const playground = page.locator('[data-playground="button"]');
    await playground.scrollIntoViewIfNeeded();
    const live = playground.locator('[data-live-part="button"]');
    await expect(live).toHaveAttribute('data-state', 'live', {
      timeout: 30_000,
    });
    await playground.getByRole('textbox', { name: 'Label' }).fill('Send draft');
    const variant = playground.getByRole('combobox', { name: 'Variant' });
    await variant.click();
    await playground
      .getByRole('listbox', { name: 'Variant' })
      .getByRole('option', { name: 'secondary' })
      .click();
    await expect(variant).toHaveText('secondary');
    await expect(live).toHaveAttribute('data-state', 'live', {
      timeout: 30_000,
    });
    await expect(
      live
        .locator('[data-live-host]')
        .getByRole('button', { name: 'Send draft', exact: true })
    ).toBeVisible();
    await playground.getByRole('button', { name: 'View code' }).click();
    await expect(
      playground.getByRole('region', { name: 'Dart', exact: true })
    ).toContainText('secondary');
  });
});

test(
  'input and dialog expose their actual Flutter controls',
  { tag: '@flutter' },
  async ({ page }) => {
    test.skip(!hasFlutterBundle(), 'no Flutter bundle: run flutter:build');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/en/docs/components/input');
    const input = page.locator('[data-playground="input"] [data-live-part]');
    await input.scrollIntoViewIfNeeded();
    await expect(input).toHaveAttribute('data-state', 'live', {
      timeout: 30_000,
    });
    await expect(
      input.locator('[data-live-host]').getByRole('textbox')
    ).toBeVisible();
    await page.goto('/en/docs/components/dialog');
    const dialog = page.locator('[data-playground="dialog"] [data-live-part]');
    await dialog.scrollIntoViewIfNeeded();
    await expect(dialog).toHaveAttribute('data-state', 'live', {
      timeout: 30_000,
    });
    const host = dialog.locator('[data-live-host]');
    await host.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(
      host.getByRole('button', { name: 'Cancel', exact: true })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      host.getByRole('button', { name: 'Cancel', exact: true })
    ).toHaveCount(0);
  }
);
