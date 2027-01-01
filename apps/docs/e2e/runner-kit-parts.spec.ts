import { expect, test, type Locator } from '@playwright/test';
import { presetScopeClass } from '@/lib/helpers/presets';
import { PRESETS, blockFlutter, visitAs } from './helpers';

/**
 * The React runner-kit parts draw their states with Tailwind classes, and a
 * missing class leaves a part blank in a way the full-page snapshots can
 * miss (a lost check mark is far under their 1% pixel threshold). These read
 * the computed style of each state instead. Flutter is blocked, so the
 * React parts are what the page shows.
 */

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** The active-tab underline: 2px by default, 4px in neobrutalism. */
const UNDERLINE = {
  default: /0px -2px 0px 0px inset/,
  neobrutalism: /0px -4px 0px 0px inset/,
} as const;

/** The decorative box a native control draws right after its input. */
function controlBox(control: Locator): Locator {
  return control.locator(
    'xpath=following-sibling::span[@aria-hidden="true"][1]'
  );
}

/** Height in px, retried: preset classes land after hydration. */
async function expectHeight(locator: Locator): Promise<void> {
  await expect
    .poll(async () => (await locator.boundingBox())?.height ?? 0)
    .toBeGreaterThan(0);
}

for (const preset of PRESETS) {
  test.describe(`runner-kit part states (${preset})`, () => {
    test.beforeEach(async ({ page }) => {
      await blockFlutter(page);
      await visitAs(page, preset, 'light');
      await page.goto('/en/docs/components');
      await expect(
        page.locator(`.${presetScopeClass(preset)}`).first()
      ).toBeAttached();
    });

    test('a checked checkbox shows its check mark', async ({ page }) => {
      const checkbox = page.getByRole('checkbox', {
        name: 'Remember this device',
      });
      await expect(checkbox).toBeChecked();
      const check = controlBox(checkbox).locator('svg');
      await expect(check).toHaveCSS('visibility', 'visible');
    });

    test('a checked radio shows its dot', async ({ page }) => {
      const radio = page
        .getByRole('radiogroup', { name: 'Frequency' })
        .first()
        .getByRole('radio', { checked: true });
      const dot = controlBox(radio).locator('span');
      // Tailwind 4 scales with the `scale` property, not `transform`.
      await expect(dot).toHaveCSS('scale', '1');
      await expectHeight(dot);
    });

    test('an unchecked switch keeps a visible track', async ({ page }) => {
      const wifi = page.getByRole('switch', { name: 'Wi-Fi' });
      await wifi.uncheck({ force: true });
      await expect(wifi).not.toBeChecked();
      const track = controlBox(wifi);
      await expect(track).not.toHaveCSS('background-color', TRANSPARENT);
    });

    test('the active tab is underlined', async ({ page }) => {
      const tab = page
        .getByRole('tablist', { name: 'Settings sections' })
        .getByRole('tab', { selected: true });
      await expect(tab).toHaveCSS('box-shadow', UNDERLINE[preset]);
    });

    test('the current bottom-nav item has its indicator', async ({ page }) => {
      const indicator = page
        .getByRole('group', { name: 'App navigation' })
        .locator('[aria-current="page"] span[aria-hidden="true"]');
      await expectHeight(indicator);
    });

    test('the progress bar has a track', async ({ page }) => {
      const progress = page.getByRole('progressbar', { name: 'Uploading' });
      await expectHeight(progress);
    });

    test('carousel targets fit a pointer and work from the keyboard', async ({
      page,
    }) => {
      const dots = page.getByRole('group', { name: 'Slides' });
      const buttons = dots.getByRole('button', { name: /Go to slide/ });
      await expect(buttons).toHaveCount(3);
      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(24);
        expect(box?.height).toBeGreaterThanOrEqual(24);
      }
      const second = dots.getByRole('button', { name: 'Go to slide 2' });
      await second.click({ position: { x: 2, y: 2 } });
      await expect(second).toHaveAttribute('aria-current', 'true');
      await expect(page.getByText('Slide 2 of 3')).toBeVisible();

      await page.keyboard.press('Tab');
      const third = dots.getByRole('button', { name: 'Go to slide 3' });
      await expect(third).toBeFocused();
      await expect(third).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('Space');
      await expect(third).toHaveAttribute('aria-current', 'true');
      await expect(second).not.toHaveAttribute('aria-current');
      await expect(page.getByText('Slide 3 of 3')).toBeVisible();
    });
  });
}
