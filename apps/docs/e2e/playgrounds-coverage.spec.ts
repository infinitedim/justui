import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { PRESET_LABELS } from '../src/lib/constants';
import { blockFlutter, fontsReady, PRESETS, THEMES, visitAs } from './helpers';

const NEW_SLUGS = [
  'accordion',
  'avatar',
  'avatar-group',
  'badge',
  'bottom-nav',
  'breadcrumb',
  'card',
  'carousel',
  'checkbox',
  'date-picker',
  'date-range-picker',
  'icon-button',
  'progress',
  'radio',
  'radio-group',
  'resizable',
  'scroll-area',
  'select',
  'separator',
  'sheet',
  'sidebar',
  'skeleton',
  'slider',
  'switch',
  'table',
  'tabs',
  'time-picker',
  'toast',
  'toggle',
  'tooltip',
] as const;

const GROUP_REPS = [
  'icon-button',
  'separator',
  'sheet',
  'tabs',
  'badge',
  'checkbox',
] as const;

test.describe('Playground group representative visuals', () => {
  for (const slug of GROUP_REPS) {
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        test(`${slug} 1280 ${preset} ${theme}`, async ({ page }) => {
          await blockFlutter(page);
          await visitAs(page, preset, theme);
          await page.emulateMedia({
            reducedMotion: 'reduce',
            colorScheme: theme,
          });
          await page.setViewportSize({ width: 1280, height: 1800 });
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
          await expect(playground).toHaveScreenshot(
            `rep-${slug}-1280-${preset}-${theme}.png`
          );
        });
      }
    }
  }
});

test.describe('All component playgrounds accessibility and overflow', () => {
  for (const slug of NEW_SLUGS) {
    test(`${slug} renders cleanly at 360px with no axe violations`, async ({
      page,
    }) => {
      await blockFlutter(page);
      await page.setViewportSize({ width: 360, height: 900 });
      await page.goto(`/en/docs/components/${slug}`);
      const playground = page.locator(`[data-playground="${slug}"]`);
      await expect(playground).toBeVisible();
      const results = await new AxeBuilder({ page })
        .include(`[data-playground="${slug}"]`)
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
    });
  }
});
