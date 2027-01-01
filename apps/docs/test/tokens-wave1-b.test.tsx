import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RadiusPreview } from '@/components/docs/tokens/radius-preview';
import { ShadowsPreview } from '@/components/docs/tokens/shadows-preview';
import { RADIUS_TOKENS, SHADOW_TOKENS } from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';

let activeTheme: 'light' | 'dark' = 'light';

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: activeTheme }),
}));

beforeEach(() => {
  activeTheme = 'light';
});

describe('RadiusPreview', () => {
  it('renders all 8 radius tokens, interpolates fluid values, and switches to 0px in neobrutalism', () => {
    render(<RadiusPreview />);
    const en = tokenDocsTranslations.en;
    const grid = screen.getByRole('group', { name: en.radius.gridLabel });

    for (const token of RADIUS_TOKENS) {
      expect(
        within(grid).getByRole('button', {
          name: `${en.copy}: JustRadius.${token.name}`,
        })
      ).toBeInTheDocument();
    }
    expect(within(grid).getByText('24px')).toBeInTheDocument();
    expect(within(grid).getByText('9999px')).toBeInTheDocument();
    expect(screen.queryByText(en.radius.sharpNote)).not.toBeInTheDocument();

    const slider = screen.getByRole('slider', { name: en.viewportWidth });
    fireEvent.change(slider, { target: { value: '640' } });
    expect(within(grid).getByText('1.5px')).toBeInTheDocument();
    expect(within(grid).getByText('16px')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: en.neoPreset }));
    expect(screen.getByText(en.radius.sharpNote)).toBeInTheDocument();
    expect(within(grid).getAllByText('0px')).toHaveLength(7);
    expect(within(grid).getByText('9999px')).toBeInTheDocument();
    expect(grid.closest('.theme-neobrutalism')).not.toBeNull();
  });

  it('uses Indonesian labels when lang is id', () => {
    render(<RadiusPreview lang="id" />);
    const id = tokenDocsTranslations.id;
    expect(
      screen.getByRole('group', { name: id.radius.gridLabel })
    ).toBeInTheDocument();
    expect(screen.getByText(id.radius.pillLabel)).toBeInTheDocument();
    expect(screen.getByText(id.radius.circleLabel)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: id.neoPreset }));
    expect(screen.getByText(id.radius.sharpNote)).toBeInTheDocument();
  });
});

describe('ShadowsPreview', () => {
  it('renders all 6 shadow tiers and switches between default and neobrutalism offsets', () => {
    render(<ShadowsPreview />);
    const en = tokenDocsTranslations.en;
    const grid = screen.getByRole('group', { name: en.shadows.gridLabel });

    for (const token of SHADOW_TOKENS) {
      expect(
        within(grid).getByRole('button', {
          name: `${en.copy}: shadows.${token.name}`,
        })
      ).toBeInTheDocument();
    }
    expect(within(grid).getAllByText(en.shadows.flatLabel)).toHaveLength(2);
    expect(within(grid).getByText(en.shadows.tierUse.default[1])).toBeVisible();
    expect(within(grid).getByText('e4 / 8px blur')).toBeInTheDocument();

    const mdCard = within(grid)
      .getByRole('button', { name: `${en.copy}: shadows.md` })
      .closest('div.bg-ip-raised');
    expect(mdCard).toHaveStyle({
      boxShadow: '0 4px 8px 0 rgba(17, 16, 15, 0.06)',
    });

    fireEvent.click(screen.getByRole('radio', { name: en.neoPreset }));
    expect(
      within(grid).getByText(en.shadows.tierUse.neobrutalism[1])
    ).toBeVisible();
    expect(
      within(grid).queryByText(en.shadows.tierUse.default[1])
    ).not.toBeInTheDocument();
    expect(within(grid).getByText('6px / 0px blur')).toBeInTheDocument();
    expect(within(grid).getByText('12px / 0px blur')).toBeInTheDocument();
    expect(mdCard).toHaveStyle({
      boxShadow: '6px 6px 0 0 #11100f',
    });
    expect(grid.closest('.theme-neobrutalism')).not.toBeNull();
  });

  it('uses dark ink shadow opacity in default dark mode and light offset in neobrutalism dark mode', () => {
    activeTheme = 'dark';
    render(<ShadowsPreview />);
    const en = tokenDocsTranslations.en;
    const grid = screen.getByRole('group', { name: en.shadows.gridLabel });
    const mdCard = within(grid)
      .getByRole('button', { name: `${en.copy}: shadows.md` })
      .closest('div.bg-ip-raised');
    expect(mdCard).toHaveStyle({
      boxShadow: '0 4px 8px 0 rgba(17, 16, 15, 0.40)',
    });

    fireEvent.click(screen.getByRole('radio', { name: en.neoPreset }));
    expect(mdCard).toHaveStyle({
      boxShadow: '6px 6px 0 0 #f1f0ee',
    });
  });
});

describe('ShadowsPreview interactions and locale', () => {
  it('uses the documented flat shadows.sm tier for the default press demo', () => {
    render(<ShadowsPreview />);
    const button = screen.getByRole('button', {
      name: tokenDocsTranslations.en.shadows.pressLabel,
    });
    expect(button).toHaveStyle({ boxShadow: 'none' });
  });

  it('toggles pressable demo state and applies preset-specific press transform', () => {
    render(<ShadowsPreview />);
    const en = tokenDocsTranslations.en;
    const button = screen.getByRole('button', { name: en.shadows.pressLabel });
    const demoGroup = button.parentElement;
    if (!demoGroup) throw new Error('Missing press demo container');
    const status = within(demoGroup).getByRole('status');

    expect(status).toHaveTextContent(en.shadows.restState);
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.pointerDown(button);
    expect(status).toHaveTextContent(en.shadows.pressedState);
    expect(button).toHaveStyle({
      transform: 'scale(0.97)',
      boxShadow: 'none',
    });
    fireEvent.pointerUp(button);
    expect(status).toHaveTextContent(en.shadows.restState);

    fireEvent.click(screen.getByRole('radio', { name: en.neoPreset }));
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(status).toHaveTextContent(en.shadows.pressedState);
    expect(button).toHaveStyle({
      transform: 'translate(4px, 4px)',
      boxShadow: 'none',
    });

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(status).toHaveTextContent(en.shadows.restState);
  });

  it('uses Indonesian labels when lang is id', () => {
    render(<ShadowsPreview lang="id" />);
    const id = tokenDocsTranslations.id;
    expect(
      screen.getByRole('group', { name: id.shadows.gridLabel })
    ).toBeInTheDocument();
    expect(screen.getAllByText(id.shadows.flatLabel)).toHaveLength(2);
    const button = screen.getByRole('button', { name: id.shadows.pressLabel });
    const demoGroup = button.parentElement;
    if (!demoGroup) throw new Error('Missing press demo container');
    expect(within(demoGroup).getByRole('status')).toHaveTextContent(
      id.shadows.restState
    );
  });
});
describe('ShadowsPreview hydration', () => {
  it('hydrates dark mode after matching the server-rendered light preview', async () => {
    const container = document.createElement('div');
    activeTheme = 'light';
    container.innerHTML = renderToString(<ShadowsPreview />);
    activeTheme = 'dark';
    const hydrationErrors: Array<unknown> = [];
    let unmount = () => {};

    try {
      await act(async () => {
        const root = hydrateRoot(container, <ShadowsPreview />, {
          onRecoverableError: (error) => hydrationErrors.push(error),
        });
        unmount = () => root.unmount();
      });
      expect(hydrationErrors).toEqual([]);
      expect(within(container).getByText('Dark')).toHaveTextContent('Dark');
    } finally {
      await act(async () => unmount());
    }
  });
});
