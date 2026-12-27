import { test, expect, type Page } from '@playwright/test';
import {
  PRESETS,
  THEMES,
  blockFlutter,
  flutterSettled,
  fontsReady,
  hasFlutterBundle,
  visitAs,
} from './helpers';

/**
 * Landing, components page and 404 in every preset and theme at three
 * widths, plus the docs shell. Reduced motion puts every scroll sequence in its finished layout,
 * so full-page captures are stable.
 */
/** Content that only exists once each page has hydrated. */
const HYDRATED_CHECKS = {
  // CutSequence v3 mounts deterministically under reduced motion.
  landing: (page: Page) =>
    page.getByRole('button', { name: 'Cut another part' }),
  // The lookup reads the requested path in the browser.
  'not-found': (page: Page) =>
    page.getByText('No part named buton. Did you mean button?'),
  docs: (page: Page) => page.getByRole('heading', { level: 1 }).first(),
  'docs-component': (page: Page) =>
    page.getByRole('heading', { level: 1, name: 'Button', exact: true }),
  colors: (page: Page) =>
    page.getByRole('searchbox', { name: 'Filter color tokens' }),
  shadows: (page: Page) =>
    page.getByRole('group', { name: 'Elevation preview' }),
  radius: (page: Page) => page.getByRole('table').first(),
  motion: (page: Page) => page.getByRole('table').first(),
  breakpoints: (page: Page) =>
    page.getByRole('meter', { name: 'Current window width' }),
  migration: (page: Page) =>
    page.getByRole('heading', { level: 1, name: 'Migrate to Ink and Paper' }),
  components: (page: Page) =>
    page.getByRole('heading', { level: 1, name: 'Every part on the runner' }),
};

const SNAPSHOT_PAGES = [
  { name: 'landing', path: '/en', widths: [360, 768, 1280] },
  { name: 'not-found', path: '/en/buton', widths: [360, 768, 1280] },
  {
    name: 'components',
    path: '/en/docs/components',
    widths: [360, 768, 1280],
  },
  { name: 'docs', path: '/en/docs/introduction', widths: [360, 768, 1280] },
  {
    name: 'docs-component',
    path: '/en/docs/components/button',
    widths: [360, 768, 1280],
  },
  {
    name: 'colors',
    path: '/en/docs/tokens/colors',
    widths: [360, 768, 1280],
  },
  {
    name: 'shadows',
    path: '/en/docs/tokens/shadows',
    widths: [360, 1280],
  },
  { name: 'radius', path: '/en/docs/tokens/radius', widths: [1280] },
  { name: 'motion', path: '/en/docs/tokens/motion', widths: [1280] },
  {
    name: 'breakpoints',
    path: '/en/docs/tokens/breakpoints',
    widths: [1280],
  },
  {
    name: 'migration',
    path: '/en/docs/guides/migrate-ink-and-paper',
    widths: [360, 768, 1280],
  },
] as const;

const VIEWPORT_ONLY_PAGES = new Set([
  'docs',
  'docs-component',
  'radius',
  'motion',
  'breakpoints',
  'shadows',
]);

test.describe('Visual Regression Snapshots', () => {
  for (const { name, path, widths } of SNAPSHOT_PAGES) {
    for (const width of widths) {
      for (const preset of PRESETS) {
        for (const theme of THEMES) {
          test(`${name} ${width}px (${preset}-${theme})`, async ({ page }) => {
            // These baselines lock the React parts, which is what every
            // browser without Blink + WasmGC shows; the live Flutter parts
            // are locked by the showcase goldens and the masked run below.
            await blockFlutter(page);
            await visitAs(page, preset, theme);
            await page.emulateMedia({
              colorScheme: theme,
              reducedMotion: 'reduce',
            });
            await page.setViewportSize({ width, height: 900 });
            await page.goto(path);
            await expect(HYDRATED_CHECKS[name](page)).toBeVisible();
            // PresetProvider reads localStorage in useEffect; wait until
            // client preset applies so fullPage height does not shift mid-shot.
            if (
              name === 'landing' ||
              name === 'not-found' ||
              name === 'components'
            ) {
              await expect(
                page.locator('[data-preset]').first()
              ).toHaveAttribute('data-preset', preset);
            }
            await fontsReady(page);
            if (name === 'landing' && width >= 960) {
              await expect(page.locator('[data-asm-svg] path')).toHaveCount(12);
            }
            await expect(page).toHaveScreenshot(
              `${name}-${width}-${preset}-${theme}.png`,
              {
                fullPage: !VIEWPORT_ONLY_PAGES.has(name),
                animations: 'disabled',
              }
            );
          });
        }
      }
    }
  }
});

test.describe(
  'Visual Regression Snapshots live layout',
  { tag: '@flutter' },
  () => {
    // The page with live Flutter parts: the Flutter canvas is masked (GPU
    // output differs between machines), so this locks the layout around it.
    for (const preset of PRESETS) {
      for (const theme of THEMES) {
        test(`not-found live 1280px (${preset}-${theme})`, async ({ page }) => {
          test.skip(
            !hasFlutterBundle(),
            'no Flutter bundle: run flutter:build'
          );
          await visitAs(page, preset, theme);
          await page.emulateMedia({
            colorScheme: theme,
            reducedMotion: 'reduce',
          });
          await page.setViewportSize({ width: 1280, height: 900 });
          await page.goto('/en/buton');
          await expect(
            page.getByText('No part named buton. Did you mean button?')
          ).toBeVisible();
          await fontsReady(page);
          await flutterSettled(page);
          await expect(page).toHaveScreenshot(
            `not-found-live-1280-${preset}-${theme}.png`,
            {
              fullPage: true,
              animations: 'disabled',
              mask: [page.locator('[data-live-host]')],
            }
          );
        });
      }
    }
  }
);
