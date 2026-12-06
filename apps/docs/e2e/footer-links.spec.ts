import { test, expect } from '@playwright/test';

test.describe('Footer links', () => {
  test('landing footer links resolve', async ({ page }) => {
    await page.goto('/en');
    const footer = page.getByRole('contentinfo');
    await expect(
      footer.getByRole('link', { name: 'Getting started' })
    ).toHaveAttribute('href', '/en/docs/quick-start');
    await expect(
      footer.getByRole('link', { name: 'CLI reference' })
    ).toHaveAttribute('href', '/en/docs/cli-setup');
    await expect(footer.getByRole('link', { name: 'Presets' })).toHaveAttribute(
      'href',
      '/en/docs/guides/custom-theme'
    );
    await expect(footer.getByRole('link', { name: 'Theming' })).toHaveAttribute(
      'href',
      '/en/docs/theming'
    );
    await expect(footer.getByRole('link', { name: 'Actions' })).toHaveAttribute(
      'href',
      '/en/docs/components#runner-actions'
    );
    await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/infinitedim/justui'
    );

    const quickStartResponse = await page.request.get('/en/docs/quick-start');
    expect(quickStartResponse.status()).toBe(200);
    const componentsResponse = await page.request.get('/en/docs/components');
    expect(componentsResponse.status()).toBe(200);

    await footer.getByRole('link', { name: 'Actions' }).click();
    await expect(page).toHaveURL(/\/en\/docs\/components#runner-actions$/);
  });

  test('Indonesian installation link from the introduction page stays in id locale', async ({
    page,
  }) => {
    await page.goto('/id/docs/introduction');
    // Scoped to the article body: the sidebar nav and "related pages" card
    // also render an "Instalasi" link, but this in-prose one is the fix
    // under test (it used to be an absolute, locale-less /docs/installation
    // link that redirected Indonesian readers to the English page).
    const installLink = page
      .locator('#nd-page')
      .getByRole('link', { name: 'Instalasi', exact: true });
    await installLink.click();
    await expect(page).toHaveURL('/id/docs/installation');
  });
});
