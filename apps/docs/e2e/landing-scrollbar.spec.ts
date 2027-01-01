import { expect, test } from '@playwright/test';
import { visitAs } from './helpers';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const scenarios = [
  { path: '/en', theme: 'light', track: 'rgb(251, 250, 248)', status: 200 },
  { path: '/id/buton', theme: 'dark', track: 'rgb(13, 12, 10)', status: 404 },
] as const;

for (const { path, theme, track, status } of scenarios) {
  test(`uses native viewport and nested scrollbars on ${path}`, async ({
    page,
  }) => {
    await visitAs(page, 'default', theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 640 });
    expect((await page.goto(path))?.status()).toBe(status);

    const root = page.locator('html');
    await expect(root).toHaveCSS('scroll-padding-top', '72px');
    expect(
      await root.evaluate((el) => ({
        gutter: window.innerWidth - el.clientWidth,
        width: getComputedStyle(el, '::-webkit-scrollbar').width,
        track: getComputedStyle(el, '::-webkit-scrollbar-track')
          .backgroundColor,
      }))
    ).toEqual({ gutter: 14, width: '14px', track });

    // Provide real native overflow independently of the demo parts' states.
    await page.locator('[data-page-root] main').evaluate((main) => {
      const scroller = document.createElement('div');
      scroller.setAttribute('role', 'region');
      scroller.setAttribute('aria-label', 'Native scroll fixture');
      scroller.tabIndex = 0;
      scroller.style.cssText = 'width:180px;height:96px;overflow:auto';
      const content = document.createElement('div');
      content.style.height = '400px';
      scroller.append(content);
      main.prepend(scroller);
    });
    const scroller = page.getByRole('region', {
      name: 'Native scroll fixture',
    });
    expect(
      await scroller.evaluate((el) => ({
        gutter: el.getBoundingClientRect().width - el.clientWidth,
        width: getComputedStyle(el, '::-webkit-scrollbar').width,
        track: getComputedStyle(el, '::-webkit-scrollbar-track')
          .backgroundColor,
      }))
    ).toEqual({ gutter: 10, width: '10px', track: 'rgba(0, 0, 0, 0)' });

    await scroller.hover();
    await page.mouse.wheel(0, 120);
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(120);
    await scroller.press('End');
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(304);
  });
}

test('leaves the components page and the docs shell on the native viewport width', async ({
  page,
}) => {
  for (const path of ['/en/docs/components', '/en/docs/introduction']) {
    await page.goto(path);
    const width = await page
      .locator('html')
      .evaluate((el) => getComputedStyle(el, '::-webkit-scrollbar').width);
    expect(width, path).toBe('auto');
  }
});
