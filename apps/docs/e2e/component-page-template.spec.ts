import { expect, test } from '@playwright/test';
import { fontsReady } from './helpers';

const cases = [
  {
    locale: 'en',
    slug: 'button',
    width: 1280,
    titleId: 'button',
    installId: 'add-to-your-project',
    playgroundId: 'playground',
  },
  {
    locale: 'id',
    slug: 'dialog',
    width: 360,
    titleId: 'dialog',
    installId: 'instalasi',
    playgroundId: 'playground',
  },
  {
    locale: 'cn',
    slug: 'input',
    width: 768,
    titleId: '\u8f93\u5165\u6846-input',
    installId: '\u6dfb\u52a0\u5230\u4f60\u7684\u9879\u76ee',
    playgroundId: '\u4ea4\u4e92\u793a\u4f8b',
  },
  {
    locale: 'en',
    slug: 'bottom-nav',
    width: 360,
    titleId: 'bottom-navigation',
    installId: 'add-to-your-project',
    playgroundId: 'playground',
  },
];

test.describe('Component page template', () => {
  for (const data of cases) {
    const { locale, slug, width, titleId, installId, playgroundId } = data;
    test(`${locale}/${slug} exposes installation before reference content at ${width}px`, async ({
      page,
      context,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}/docs/components/${slug}`);
      await fontsReady(page);

      const article = page.locator('#nd-page');
      const title = article.getByRole('heading', { level: 1 });
      await expect(title).toHaveCount(1);
      await expect(title).toHaveAttribute('id', titleId);

      const prose = article.locator('.prose').first();
      const sections = prose.locator(':scope > h2');
      await expect(sections.first()).toHaveAttribute('id', installId);
      const installation = prose.locator(':scope > figure').first();
      await expect(installation.locator('pre')).toHaveText(
        `justui add ${slug}`
      );
      await expect(installation).toBeInViewport({ ratio: 1 });

      if (playgroundId) {
        await expect(sections.nth(1)).toHaveAttribute('id', playgroundId);
        await expect(
          prose.locator(`[data-playground="${slug}"]`)
        ).toBeVisible();
      }

      if (locale === 'en') {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await installation.getByRole('button', { name: 'Copy Text' }).click();
        await expect
          .poll(() =>
            page.evaluate(async () =>
              (await navigator.clipboard.readText()).trim()
            )
          )
          .toBe(`justui add ${slug}`);
      }
    });
  }
});
