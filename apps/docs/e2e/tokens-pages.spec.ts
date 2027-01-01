import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fontsReady, visitAs } from './helpers';

const TOKEN_SLUGS = [
  'colors',
  'typography',
  'spacing',
  'radius',
  'shadows',
  'motion',
  'breakpoints',
] as const;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 768, height: 900 },
  { width: 1280, height: 800 },
] as const;

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe('Tokens docs pages', () => {
  for (const slug of TOKEN_SLUGS) {
    test(`${slug} has zero horizontal overflow at 360, 768, and 1280px`, async ({
      page,
    }) => {
      const consoleErrors: Array<string> = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      await visitAs(page, 'default', 'light');
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const res = await page.goto(`/en/docs/tokens/${slug}`);
        expect(res?.status()).toBe(200);
        await fontsReady(page);
        await assertNoHorizontalOverflow(page);
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test('all token pages pass WCAG 2.2 AA in light and dark mode', async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const theme of ['light', 'dark'] as const) {
      await visitAs(page, 'default', theme);
      for (const slug of TOKEN_SLUGS) {
        const res = await page.goto(`/en/docs/tokens/${slug}`);
        expect(res?.status()).toBe(200);
        await fontsReady(page);
        const results = await new AxeBuilder({ page })
          .withTags(WCAG_AA)
          .analyze();
        expect(
          results.violations,
          `${slug} (${theme}) has axe violations`
        ).toEqual([]);
      }
    }
  });

  test('interactive controls respond on colors, motion, and breakpoints', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto('/en/docs/tokens/colors');
    await page.getByRole('radio', { name: 'Preset parts' }).click();
    await page.getByRole('radio', { name: 'Neobrutalism' }).click();
    await expect(
      page.getByRole('button', { name: /primaryBg/i }).first()
    ).toBeVisible();

    await page.goto('/en/docs/tokens/motion');
    await page.getByRole('button', { name: /Play all/i }).click();
    await expect(page.getByRole('button', { name: /Replay/i })).toBeVisible();
    await page
      .getByRole('button', { name: /spring/i })
      .first()
      .click();
    await expect(
      page.getByRole('button', { name: /JustCurves\.spring/i })
    ).toBeVisible();

    await page.goto('/en/docs/tokens/breakpoints');
    await expect(
      page.getByRole('meter', { name: /Current window width/i })
    ).toHaveAttribute('aria-valuenow', '1280');
    await page.getByRole('button', { name: '768px' }).click();
    await expect(
      page.getByRole('meter', { name: /Simulated width/i })
    ).toHaveAttribute('aria-valuenow', '768');
    await expect(
      page.getByText('md: 768-1023px', { exact: true })
    ).toBeVisible();
  });
});

test('motion duration copy buttons align and never overlap bars', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/en/docs/tokens/motion');
  await fontsReady(page);

  const metrics = await page.evaluate(() => {
    const bars = Array.from(
      document.querySelectorAll('[data-duration-track]')
    ).filter(
      (el) => !el.getAttribute('data-duration-track')?.startsWith('curve-')
    );
    return bars.map((bar) => {
      const barWrap = bar.parentElement;
      const row = barWrap?.parentElement;
      const btn = row?.querySelector('button');
      const icon = btn?.querySelector('svg');
      const barRect = barWrap?.getBoundingClientRect();
      const btnRect = btn?.getBoundingClientRect();
      const iconRect = icon?.getBoundingClientRect();
      return {
        id: bar.getAttribute('data-duration-track'),
        btnRight: btnRect?.right ?? 0,
        iconRight: iconRect?.right ?? 0,
        barLeft: barRect?.left ?? 0,
      };
    });
  });

  expect(metrics).toHaveLength(5);
  const firstIconRight = metrics[0]?.iconRight ?? 0;
  for (const row of metrics) {
    expect(
      row.btnRight,
      `${row.id} copy button overlaps duration bar`
    ).toBeLessThanOrEqual(row.barLeft);
    expect(
      Math.abs(row.iconRight - firstIconRight),
      `${row.id} copy icon is not vertically aligned`
    ).toBeLessThanOrEqual(1);
  }
});
