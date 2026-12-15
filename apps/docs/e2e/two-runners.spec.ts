import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockFlutter, fontsReady, PRESETS, THEMES, visitAs } from './helpers';

function runners(page: Page) {
  return page.getByRole('region', { name: 'Same parts, two runners.' });
}

async function openRunners(page: Page, width = 1280) {
  await blockFlutter(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/en');
  await fontsReady(page);
  const section = runners(page);
  await section.scrollIntoViewIfNeeded();
  return section;
}

async function expectInputEndpoint(section: Locator, side: 'a' | 'b') {
  await expect
    .poll(() =>
      section.evaluate((node, side) => {
        const build = node.querySelector(`[data-build="${side}"]`);
        const card = build
          ?.querySelector('[data-part=card]')
          ?.getBoundingClientRect();
        const input = build
          ?.querySelector('[data-part=input] input')
          ?.getBoundingClientRect();
        const svg = node
          .querySelector('[data-asm-svg]')
          ?.getBoundingClientRect();
        const point = node.querySelector<SVGCircleElement>(
          `[data-asm-row=input] [data-asm-side="${side}"] circle`
        );
        if (!card || !input || !svg || !point) return Infinity;
        return Math.max(
          Math.abs(
            point.cx.baseVal.value +
              svg.left -
              (side === 'a' ? card.right : card.left)
          ),
          Math.abs(
            point.cy.baseVal.value + svg.top - (input.top + input.height / 2)
          )
        );
      }, side)
    )
    .toBeLessThan(1);
}

test('fills both stages and gives offset parts short elbows at 1920px', async ({
  page,
}) => {
  const section = await openRunners(page, 1920);
  await expect(section.locator('[data-asm-row=slider] path')).toHaveCount(2);
  const layout = await section.evaluate((node) => {
    const insets = Array.from(
      node.querySelectorAll('[data-build]'),
      (build) => {
        const card = build.querySelector('[data-part=card]');
        const stage = card?.parentElement?.getBoundingClientRect();
        const bounds = card?.firstElementChild?.getBoundingClientRect();
        if (!stage || !bounds) throw new Error('Missing settings card surface');
        return [
          bounds.left - stage.left,
          stage.right - bounds.right,
          bounds.width,
        ];
      }
    );
    const elbows = Array.from(
      node.querySelectorAll<SVGPathElement>('[data-asm-row=slider] path'),
      (path) => {
        const length = path.getTotalLength();
        const start = path.getPointAtLength(0);
        const firstElbow = path.getPointAtLength(14);
        const lastElbow = path.getPointAtLength(length - 12);
        const end = path.getPointAtLength(length);
        return {
          firstRun: Math.abs(firstElbow.x - start.x),
          lastRun: Math.abs(end.x - lastElbow.x),
          rise: Math.abs(lastElbow.y - firstElbow.y),
          length: Math.abs(end.x - start.x),
        };
      }
    );
    return { insets, elbows };
  });
  for (const [left, right, width] of layout.insets) {
    expect(left).toBeCloseTo(32);
    expect(right).toBeCloseTo(32);
    expect(width).toBeCloseTo(534);
  }
  for (const elbow of layout.elbows) {
    expect(elbow.firstRun).toBeCloseTo(14);
    expect(elbow.lastRun).toBeCloseTo(12);
    expect(elbow.rise).toBeGreaterThan(2);
    expect(elbow.length).toBeLessThan(80);
  }
});

test('keeps the assembly aligned at the breakpoint and after validation', async ({
  page,
}) => {
  const section = await openRunners(page, 959);
  const svg = section.locator('[data-asm-svg]');
  const paths = svg.locator('path');
  await expect(section.locator('[data-asm-spine]')).toBeHidden();
  const traceHint = section.getByText(
    'Point at a part to find it in both builds.'
  );
  await expect(traceHint).toBeHidden();
  await expect(paths).toHaveCount(0);
  const left = section.getByRole('group', { name: 'Default' });
  const right = section.getByRole('group', { name: 'Neobrutalism' });
  const stackedLeft = await left.boundingBox();
  const stackedRight = await right.boundingBox();
  expect(stackedRight?.y ?? 0).toBeGreaterThan(stackedLeft?.y ?? 0);

  await page.setViewportSize({ width: 960, height: 900 });
  await expect(traceHint).toBeVisible();
  await expect(paths).toHaveCount(12);
  const desktopLeft = await left.boundingBox();
  const desktopRight = await right.boundingBox();
  expect(desktopRight?.y).toBe(desktopLeft?.y);
  expect(desktopRight?.x ?? 0).toBeGreaterThan(desktopLeft?.x ?? 0);
  await expect
    .poll(() =>
      section.evaluate((node) => {
        const svg = node
          .querySelector('[data-asm-svg]')
          ?.getBoundingClientRect();
        const pill = node
          .querySelector('[data-spine=input]')
          ?.getBoundingClientRect();
        const path = node.querySelector<SVGPathElement>(
          '[data-asm-row=input] [data-asm-side=a] path'
        );
        if (!svg || !pill || !path) return Infinity;
        const end = path.getPointAtLength(path.getTotalLength());
        return Math.max(
          Math.abs(svg.left + end.x - (pill.left - 6)),
          Math.abs(svg.top + end.y - (pill.top + pill.height / 2))
        );
      })
    )
    .toBeLessThan(1);
  await expectInputEndpoint(section, 'a');
  await expectInputEndpoint(section, 'b');

  const email = { name: 'Send to' };
  await left.getByRole('textbox', email).fill('bad-address');
  await expect(right.getByRole('textbox', email)).toHaveValue('bad-address');
  await expect(right.getByRole('textbox', email)).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  await right.getByRole('button', { name: 'Save' }).click();
  await expect(right.getByRole('textbox', email)).toBeFocused();
  await expect(section.getByText('Saved', { exact: true })).toHaveCount(0);
  await expectInputEndpoint(section, 'a');
  await expectInputEndpoint(section, 'b');

  const slider = left.getByRole('slider', { name: 'Alert volume' });
  const row = section.locator('[data-asm-row=slider]');
  await slider.hover();
  await expect(row).toHaveAttribute('stroke-width', '2');
  await page.mouse.move(0, 0);
  await section.getByRole('button', { name: /26 slider/ }).press('Enter');
  await expect(slider).toBeFocused();
  await expect(row).toHaveAttribute('stroke-width', '2');

  await page.setViewportSize({ width: 959, height: 900 });
  await expect(paths).toHaveCount(0);
});

test('shows and removes both toast endpoints while returning focus to Save', async ({
  page,
}) => {
  const section = await openRunners(page);
  const left = section.getByRole('group', { name: 'Default' });
  const right = section.getByRole('group', { name: 'Neobrutalism' });
  const save = right.getByRole('button', { name: 'Save' });
  await page.clock.install();
  // Activate the native switch with the keyboard; its track is decorative.
  const digest = left.getByRole('switch', { name: 'Weekly digest' });
  await digest.press('Space');
  await expect(
    right.getByRole('switch', { name: 'Weekly digest' })
  ).not.toBeChecked();
  await expect(
    section.getByText('Weekly digest is off', { exact: true })
  ).toHaveCount(2);
  await save.click();
  const pill = section.getByRole('button', { name: /31 toast/ });
  await expect(pill).toBeVisible();
  await expect(section.locator('path[data-l=toast]')).toHaveCount(2);
  await expect(section.locator('[aria-live="polite"]')).toHaveText(
    'Saved. Notification settings updated.'
  );
  await pill.focus();
  await page.clock.fastForward(4000);
  await expect(pill).toHaveCount(0);
  await expect(section.locator('path[data-l=toast]')).toHaveCount(0);
  await expect(save).toBeFocused();
});

test('finishes the leader draw when reduced motion is enabled mid-animation', async ({
  page,
}) => {
  await blockFlutter(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en');
  const svg = runners(page).locator('[data-asm-svg]');
  await expect(svg.locator('path')).toHaveCount(12);
  await svg.scrollIntoViewIfNeeded();
  const activeAnimations = () =>
    svg.evaluate((node) => node.getAnimations({ subtree: true }).length);
  await expect.poll(activeAnimations).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(activeAnimations).toBe(0);
  await expect(svg.locator('path').first()).toHaveCSS(
    'stroke-dashoffset',
    '0px'
  );
});

for (const preset of PRESETS) {
  for (const theme of THEMES) {
    test(`scans dynamic TwoRunners states (${preset}, ${theme})`, async ({
      page,
    }) => {
      await visitAs(page, preset, theme);
      const section = await openRunners(page);
      const left = section.getByRole('group', { name: 'Default' });
      await left.getByRole('switch', { name: 'Weekly digest' }).press('Space');
      await left.getByRole('button', { name: 'Save' }).click();
      await expect(section.getByText('Saved', { exact: true })).toHaveCount(2);
      const results = await new AxeBuilder({ page })
        .include('section[aria-labelledby="landing-runners"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }
}
