import { expect, test, type Locator, type Page } from '@playwright/test';
import { roles } from '@/lib/tokens.generated';
import { PRESETS, THEMES, blockFlutter, visitAs } from './helpers';

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

interface FocusRingSnapshot {
  outlineStyle: string;
  outlineWidth: string;
  outlineOffset: string;
  outlineColor: string;
  focusTokenWidth: string;
  ipFocusWidth: string;
}

async function readActiveFocusRing(
  page: Page
): Promise<FocusRingSnapshot | null> {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return null;
    const cs = getComputedStyle(active);
    return {
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineOffset: cs.outlineOffset,
      outlineColor: cs.outlineColor,
      focusTokenWidth: cs.getPropertyValue('--just-focus-ring-width').trim(),
      ipFocusWidth: cs.getPropertyValue('--ip-focus-width').trim(),
    };
  });
}

async function expectActiveFocusRing(
  page: Page,
  expectedWidth: string,
  expectedColorHex: string
): Promise<void> {
  await expect
    .poll(() => readActiveFocusRing(page))
    .toMatchObject({
      outlineStyle: 'solid',
      outlineWidth: expectedWidth,
      outlineOffset: '2px',
      outlineColor: hexToRgb(expectedColorHex),
      focusTokenWidth: expectedWidth,
    });
}

// Search input hides its ring visually while keeping outline geometry for forced-colors mode.
async function expectHiddenSearchFocusRing(page: Page): Promise<void> {
  await expect
    .poll(() => readActiveFocusRing(page))
    .toMatchObject({
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineOffset: '2px',
      outlineColor: 'rgba(0, 0, 0, 0)',
      focusTokenWidth: '2px',
    });
}

/*
 * Blink snaps fractional 2.5px outline widths down to 2px at 1x/2x DPR in
 * getComputedStyle(el).outlineWidth while preserving the exact 2.5px token.
 * Verify both the --just-focus-ring-width / --ip-focus-width custom props
 * (required by ink_paper.tokens.json & FR-6.4) and the painted outline.
 */
async function expectNeobrutalismFocusRing(
  page: Page,
  expectedColorHex: string
): Promise<void> {
  await expect
    .poll(() => readActiveFocusRing(page))
    .toMatchObject({
      outlineStyle: 'solid',
      outlineOffset: '2px',
      outlineColor: hexToRgb(expectedColorHex),
      focusTokenWidth: '2.5px',
      ipFocusWidth: '2.5px',
    });
  const snap = await readActiveFocusRing(page);
  expect(['2px', '2.5px']).toContain(snap?.outlineWidth);
  expect(parseFloat(snap?.outlineWidth ?? '0')).toBeGreaterThanOrEqual(2);
}

async function expectBorderAtLeast1px(locator: Locator): Promise<void> {
  const border = await locator.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      style: cs.borderTopStyle,
      width: parseFloat(cs.borderTopWidth),
    };
  });
  expect(border.style).not.toBe('none');
  expect(border.width).toBeGreaterThanOrEqual(1);
}

test.describe('AC-0.2 and AC-6.4 Fumadocs body token mappings', () => {
  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      test(`body maps background and primary to the Ink and Paper roles (${preset}, ${theme})`, async ({
        page,
      }) => {
        await visitAs(page, preset, theme);
        await page.goto('/en/docs/introduction');
        const { background, canvas, primary } = await page.evaluate(() => {
          const style = getComputedStyle(document.body);
          return {
            background: style.getPropertyValue('--color-fd-background').trim(),
            canvas: style.getPropertyValue('--just-canvas').trim(),
            primary: style
              .getPropertyValue('--color-fd-primary')
              .trim()
              .toLowerCase(),
          };
        });
        const expectedHex = roles[theme].textPrimary.toLowerCase();
        const expectedRgb = hexToRgb(expectedHex);
        expect([expectedHex, expectedRgb]).toContain(primary);
        expect([roles[theme].canvas, hexToRgb(roles[theme].canvas)]).toContain(
          canvas
        );
        expect(background).toBe(canvas);
      });
    }
  }
});

async function isActiveFocusUnobscured(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return false;
    const rect = active.getBoundingClientRect();
    const y = rect.top + Math.min(rect.height / 2, 2);
    const visibleElement = document.elementFromPoint(
      rect.x + rect.width / 2,
      y
    );
    return active.contains(visibleElement);
  });
}

const PRESET_NAMES = {
  default: 'Default',
  neobrutalism: 'Neobrutalism',
} as const;

test.describe('V-11 Docs keyboard focus stays clear of sticky chrome', () => {
  for (const preset of PRESETS) {
    for (const theme of THEMES) {
      test(`tabs through docs header, search, and page controls (${preset}, ${theme})`, async ({
        page,
      }) => {
        await blockFlutter(page);
        await page.setViewportSize({ width: 390, height: 844 });
        await visitAs(page, preset, theme);
        await page.goto('/en/docs/introduction');

        const headerLink = page.locator('#nd-subnav a[href]').first();
        await headerLink.focus();
        await page.keyboard.press('Tab');
        await expectActiveFocusRing(page, '2px', roles[theme].focusRing);
        await expect.poll(() => isActiveFocusUnobscured(page)).toBe(true);

        await page.keyboard.press('Control+k');
        const search = page.getByRole('dialog').getByRole('combobox');
        await expect(search).toBeFocused();
        await expectHiddenSearchFocusRing(page);
        await expect.poll(() => isActiveFocusUnobscured(page)).toBe(true);
        await page.keyboard.press('Escape');

        const proseLink = page.locator('#nd-page .prose a[href]').first();
        await proseLink.focus();
        await page.keyboard.press('Tab');
        await expect(page.locator('#nd-page :focus-visible')).toBeFocused();
        await expectActiveFocusRing(page, '2px', roles[theme].focusRing);
        await expect.poll(() => isActiveFocusUnobscured(page)).toBe(true);

        await page.goto('/en/docs/components/button');
        await page
          .getByRole('radio', { name: PRESET_NAMES[preset], exact: true })
          .first()
          .focus();
        await page.keyboard.press('Tab');
        await expect(page.locator('#nd-page :focus-visible')).toBeFocused();
        await expect.poll(() => isActiveFocusUnobscured(page)).toBe(true);
      });
    }
  }
});

test.describe('AC-6.5 Focus ring geometry and color', () => {
  for (const theme of THEMES) {
    test(`tabs through landing header and search dialog with 2px focus ring (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await visitAs(page, 'default', theme);
      await page.goto('/en');

      let headerFocusCount = 0;
      for (let step = 0; step < 12; step++) {
        await page.keyboard.press('Tab');
        const inHeader = await page.evaluate(() => {
          const active = document.activeElement;
          return active instanceof HTMLElement && !!active.closest('header');
        });
        if (!inHeader) {
          if (headerFocusCount > 0) break;
          continue;
        }
        headerFocusCount += 1;
        await expectActiveFocusRing(page, '2px', roles[theme].focusRing);
      }
      expect(headerFocusCount).toBeGreaterThanOrEqual(4);

      await page.keyboard.press('Control+k');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('combobox')).toBeFocused();
      await expectHiddenSearchFocusRing(page);

      await page.keyboard.press('Tab');
      const inDialog = await page.evaluate(() => {
        const active = document.activeElement;
        return (
          active instanceof HTMLElement && !!active.closest('[role="dialog"]')
        );
      });
      expect(inDialog).toBe(true);
      await expectActiveFocusRing(page, '2px', roles[theme].focusRing);
    });
  }

  test('applies 2.5px focus ring in neobrutalism and 3px under prefers-contrast: more', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await visitAs(page, 'neobrutalism', 'light');
    await page.goto('/en/docs/components');

    const neoStage = page.locator('.theme-neobrutalism').first();
    await expect(neoStage).toBeAttached();
    const neoButtons = neoStage.locator('button:visible');
    await expect(neoButtons.first()).toBeVisible();
    await neoButtons.first().focus();
    await page.keyboard.press('Tab');
    const focusedInNeo = await page.evaluate(() => {
      const active = document.activeElement;
      return (
        active instanceof HTMLElement && !!active.closest('.theme-neobrutalism')
      );
    });
    expect(focusedInNeo).toBe(true);
    await expectNeobrutalismFocusRing(page, roles.light.focusRing);

    await page.emulateMedia({ colorScheme: 'light', contrast: 'more' });
    await expectActiveFocusRing(page, '3px', roles.light.focusRing);
    expect((await readActiveFocusRing(page))?.ipFocusWidth).toBe('3px');

    await page.goto('/en');
    await page.emulateMedia({ colorScheme: 'light', contrast: 'more' });
    await page.keyboard.press('Tab');
    const inHeader = await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof HTMLElement && !!active.closest('header');
    });
    expect(inHeader).toBe(true);
    await expectActiveFocusRing(page, '3px', roles.light.focusRing);
  });
});

async function expectForcedColorsSelectedState(
  locator: Locator
): Promise<void> {
  await expect(locator).toBeVisible();
  const state = await locator.evaluate((el) => {
    const cs = getComputedStyle(el);
    const spans = Array.from(el.querySelectorAll('span')).map((span) => {
      const spanCs = getComputedStyle(span);
      return {
        color: spanCs.color,
        backgroundColor: spanCs.backgroundColor,
      };
    });
    const svgs = Array.from(el.querySelectorAll('svg')).map((svg) => ({
      color: getComputedStyle(svg).color,
    }));
    return {
      forcedColorAdjust: cs.getPropertyValue('forced-color-adjust').trim(),
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      spans,
      svgs,
    };
  });

  expect(state.forcedColorAdjust).toBe('none');
  expect(state.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(state.backgroundColor).not.toBe(state.color);
  for (const span of state.spans) {
    expect(span.color).toBe(state.color);
    expect(span.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  }
  for (const svg of state.svgs) {
    expect(svg.color).toBe(state.color);
  }
}

test.describe('AC-6.6 Forced colors mode', () => {
  test('preserves selected-state contrast and focus in the docs playground', async ({
    page,
  }) => {
    await visitAs(page, 'default', 'light');
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/en/docs/components/button');

    const selectedPreset = page
      .getByRole('radio', { name: 'Default', exact: true, checked: true })
      .first();
    await expectForcedColorsSelectedState(selectedPreset);
    await selectedPreset.focus();
    await page.keyboard.press('Tab');
    await expect
      .poll(() => readActiveFocusRing(page))
      .toMatchObject({
        outlineStyle: 'solid',
        outlineWidth: '2px',
      });
    const highlight = await selectedPreset.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    expect((await readActiveFocusRing(page))?.outlineColor).toBe(highlight);
  });

  test('primary and inverse buttons keep at least 1px border in forced-colors: active', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.emulateMedia({ forcedColors: 'active' });

    await page.goto('/en/buton');
    const homeButton = page.getByRole('link', { name: 'Back to home' });
    await expect(homeButton).toBeVisible();
    await expectBorderAtLeast1px(homeButton);

    await page.goto('/en/docs/components');
    const kitPrimary = page
      .locator('.preset-default button')
      .filter({ hasText: 'Save changes' })
      .first();
    await expect(kitPrimary).toBeVisible();
    await expectBorderAtLeast1px(kitPrimary);
  });

  test('selected and pressed controls keep Highlight contrast and forced-color-adjust: none on /en', async ({
    page,
  }) => {
    await blockFlutter(page);
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/en');

    const selected = page.locator('[aria-selected="true"]:visible');
    const selectedCount = await selected.count();
    expect(selectedCount).toBeGreaterThan(0);
    for (let i = 0; i < selectedCount; i++) {
      await expectForcedColorsSelectedState(selected.nth(i));
    }

    const checked = page.locator('[aria-checked="true"]:visible');
    const checkedCount = await checked.count();
    expect(checkedCount).toBeGreaterThan(0);
    for (let i = 0; i < checkedCount; i++) {
      await expectForcedColorsSelectedState(checked.nth(i));
    }

    const pressed = page.locator('[aria-pressed="true"]:visible');
    const pressedCount = await pressed.count();
    expect(pressedCount).toBeGreaterThan(0);
    for (let i = 0; i < pressedCount; i++) {
      await expectForcedColorsSelectedState(pressed.nth(i));
    }
  });
});

test.describe('AC-6.7 MDX prose link underlines', () => {
  test('underlines MDX prose links while keeping navigation links un-underlined', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en/docs/introduction');

    const proseLinks = page.locator(
      '.prose a:not([data-card]):not(.not-prose):not(.not-prose *)'
    );
    const count = await proseLinks.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const link = proseLinks.nth(i);
      await expect(link).toHaveCSS('text-decoration-line', 'underline');
      await expect(link).toHaveCSS('text-underline-offset', '4px');
      await expect(link).toHaveCSS('text-decoration-thickness', '1px');
    }

    await proseLinks.first().hover();
    await expect(proseLinks.first()).toHaveCSS(
      'text-decoration-thickness',
      '2px'
    );

    const sidebarLink = page.locator('#nd-sidebar a').first();
    await expect(sidebarLink).toBeVisible();
    await expect(sidebarLink).toHaveCSS('text-decoration-line', 'none');

    await page.goto('/en');
    const navLink = page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Docs' });
    await expect(navLink).toHaveCSS('text-decoration-line', 'none');
  });
});

test.describe('P6 Shiki surface, keyword weight, and Fumadocs info role', () => {
  for (const theme of THEMES) {
    test(`renders the shared syntax palette on sunken and keeps Callout info neutral (${theme})`, async ({
      page,
    }) => {
      await visitAs(page, 'default', theme);
      await page.goto('/en/docs/theming');

      const codeBlock = page.locator('figure.shiki').first();
      await expect(codeBlock).toBeVisible();
      await expect(codeBlock).toHaveCSS(
        'background-color',
        hexToRgb(roles[theme].sunken)
      );

      const keywordSpan = page
        .locator('figure.shiki code span')
        .filter({ hasText: /^\s*final\s*$/ })
        .first();
      await expect(keywordSpan).toBeVisible();
      await expect(keywordSpan).toHaveCSS('font-weight', '500');
      await expect(keywordSpan).toHaveCSS(
        'color',
        hexToRgb(roles[theme].error)
      );
      await expect(
        codeBlock.getByText('JustThemeData', { exact: true }).first()
      ).toHaveCSS('color', hexToRgb(roles[theme].warning));
      await expect(
        codeBlock.getByText("'package:flutter/widgets.dart'", { exact: true })
      ).toHaveCSS('color', hexToRgb(roles[theme].success));

      await page.goto('/en/docs/installation');
      const fdInfo = await page.evaluate(() =>
        getComputedStyle(document.body)
          .getPropertyValue('--color-fd-info')
          .trim()
          .toLowerCase()
      );
      const expectedHex = roles[theme].textPrimary.toLowerCase();
      expect([expectedHex, hexToRgb(expectedHex)]).toContain(fdInfo);

      const calloutIcon = page.locator('div[role="none"] + svg').first();
      await expect(calloutIcon).toBeVisible();
      await expect(calloutIcon).toHaveCSS(
        'fill',
        hexToRgb(roles[theme].textPrimary)
      );

      const command = page
        .locator('figure.shiki code span')
        .filter({ hasText: /^\s*curl\s*$/ })
        .first();
      await expect(command).toHaveCSS('color', hexToRgb(roles[theme].error));
    });

    test(`uses the same syntax colors in the Dart playground (${theme})`, async ({
      page,
    }) => {
      await visitAs(page, 'default', theme);
      await page.goto('/en/docs/components/button');

      await expect(page.locator('.text-syn-type').first()).toHaveCSS(
        'color',
        hexToRgb(roles[theme].warning)
      );
      await expect(page.locator('.text-syn-string').first()).toHaveCSS(
        'color',
        hexToRgb(roles[theme].success)
      );
    });
  }
});

test.describe('P6 Shiki YAML palette', () => {
  for (const theme of THEMES) {
    test(`highlights YAML keys and values (${theme})`, async ({ page }) => {
      await visitAs(page, 'neobrutalism', theme);
      await page.goto('/en/docs/cli-setup');

      const codeBlock = page.locator('figure.shiki').first();
      await expect(codeBlock).toHaveCSS(
        'background-color',
        hexToRgb(roles[theme].sunken)
      );
      await expect(
        codeBlock.getByText('registry_url', { exact: true })
      ).toHaveCSS('color', hexToRgb(roles[theme].warning));
      await expect(codeBlock.getByText('default', { exact: true })).toHaveCSS(
        'color',
        hexToRgb(roles[theme].success)
      );
    });
  }
});
