import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  SpacingInsetsDemo,
  SpacingPreview,
} from '@/components/docs/tokens/spacing-preview';
import { TypographyPreview } from '@/components/docs/tokens/typography-preview';
import {
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';

describe('TypographyPreview', () => {
  it('updates both specimen cards and the ramp when sample text is edited', () => {
    render(<TypographyPreview />);
    const input = screen.getByRole('textbox', {
      name: tokenDocsTranslations.en.typography.sampleLabel,
    });
    expect(input).toHaveValue(
      tokenDocsTranslations.en.typography.defaultSample
    );

    fireEvent.change(input, { target: { value: 'Crisp Ink Sample' } });
    const matches = screen.getAllByText('Crisp Ink Sample');
    // 2 specimen cards + 11 typography ramp steps.
    expect(matches).toHaveLength(2 + TYPOGRAPHY_TOKENS.length);
  });

  it('toggles tabular-nums class on the specimen number blocks', () => {
    render(<TypographyPreview />);
    const toggle = screen.getByRole('switch', {
      name: tokenDocsTranslations.en.typography.tabularNums,
    });
    const numberLines = screen.getAllByText('0123456789');
    expect(numberLines).toHaveLength(2);
    for (const line of numberLines) {
      expect(line.parentElement).toHaveClass('tabular-nums');
    }

    fireEvent.click(toggle);
    for (const line of numberLines) {
      expect(line.parentElement).not.toHaveClass('tabular-nums');
      expect(line.parentElement).toHaveClass('proportional-nums');
    }
  });

  it('switches to Fluid mode and updates computed px on slider change', () => {
    render(<TypographyPreview />);
    const fluidRadio = screen.getByRole('radio', {
      name: tokenDocsTranslations.en.typography.fluidMode,
    });
    fireEvent.click(fluidRadio);

    const slider = screen.getByRole('slider', {
      name: tokenDocsTranslations.en.viewportWidth,
    });
    expect(slider).toHaveValue('1024');
    expect(screen.getByText(/48px \/ w700 \/ 1\.15/)).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '640' } });
    expect(screen.getByText(/36px \/ w700 \/ 1\.15/)).toBeInTheDocument();
  });

  it('renders localized Indonesian labels when lang is id', () => {
    render(<TypographyPreview lang="id" />);
    const idCopy = tokenDocsTranslations.id.typography;
    expect(
      screen.getByRole('textbox', { name: idCopy.sampleLabel })
    ).toHaveValue(idCopy.defaultSample);
    expect(
      screen.getByRole('switch', { name: idCopy.tabularNums })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: idCopy.staticMode })
    ).toBeInTheDocument();
  });
});

describe('SpacingPreview', () => {
  it('renders all 9 spacing bars and scales values when viewport slider changes', () => {
    render(<SpacingPreview />);
    const region = screen.getByRole('region', {
      name: tokenDocsTranslations.en.spacing.barsLabel,
    });
    for (const token of SPACING_TOKENS) {
      expect(
        within(region).getByRole('button', {
          name: new RegExp(`JustSpacing\\.${token.name}`),
        })
      ).toBeInTheDocument();
    }
    expect(within(region).getByText('64px')).toBeInTheDocument();

    const slider = screen.getByRole('slider', {
      name: tokenDocsTranslations.en.viewportWidth,
    });
    fireEvent.change(slider, { target: { value: '640' } });
    expect(within(region).getByText('48px')).toBeInTheDocument();
    expect(within(region).getByText('1.5px')).toBeInTheDocument();
  });

  it('renders Indonesian spacing region label when lang is id', () => {
    render(<SpacingPreview lang="id" />);
    expect(
      screen.getByRole('region', {
        name: tokenDocsTranslations.id.spacing.barsLabel,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('slider', {
        name: tokenDocsTranslations.id.viewportWidth,
      })
    ).toBeInTheDocument();
  });
});

describe('SpacingInsetsDemo', () => {
  it('updates live Dart snippet and padding frame when h and v sliders change', () => {
    render(<SpacingInsetsDemo />);
    expect(
      screen.getByText(
        'JustSpacing.insets(h: JustSpacing.lg, v: JustSpacing.md)'
      )
    ).toBeInTheDocument();

    const hSlider = screen.getByRole('slider', {
      name: /Horizontal \(h\)/,
    });
    const vSlider = screen.getByRole('slider', {
      name: /Vertical \(v\)/,
    });

    fireEvent.change(hSlider, { target: { value: '6' } });
    fireEvent.change(vSlider, { target: { value: '2' } });

    expect(
      screen.getByText(
        'JustSpacing.insets(h: JustSpacing.xxl, v: JustSpacing.sm)'
      )
    ).toBeInTheDocument();

    const content = screen.getByText(
      tokenDocsTranslations.en.spacing.contentLabel
    );
    expect(content.parentElement).toHaveStyle({
      paddingLeft: '32px',
      paddingRight: '32px',
      paddingTop: '8px',
      paddingBottom: '8px',
    });
  });

  it('renders Indonesian labels when lang is id', () => {
    render(<SpacingInsetsDemo lang="id" />);
    expect(
      screen.getByRole('region', {
        name: tokenDocsTranslations.id.spacing.insetsLabel,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(tokenDocsTranslations.id.spacing.contentLabel)
    ).toBeInTheDocument();
  });
});
