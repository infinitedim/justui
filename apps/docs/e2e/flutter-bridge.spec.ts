import { expect, test, type Page } from '@playwright/test';
import {
  blockFlutter,
  flutterSettled,
  hasFlutterBundle,
  visitAs,
} from './helpers';

/**
 * The Flutter bridge on the 404 (`/en/buton`): the button part is the real
 * JustButton from apps/showcase, mounted over its React fallback.
 */

const PATH = '/en/buton';

/** Console errors, minus the expected 404s of the 404 page and favicon. */
function collectErrors(page: Page): Array<string> {
  const errors: Array<string> = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    const expected404 =
      message.text().includes('status of 404') &&
      /\/buton$|\/favicon\.ico$/.test(url);
    if (!expected404) errors.push(message.text());
  });
  return errors;
}

/** The live part, its state and the button Flutter exposes to AT. */
function livePart(page: Page) {
  const part = page.locator('[data-live-part="button"]');
  return {
    part,
    button: part
      .locator('[data-live-host]')
      .getByRole('button', { name: 'Save changes', exact: true }),
  };
}

test.describe('Flutter bridge on the 404', () => {
  test(
    'mounts the real button with no errors, globals or third parties',
    { tag: '@flutter' },
    async ({ page, baseURL }) => {
      test.skip(
        !hasFlutterBundle(),
        'no Flutter bundle: run bun run flutter:build'
      );
      const errors = collectErrors(page);
      const foreign: Array<string> = [];
      page.on('request', (request) => {
        const url = request.url();
        if (!/^(data|blob):/.test(url) && !url.startsWith(baseURL ?? '')) {
          foreign.push(url);
        }
      });
      await visitAs(page, 'default', 'light');
      await page.goto(PATH);
      await flutterSettled(page);
      const { part, button } = livePart(page);
      await expect(part).toHaveAttribute('data-state', 'live');
      await expect(button).toBeVisible();
      await expect(page).toHaveTitle('Part not found | JustUI');
      const globals = await page.evaluate(() =>
        Object.keys(window).filter((key) =>
          key.toLowerCase().includes('flutter')
        )
      );
      expect(globals.sort()).toEqual(['_flutter', '_flutter_skwasmInstance']);
      expect(foreign).toEqual([]);
      expect(errors).toEqual([]);
    }
  );

  test('keeps the React part when Flutter cannot load', async ({ page }) => {
    await blockFlutter(page);
    await visitAs(page, 'default', 'light');
    await page.goto(PATH);
    const { part } = livePart(page);
    await expect(
      part.getByRole('button', { name: 'Save changes', exact: true })
    ).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(part).toHaveAttribute('data-state', 'fallback');
  });

  test(
    'Tab moves through the live part in page order, both ways',
    { tag: '@flutter' },
    async ({ page }) => {
      test.skip(
        !hasFlutterBundle(),
        'no Flutter bundle: run bun run flutter:build'
      );
      await visitAs(page, 'default', 'light');
      await page.goto(PATH);
      await flutterSettled(page);
      const { button } = livePart(page);
      const github = page.getByRole('link', { name: 'GitHub' });
      const copy = page.getByRole('button', { name: 'Copy justui add button' });
      await github.focus();
      await page.keyboard.press('Tab');
      await expect(button).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(copy).toBeFocused();
      // The next part (badge) has no control: its view is not a Tab stop.
      await page.keyboard.press('Tab');
      await expect(
        page.getByRole('button', { name: 'Copy justui add badge' })
      ).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(copy).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(button).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(github).toBeFocused();
    }
  );
});

async function expectDayButtonsInHost(
  part: ReturnType<Page['locator']>
): Promise<void> {
  const host = part.locator('[data-live-host]');
  const day = part.getByRole('button', { name: /^October 31, 2025/ });
  await expect(day).toBeVisible();
  const days = await part
    .getByRole('button', { name: /^October \d+, 2025/ })
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { top, right, bottom, left } = button.getBoundingClientRect();
        return { top, right, bottom, left };
      })
    );
  const bounds = await host.boundingBox();
  if (!bounds) throw new Error('Missing calendar viewport');
  expect(bounds.width).toBeGreaterThanOrEqual(286);
  expect(days).toHaveLength(31);
  for (const dayBox of days) {
    expect(dayBox.left).toBeGreaterThanOrEqual(bounds.x);
    expect(dayBox.right).toBeLessThanOrEqual(bounds.x + bounds.width);
    expect(dayBox.top).toBeGreaterThanOrEqual(bounds.y);
    expect(dayBox.bottom).toBeLessThanOrEqual(bounds.y + bounds.height);
  }
  await day.click();
}

async function expectSliderInHost(
  part: ReturnType<Page['locator']>,
  page: Page
): Promise<void> {
  const host = part.locator('[data-live-host]');
  const sliderInput = host.locator('input[type="range"][role="slider"]');
  await expect(sliderInput).toBeVisible();
  await sliderInput.focus();
  // On reused pages (e.g. width 1350 after 360), step back once so ArrowRight
  // is still exercised at each tested viewport width.
  if ((await sliderInput.getAttribute('aria-valuetext')) === '100%') {
    await page.keyboard.press('ArrowLeft');
    await expect(sliderInput).not.toHaveAttribute('aria-valuetext', '100%', {
      timeout: 5_000,
    });
  }
  for (let step = 0; step < 10; step++) {
    const current = await sliderInput.getAttribute('aria-valuetext');
    if (current === '100%') break;
    await page.keyboard.press('ArrowRight');
    await expect(sliderInput).not.toHaveAttribute(
      'aria-valuetext',
      current ?? '',
      { timeout: 5_000 }
    );
  }
  await expect(sliderInput).toHaveAttribute('aria-valuetext', '100%');
  const [hostBox, sliderBox] = await Promise.all([
    host.boundingBox(),
    sliderInput.boundingBox(),
  ]);
  if (!hostBox || !sliderBox) throw new Error('Missing slider bounds');
  expect(sliderBox.x).toBeGreaterThanOrEqual(hostBox.x);
  expect(sliderBox.x + sliderBox.width).toBeLessThanOrEqual(
    hostBox.x + hostBox.width
  );
}

const PRESETS = ['default', 'neobrutalism'] as const;
const VIEWPORT_WIDTHS = [360, 768, 1280, 1350, 1920] as const;
const CALENDAR_CHECKS = [
  ['date-picker', 336],
  ['time-picker', 280],
  ['date-range-picker', 336],
] as const;
const PART_240_CHECKS = [
  [
    '/en/toast',
    [
      ['toast', 248, 128],
      ['tabs', 248, 112],
      ['card', 248, 112],
    ],
  ],
  [
    '/en/select',
    [
      ['select', 248, 184],
      ['sheet', 248, 120],
    ],
  ],
  ['/en/input', [['input', 248, 120]]],
  ['/en/switch', [['slider', 260, 88]]],
] as const;

for (const preset of PRESETS) {
  test(
    `keeps all calendar and time controls in sight on the 404 (${preset})`,
    { tag: '@flutter' },
    async ({ page }) => {
      test.skip(
        !hasFlutterBundle(),
        'no Flutter bundle: run bun run flutter:build'
      );
      await visitAs(page, preset, 'light');
      await page.goto('/en/date-picker');
      for (const width of VIEWPORT_WIDTHS) {
        await page.setViewportSize({ width, height: 965 });
        for (const [slug, minHeight] of CALENDAR_CHECKS) {
          const part = page.locator(`[data-live-part="${slug}"]`);
          await part.scrollIntoViewIfNeeded();
          await expect(part).toHaveAttribute('data-state', 'live', {
            timeout: 30_000,
          });
          const hostBox = await part.locator('[data-live-host]').boundingBox();
          if (!hostBox) throw new Error(`Missing host box for ${slug}`);
          expect(hostBox.width).toBeGreaterThanOrEqual(286);
          expect(hostBox.height).toBeGreaterThanOrEqual(minHeight);
          if (slug !== 'time-picker') {
            await expectDayButtonsInHost(part);
          }
        }
      }
    }
  );
}

for (const preset of PRESETS) {
  for (const [path, checks] of PART_240_CHECKS) {
    test(
      `gives 240px parts enough room without clipping on ${path} (${preset})`,
      { tag: '@flutter' },
      async ({ page }) => {
        test.skip(
          !hasFlutterBundle(),
          'no Flutter bundle: run bun run flutter:build'
        );
        await visitAs(page, preset, 'light');
        await page.goto(path);
        await flutterSettled(page);
        for (const width of VIEWPORT_WIDTHS) {
          await page.setViewportSize({ width, height: 965 });
          for (const [slug, minWidth, minHeight] of checks) {
            const part = page.locator(`[data-live-part="${slug}"]`);
            await part.scrollIntoViewIfNeeded();
            await expect(part).toHaveAttribute('data-state', 'live', {
              timeout: 30_000,
            });
            const box = await part.locator('[data-live-host]').boundingBox();
            if (!box) throw new Error(`Missing host box for ${slug}`);
            expect(box.width).toBeGreaterThanOrEqual(minWidth);
            expect(box.height).toBeGreaterThanOrEqual(minHeight);
            if (slug === 'slider' && (width === 360 || width === 1350)) {
              await expectSliderInHost(part, page);
            }
          }
        }
      }
    );
  }
}

test.describe(
  'Flutter bridge on the 404: theme and layout',
  { tag: '@flutter' },
  () => {
    test.skip(
      !hasFlutterBundle(),
      'no Flutter bundle: run bun run flutter:build'
    );

    test('follows the theme switch, the preset and the locale', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await visitAs(page, 'neobrutalism', 'light');
      await page.goto('/id/buton');
      await flutterSettled(page);
      const part = page.locator('[data-live-part="button"]');
      await expect(
        part
          .locator('[data-live-host]')
          .getByRole('button', { name: 'Simpan perubahan', exact: true })
      ).toBeVisible();
      await page.getByRole('button', { name: 'Ganti ke mode gelap' }).click();
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      await expect(page.locator('html')).not.toHaveAttribute(
        'data-theme-switching'
      );
      await expect(part).toHaveAttribute('data-state', 'live');
      await expect(page.locator('body > canvas')).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('the swap shifts no layout and respects reduced motion', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(() => {
        // Count only shifts from the swap: the window opens once the fonts
        // are in and Flutter has attached a view. Earlier shifts (the font
        // swap, the 404 picking its parts from the path) are page load; they
        // move a part along with its row and are not the swap's doing.
        const shifts: Array<string> = [];
        Reflect.set(window, '__liveShifts', shifts);
        let opened = Number.POSITIVE_INFINITY;
        const views = new MutationObserver(() => {
          if (!document.querySelector('[data-live-host] flutter-view')) return;
          views.disconnect();
          void (async () => {
            await document.fonts.ready;
            opened = performance.now();
            Reflect.set(window, '__liveWindowOpened', true);
          })();
        });
        views.observe(document, { childList: true, subtree: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.startTime < opened) continue;
            const sources: Array<{ node?: Node | null }> =
              Reflect.get(entry, 'sources') ?? [];
            for (const source of sources) {
              const node = source.node;
              if (node instanceof Element && node.closest('[data-live-part]')) {
                shifts.push(node.tagName);
              }
            }
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await visitAs(page, 'default', 'light');
      await page.goto(PATH);
      await flutterSettled(page);
      // The window must have opened, or the check below proves nothing.
      expect(
        await page.evaluate(() => Reflect.get(window, '__liveWindowOpened'))
      ).toBe(true);
      expect(
        await page.evaluate(() => Reflect.get(window, '__liveShifts'))
      ).toEqual([]);
      const duration = await livePart(page)
        .part.locator('[data-live-host]')
        .evaluate((host) => getComputedStyle(host).transitionDuration);
      // The global reduced-motion rule sets 0.01ms: effectively instant.
      expect(parseFloat(duration)).toBeLessThan(0.001);
    });
  }
);

test.describe('Flutter bridge on touch screens', { tag: '@flutter' }, () => {
  test.skip(
    !hasFlutterBundle(),
    'no Flutter bundle: run bun run flutter:build'
  );
  test.use({
    viewport: { width: 390, height: 600 },
    hasTouch: true,
    isMobile: true,
  });

  test('a vertical swipe over the live part scrolls the page', async ({
    page,
    context,
  }) => {
    await visitAs(page, 'default', 'light');
    await page.goto(PATH);
    const { part } = livePart(page);
    await part.scrollIntoViewIfNeeded();
    // Parts far below the fold never load on this viewport, so wait for
    // this one instead of every part (flutterSettled).
    await expect(part).toHaveAttribute('data-state', 'live', {
      timeout: 30_000,
    });
    const box = await part.locator('[data-live-host]').boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    const before = await page.evaluate(() => window.scrollY);
    const cdp = await context.newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height * 0.8;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    });
    for (let step = 1; step <= 10; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y - step * 15 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(before + 50);
  });
});

test.describe(
  'Flutter bridge on the components page',
  { tag: '@flutter' },
  () => {
    test.skip(
      !hasFlutterBundle(),
      'no Flutter bundle: run bun run flutter:build'
    );

    test('mounts parts near the viewport and removes them after they leave', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await visitAs(page, 'default', 'light');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/en/docs/components');
      const first = page.locator('[data-live-part="button"]');
      const last = page.locator('[data-live-part="separator"]');
      await expect(first).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      await expect(last).toHaveAttribute('data-state', 'fallback');
      await last.scrollIntoViewIfNeeded();
      await expect(last).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      // Views that left the viewport go away after a short grace period.
      await expect(first.locator('flutter-view')).toHaveCount(0, {
        timeout: 10_000,
      });
      expect(errors).toEqual([]);
    });

    test('every view has the same size and its scene is not cut off', async ({
      page,
    }) => {
      await visitAs(page, 'neobrutalism', 'dark');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/en/docs/components');
      const calendar = page.locator('[data-live-part="date-picker"]');
      await calendar.evaluate((part) =>
        part.scrollIntoView({ block: 'center' })
      );
      await expect(calendar).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      const sizes = await page.locator('flutter-view').evaluateAll((views) =>
        views.map((view) => {
          const box = view.getBoundingClientRect();
          return `${Math.round(box.width)}x${Math.round(box.height)}`;
        })
      );
      expect(new Set(sizes)).toEqual(new Set(['320x344']));
      // The last day of the month sits at the bottom of the calendar: it is
      // exposed (so drawn) inside the visible part box.
      const box = await calendar.boundingBox();
      const day = await calendar
        .getByRole('button', { name: /^October 31, 2025/ })
        .boundingBox();
      expect(box && day && day.y + day.height <= box.y + box.height).toBe(true);
    });
  }
);

test.describe(
  'Flutter bridge live slider and resizable semantics',
  { tag: '@flutter' },
  () => {
    test.skip(
      !hasFlutterBundle(),
      'no Flutter bundle: run bun run flutter:build'
    );

    test('live slider and resizable expose localized aria-label and respond to keyboard', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await visitAs(page, 'default', 'light');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/en/docs/components');

      const sliderPart = page.locator('[data-live-part="slider"]');
      await sliderPart.evaluate((node) =>
        node.scrollIntoView({ block: 'center' })
      );
      await expect(sliderPart).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      const sliderInput = sliderPart.locator(
        '[data-live-host] input[type="range"][role="slider"]'
      );
      await expect(sliderInput).toHaveAttribute('aria-label', 'Volume');
      await expect(sliderInput).toHaveAttribute('aria-valuetext', '60%');
      await sliderInput.focus();
      await page.keyboard.press('ArrowRight');
      await expect(sliderInput).toHaveAttribute('aria-valuetext', '65%');

      const resizablePart = page.locator('[data-live-part="resizable"]');
      await resizablePart.evaluate((node) =>
        node.scrollIntoView({ block: 'center' })
      );
      await expect(resizablePart).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      const splitterInput = resizablePart.locator(
        '[data-live-host] input[type="range"][role="slider"]'
      );
      await expect(splitterInput).toHaveAttribute(
        'aria-label',
        'Panel divider 1'
      );
      await expect(splitterInput).toHaveAttribute('aria-valuetext', '40%');

      await page.goto('/id/docs/components');
      const idResizable = page.locator('[data-live-part="resizable"]');
      await idResizable.evaluate((node) =>
        node.scrollIntoView({ block: 'center' })
      );
      await expect(idResizable).toHaveAttribute('data-state', 'live', {
        timeout: 30_000,
      });
      const idSplitter = idResizable.locator(
        '[data-live-host] input[type="range"][role="slider"]'
      );
      await expect(idSplitter).toHaveAttribute('aria-label', 'Pemisah panel 1');
      await expect(idSplitter).toHaveAttribute('aria-valuetext', '40%');
      expect(errors).toEqual([]);
    });
  }
);

/** Scrolls a live part into view and waits until Flutter mounts it. */
async function mountLivePart(page: Page, slug: string) {
  const part = page.locator(`[data-live-part="${slug}"]`);
  await part.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await expect(part).toHaveAttribute('data-state', 'live', {
    timeout: 30_000,
  });
  return part;
}

test.describe(
  'Flutter bridge live navigation, scroll-area, and time-picker',
  { tag: '@flutter' },
  () => {
    test.skip(
      !hasFlutterBundle(),
      'no Flutter bundle: run bun run flutter:build'
    );

    test('mounts live EN tabs, bottom-nav, sidebar, scroll-area, and time-picker', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await visitAs(page, 'default', 'light');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/en/docs/components');

      const timePicker = await mountLivePart(page, 'time-picker');
      await expect(
        timePicker.locator(
          '[data-live-host] input[type="range"][role="slider"][aria-label="Hour"]'
        )
      ).toBeVisible();

      const tabs = await mountLivePart(page, 'tabs');
      const accountTab = tabs
        .locator('[data-live-host]')
        .getByRole('tab', { name: 'Account', exact: true });
      const billingTab = tabs
        .locator('[data-live-host]')
        .getByRole('tab', { name: 'Billing', exact: true });
      await expect(accountTab).toHaveAttribute('aria-selected', 'true');
      await accountTab.focus();
      await page.keyboard.press('ArrowRight');
      await expect(billingTab).toHaveAttribute('aria-selected', 'true');

      const bottomNav = await mountLivePart(page, 'bottom-nav');
      await expect(
        bottomNav
          .locator('[data-live-host]')
          .getByRole('button', { name: 'Home', exact: true })
      ).toBeVisible();

      const sidebar = await mountLivePart(page, 'sidebar');
      await expect(
        sidebar
          .locator('[data-live-host]')
          .getByRole('button', { name: 'Components', exact: true })
      ).toBeVisible();

      const scrollArea = await mountLivePart(page, 'scroll-area');
      await expect(
        scrollArea.locator(
          '[data-live-host] [aria-label="Scrollable component paths"]'
        )
      ).toBeVisible();

      expect(errors).toEqual([]);
    });

    test('exposes localized ID semantics on live time-picker and tabs', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await visitAs(page, 'default', 'light');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/id/docs/components');

      const idTimePicker = await mountLivePart(page, 'time-picker');
      await expect(
        idTimePicker.locator(
          '[data-live-host] input[type="range"][role="slider"][aria-label="Jam"]'
        )
      ).toBeVisible();

      const idTabs = await mountLivePart(page, 'tabs');
      await expect(
        idTabs
          .locator('[data-live-host]')
          .getByRole('tab', { name: 'Akun', exact: true })
      ).toBeVisible();

      expect(errors).toEqual([]);
    });
  }
);

test.describe(
  'Flutter bridge assets and HTTP headers',
  { tag: '@flutter' },
  () => {
    test.skip(
      !hasFlutterBundle(),
      'no Flutter bundle: run bun run flutter:build'
    );

    test('delivers production isolation headers and starts a Flutter worker', async ({
      page,
    }) => {
      const workers: Array<string> = [];
      page.on('worker', (worker) => workers.push(worker.url()));
      await visitAs(page, 'default', 'light');
      const response = await page.goto(PATH);
      const headers = response?.headers();

      expect(headers?.['cross-origin-opener-policy']).toBe('same-origin');
      expect(headers?.['cross-origin-embedder-policy']).toBe('credentialless');
      expect(headers?.['x-dns-prefetch-control']).toBe('on');
      expect(headers?.['content-security-policy']).toContain(
        'upgrade-insecure-requests'
      );
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
      await expect
        .poll(() => workers.some((url) => url.startsWith('blob:')))
        .toBe(true);
    });

    test('serves zero /flutter/ 404s and splits Cache-Control with CSP intact', async ({
      page,
    }) => {
      const failed: Array<string> = [];
      const seen = new Map<string, Record<string, string>>();
      page.on('response', (response) => {
        const pathname = new URL(response.url()).pathname;
        if (!pathname.startsWith('/flutter/')) return;
        if (response.status() >= 400) {
          failed.push(`${response.status()} ${pathname}`);
        }
        seen.set(pathname, response.headers());
      });
      await visitAs(page, 'default', 'light');
      await page.goto(PATH);
      await flutterSettled(page);

      expect(failed).toEqual([]);
      const paths = [...seen.keys()];
      const mainWasm = paths.find((p) =>
        /^\/flutter\/main\.dart\.[0-9a-f]{8}\.wasm$/.test(p)
      );
      const mainMjs = paths.find((p) =>
        /^\/flutter\/main\.dart\.[0-9a-f]{8}\.mjs$/.test(p)
      );
      const hashedAsset = paths.find((p) => p.startsWith('/flutter/assets/'));
      expect(mainWasm).toBeDefined();
      expect(mainMjs).toBeDefined();
      expect(hashedAsset).toBeDefined();

      for (const immutablePath of [mainWasm!, mainMjs!, hashedAsset!]) {
        const headers = seen.get(immutablePath);
        expect(headers?.['cache-control']).toBe(
          'public, max-age=31536000, immutable'
        );
        expect(headers?.['content-security-policy']).toBeDefined();
      }

      const bootstrapHeaders = seen.get('/flutter/flutter_bootstrap.js');
      expect(bootstrapHeaders?.['cache-control']).toBe(
        'public, max-age=0, must-revalidate'
      );
      expect(bootstrapHeaders?.['content-security-policy']).toBeDefined();

      const skwasmPaths = paths.filter((p) =>
        /^\/flutter\/canvaskit\/[0-9a-f]{8}\//.test(p)
      );
      expect(skwasmPaths.length).toBeGreaterThanOrEqual(2);
      expect(
        paths.filter((p) => /^\/flutter\/canvaskit\/[^/]+\.[a-z]+$/.test(p))
      ).toEqual([]);
      for (const skwasmPath of skwasmPaths) {
        const skwasmHeaders = seen.get(skwasmPath);
        expect(skwasmHeaders?.['cache-control']).toBe(
          'public, max-age=31536000, immutable'
        );
        expect(skwasmHeaders?.['content-security-policy']).toBeDefined();
      }
    });
  }
);
