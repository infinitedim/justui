import { expect, test } from '@playwright/test';

const sidebar = '#nd-sidebar';
const drawer = '#nd-sidebar-mobile';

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
  await expect(page).toHaveURL('/en/docs/guides/accessibility');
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
