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
        expect(
          within(card).getByText(`Minimum width: ${token.width}px`)
        ).toBeInTheDocument();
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

  it('marks sidebar auto-collapse only through the inclusive 768px threshold', () => {
    setViewportWidth(360);
    render(<BreakpointsPreview />);
    const label = tokenDocsTranslations.en.breakpoints.sidebarMarker;
    const marker = screen
      .getByText(label)
      .closest('li')
      ?.querySelector('[aria-hidden]');
    expect(marker).toHaveClass('bg-inverse');

    setViewportWidth(768);
    expect(marker).toHaveClass('bg-inverse');

    setViewportWidth(769);
    expect(marker).not.toHaveClass('bg-inverse');
  });
});

describe('BreakpointsPreview width simulation', () => {
  it('lets readers explore width ranges and return to the live window', () => {
    setViewportWidth(360);
    render(<BreakpointsPreview />);
    const copy = tokenDocsTranslations.en.breakpoints;
    const choices = screen.getByRole('group', { name: copy.exploreWidths });

    act(() => {
      within(choices).getByRole('button', { name: '640px' }).click();
    });
    expect(
      screen.getByRole('meter', { name: copy.simulatedWidth })
    ).toHaveAttribute('aria-valuenow', '640');
    expect(screen.getByText('sm: 640-767px')).toBeInTheDocument();

    act(() => {
      within(choices).getByRole('button', { name: copy.liveWindow }).click();
    });
    expect(
      screen.getByRole('meter', { name: copy.currentViewport })
    ).toHaveAttribute('aria-valuenow', '360');
  });

  it('updates live viewport indicator on resize and clamps markers above 1536px', () => {
    setViewportWidth(800);
    render(<BreakpointsPreview />);
    const enCopy = tokenDocsTranslations.en.breakpoints;

    const meter = screen.getByRole('meter', { name: enCopy.currentViewport });
    expect(meter).toHaveAttribute('aria-valuenow', '800');
    expect(meter).toHaveAttribute('data-clamped', 'false');
    expect(screen.getByText('800px')).toBeInTheDocument();
    expect(screen.getByText('md: 768-1023px')).toBeInTheDocument();

    setViewportWidth(500);
    expect(meter).toHaveAttribute('aria-valuenow', '500');
    expect(meter).toHaveAttribute('data-clamped', 'false');
    expect(screen.getByText('500px')).toBeInTheDocument();
    expect(screen.getByText('Base: 0-639px')).toBeInTheDocument();

    setViewportWidth(1920);
    expect(meter).toHaveAttribute('aria-valuenow', '1536');
    expect(meter).toHaveAttribute('data-clamped', 'true');
    expect(meter).toHaveStyle({ left: '100%' });
    expect(screen.getByText('1920px')).toBeInTheDocument();
    expect(screen.getByText('(> 1536px)')).toBeInTheDocument();
    expect(screen.getByText('xxl: 1536px+')).toBeInTheDocument();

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
