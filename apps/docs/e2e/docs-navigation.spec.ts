import { expect, test } from '@playwright/test';

const sidebar = '#nd-sidebar';
const drawer = '#nd-sidebar-mobile';

test('stacks section links and moves a single highlight between them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/docs/introduction');
  const nav = page.locator(sidebar).getByRole('navigation', { name: 'Docs' });
  const sections = ['Get Started', 'Components', 'Tokens', 'Guides'].map(
    (name) => nav.getByRole('link', { name, exact: true })
  );
  const firstBounds = await sections[0]?.boundingBox();
  expect(firstBounds).not.toBeNull();
  for (const [index, link] of sections.entries()) {
    const bounds = await link.boundingBox();
    expect(bounds?.x).toBe(firstBounds?.x);
    expect(bounds?.width).toBe(firstBounds?.width);
    expect(bounds?.y).toBe(
      (firstBounds?.y ?? 0) + index * (firstBounds?.height ?? 0)
    );
  }

  const highlight = nav.locator('[data-section-highlight]');
  await expect(highlight).toHaveCount(1);
  const inspectHighlight = async (name: string) => {
    const link = nav.getByRole('link', { name, exact: true });
    const bounds = await link.boundingBox();
    await expect
      .poll(async () => (await highlight.boundingBox())?.y)
      .toBe(bounds?.y);
  };
  await expect(highlight).toHaveCSS('opacity', '0');
  await nav.getByRole('link', { name: 'Components', exact: true }).hover();
  await expect(highlight).toHaveCSS('opacity', '1');
  await inspectHighlight('Components');
  await nav.getByRole('link', { name: 'Guides' }).hover();
  await expect(highlight).toHaveCSS('transition-duration', '0.18s');
  await inspectHighlight('Guides');
  const current = nav.getByRole('link', { name: 'Get Started' });
  await expect(current).toHaveAttribute('aria-current', 'location');
  await page.mouse.move(700, 200);
  await expect(highlight).toHaveCSS('opacity', '0');

  await current.focus();
  await expect(highlight).toHaveCSS('opacity', '1');
  await inspectHighlight('Get Started');
  await current.press('Tab');
  await expect(
    nav.getByRole('link', { name: 'Components', exact: true })
  ).toBeFocused();
  await expect(highlight).toHaveCSS('opacity', '1');
  await inspectHighlight('Components');
  await page.keyboard.press('Shift+Tab');
  await expect(current).toBeFocused();
  await expect(highlight).toHaveCSS('opacity', '1');
  await inspectHighlight('Get Started');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(highlight).toHaveCSS('transition-property', 'none');
  await nav.getByRole('link', { name: 'Tokens' }).hover();
  await expect(highlight).toHaveCSS('opacity', '1');
  await inspectHighlight('Tokens');
});

test('moves a single sliding highlight across sidebar page links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/docs/introduction');
  const list = page.locator(
    `${sidebar} [data-radix-scroll-area-viewport] > div[role="presentation"]`
  );
  const highlight = list.locator('[data-sidebar-item-highlight]');
  await expect(highlight).toHaveCount(1);
  const check = async (name: string) => {
    const link = list.getByRole('link', { name, exact: true });
    const bounds = await link.boundingBox();
    await expect
      .poll(async () => Math.round((await highlight.boundingBox())?.y ?? -1))
      .toBe(Math.round(bounds?.y ?? -2));
    await expect
      .poll(async () =>
        Math.round((await highlight.boundingBox())?.height ?? -1)
      )
      .toBe(Math.round(bounds?.height ?? -2));
  };

  await expect(highlight).toHaveCSS('opacity', '0');
  await list.getByRole('link', { name: 'Installation', exact: true }).hover();
  await expect(highlight).toHaveCSS(
    'transition-duration',
    '0.18s, 0.18s, 0.15s'
  );
  await expect(highlight).toHaveCSS('opacity', '1');
  await check('Installation');
  await list
    .getByRole('link', { name: 'Theming System & Customization', exact: true })
    .hover();
  await check('Theming System & Customization');
  await page.mouse.move(700, 200);
  await expect(highlight).toHaveCSS('opacity', '0');

  const intro = list.getByRole('link', { name: 'Introduction', exact: true });
  await intro.focus();
  await intro.press('Tab');
  await expect(
    list.getByRole('link', { name: 'Installation', exact: true })
  ).toBeFocused();
  await expect(highlight).toHaveCSS('opacity', '1');
  await check('Installation');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(highlight).toHaveCSS('transition-property', 'none');
  await list.getByRole('link', { name: 'Quick Start', exact: true }).hover();
  await expect(highlight).toHaveCSS('opacity', '1');
  await check('Quick Start');
});

test('switches sections and keeps the catalog link outside the scrolling page list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/docs/introduction');
  const nav = page.locator(sidebar).getByRole('navigation', { name: 'Docs' });
  await expect(nav.getByRole('link', { name: 'Get Started' })).toHaveAttribute(
    'aria-current',
    'location'
  );
  await expect(
    page
      .locator(sidebar)
      .getByRole('link', { name: 'Introduction', exact: true })
  ).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('link', { name: 'Components', exact: true }).click();
  await expect(page).toHaveURL('/en/docs/components/button');
  await expect(
    nav.getByRole('link', { name: 'Components', exact: true })
  ).toHaveAttribute('aria-current', 'location');
  await expect(
    page
      .locator(sidebar)
      .getByRole('link', { name: 'Introduction', exact: true })
  ).toHaveCount(0);
  await expect(
    page.locator(sidebar).getByRole('link', { name: 'Button', exact: true })
  ).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('link', { name: 'Tokens', exact: true }).click();
  await expect(page).toHaveURL('/en/docs/tokens/colors');
  await nav.getByRole('link', { name: 'Guides', exact: true }).click();
  await expect(page).toHaveURL('/en/docs/guides/copy-paste-workflow');
  await nav.getByRole('link', { name: 'All Components' }).click();
  await expect(page).toHaveURL('/en/docs/components');
});

test('opens a tablet sidebar on demand with the existing keyboard control', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('/en/docs/components/button');
  const layout = page.locator('#nd-docs-layout');
  await expect(layout).toHaveAttribute('data-sidebar-collapsed', 'true');
  const article = page.locator('#nd-page');
  await expect
    .poll(async () => (await article.boundingBox())?.width ?? 0)
    .toBeGreaterThan(700);
  const panel = page.locator('[data-sidebar-panel]');
  const toc = page.locator('[data-toc-popover]');
  await expect(panel).toHaveCSS('position', 'sticky');
  const panelBounds = await panel.boundingBox();
  const tocBounds = await toc.boundingBox();
  expect(panelBounds).not.toBeNull();
  expect(tocBounds).not.toBeNull();
  expect((panelBounds?.x ?? 0) + (panelBounds?.width ?? 0)).toBeLessThanOrEqual(
    tocBounds?.x ?? 0
  );
  await page.mouse.wheel(0, 500);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
  await expect(panel).toBeInViewport();
  const scrolledPanel = await panel.boundingBox();
  const scrolledToc = await toc.boundingBox();
  expect(scrolledPanel).not.toBeNull();
  expect(scrolledToc).not.toBeNull();
  expect(scrolledPanel?.y).toBeCloseTo(scrolledToc?.y ?? 0);
  expect(scrolledPanel?.y).toBeCloseTo(0);
  expect((scrolledToc?.x ?? 0) + (scrolledToc?.width ?? 0)).toBeLessThanOrEqual(
    768
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    768
  );
  const trigger = panel.locator('button[aria-controls="nd-sidebar"]');
  await trigger.focus();
  await trigger.press('Enter');
  await expect(layout).toHaveAttribute('data-sidebar-collapsed', 'false');
  await expect(
    page.locator(sidebar).getByRole('navigation', { name: 'Docs' })
  ).toBeVisible();
  await page.keyboard.press('Control+b');
  await expect(layout).toHaveAttribute('data-sidebar-collapsed', 'true');
});

test('shows localized sections in the mobile drawer and closes after navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/id/docs/introduction');
  const open = page.locator(
    '#nd-subnav button[aria-controls="nd-sidebar-mobile"]'
  );
  await open.press('Enter');
  const nav = page
    .locator(drawer)
    .getByRole('navigation', { name: 'Dokumentasi' });
  await expect(nav.getByRole('link', { name: 'Mulai' })).toHaveAttribute(
    'aria-current',
    'location'
  );
  await expect(nav.getByRole('link', { name: 'Semua Komponen' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Mulai' })).toBeInViewport({
    ratio: 1,
  });
  const rows = await nav.getByRole('link').evaluateAll((links) =>
    links.slice(0, 4).map((link) => {
      const { x, y, height } = link.getBoundingClientRect();
      return { name: link.textContent, x, y, height };
    })
  );
  expect(rows.map((row) => row.name)).toEqual([
    'Mulai',
    'Komponen',
    'Tokens',
    'Panduan',
  ]);
  for (const [index, row] of rows.entries()) {
    expect(row.x).toBe(rows[0]?.x);
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(row.y).toBe((rows[0]?.y ?? 0) + index * (rows[0]?.height ?? 0));
  }
  await nav.getByRole('link', { name: 'Komponen', exact: true }).click();
  await expect(page).toHaveURL('/id/docs/components/button');
  await expect(page.locator(drawer)).toBeHidden();
});

test('keeps previous and next navigation across documentation sections', async ({
  page,
}) => {
  await page.goto('/en/docs/theming');
  const next = page.locator(
    '#nd-page > div > a[href="/en/docs/components/button"]'
  );
  await expect(next).toHaveCount(1);
  await next.click();
  await expect(page).toHaveURL('/en/docs/components/button');
  await expect(
    page.locator('#nd-page > div > a[href="/en/docs/theming"]')
  ).toHaveCount(1);
});
