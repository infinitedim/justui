import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BreakpointsPreview } from '@/components/docs/tokens/breakpoints-preview';
import { BREAKPOINT_TOKENS } from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';

const originalInnerWidth = window.innerWidth;

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: originalInnerWidth,
  });
});

describe('BreakpointsPreview', () => {
  it('renders copy buttons for all 5 breakpoint tokens', () => {
    render(<BreakpointsPreview />);
    for (const token of BREAKPOINT_TOKENS) {
      const btn = screen.getByRole('button', {
        name: new RegExp(`JustBreakpoints\\.${token.name}`),
      });
      expect(btn).toBeInTheDocument();
      const card = btn.parentElement;
      expect(card).not.toBeNull();
      if (card) {
        expect(within(card).getByText(`${token.width}px`)).toBeInTheDocument();
      }
    }
  });

  it('renders the fluid interpolation zone label and both built-in switch markers', () => {
    render(<BreakpointsPreview />);
    const enCopy = tokenDocsTranslations.en.breakpoints;
    expect(screen.getByText(enCopy.fluidBand)).toBeInTheDocument();

    const markersRegion = screen.getByRole('region', {
      name: enCopy.markersLabel,
    });
    expect(
      within(markersRegion).getByText(enCopy.separatorMarker)
    ).toBeInTheDocument();
    expect(
      within(markersRegion).getByText(enCopy.sidebarMarker)
    ).toBeInTheDocument();
  });

  it('updates live viewport indicator on resize and clamps markers above 1536px', () => {
    setViewportWidth(800);
    render(<BreakpointsPreview />);
    const enCopy = tokenDocsTranslations.en.breakpoints;

    const meter = screen.getByRole('meter', { name: enCopy.currentViewport });
    expect(meter).toHaveAttribute('aria-valuenow', '800');
    expect(meter).toHaveAttribute('data-clamped', 'false');
    expect(screen.getByText('800px')).toBeInTheDocument();
    expect(screen.getByText('>= md')).toBeInTheDocument();

    setViewportWidth(500);
    expect(meter).toHaveAttribute('aria-valuenow', '500');
    expect(meter).toHaveAttribute('data-clamped', 'false');
    expect(screen.getByText('500px')).toBeInTheDocument();
    expect(screen.getByText('< sm')).toBeInTheDocument();

    setViewportWidth(1920);
    expect(meter).toHaveAttribute('aria-valuenow', '1536');
    expect(meter).toHaveAttribute('data-clamped', 'true');
    expect(meter).toHaveStyle({ left: '100%' });
    expect(screen.getByText('1920px')).toBeInTheDocument();
    expect(screen.getByText('(> 1536px)')).toBeInTheDocument();
    expect(screen.getByText('>= xxl')).toBeInTheDocument();

    const xxlBtn = screen.getByRole('button', {
      name: /JustBreakpoints\.xxl/,
    });
    expect(xxlBtn.parentElement).toHaveAttribute('data-active', 'true');
  });

  it('renders localized Indonesian labels when lang is id', () => {
    render(<BreakpointsPreview lang="id" />);
    const idCopy = tokenDocsTranslations.id.breakpoints;

    expect(
      screen.getByRole('region', { name: idCopy.rulerLabel })
    ).toBeInTheDocument();
    expect(screen.getByText(idCopy.currentViewport)).toBeInTheDocument();
    expect(screen.getByText(idCopy.fluidBand)).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: idCopy.markersLabel })
    ).toBeInTheDocument();
    expect(screen.getByText(idCopy.separatorMarker)).toBeInTheDocument();
    expect(screen.getByText(idCopy.sidebarMarker)).toBeInTheDocument();
  });
});
