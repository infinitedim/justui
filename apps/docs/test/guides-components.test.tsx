import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  FormValidationDemo,
  PresetCompare,
  TintPreview,
  TouchTargetOverlay,
} from '@/components/docs/guides';
import { guidesTranslations } from '@/lib/constants/guides-translations';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';

describe('getGuidesDictionary', () => {
  it('returns en, id, and cn dictionaries and falls back to en for unknown locales', () => {
    expect(getGuidesDictionary('en')).toBe(guidesTranslations.en);
    expect(getGuidesDictionary('id')).toBe(guidesTranslations.id);
    expect(getGuidesDictionary('cn')).toBe(guidesTranslations.cn);
    expect(getGuidesDictionary('fr')).toBe(guidesTranslations.en);
  });
});

describe('PresetCompare', () => {
  it('renders both preset panels and toggles pressed state', () => {
    render(<PresetCompare />);
    const t = guidesTranslations.en.presetCompare;

    const region = screen.getByRole('region', { name: t.regionLabel });
    expect(
      within(region).getByRole('heading', { name: t.defaultTitle })
    ).toBeInTheDocument();
    expect(
      within(region).getByRole('heading', { name: t.neoTitle })
    ).toBeInTheDocument();
    expect(within(region).getByText(t.defaultBorder)).toBeInTheDocument();
    expect(within(region).getByText(t.neoBorder)).toBeInTheDocument();

    const applyButtons = within(region).getAllByRole('button', {
      name: t.primaryButton,
    });
    expect(applyButtons).toHaveLength(2);
    for (const button of applyButtons) {
      expect(button).not.toHaveAttribute('data-pressed');
    }

    const toggle = within(region).getByRole('checkbox', {
      name: t.pressedToggle,
    });
    fireEvent.click(toggle);

    for (const button of applyButtons) {
      expect(button).toHaveAttribute('data-pressed', 'true');
    }
  });

  it('renders Indonesian copy when lang is id', () => {
    render(<PresetCompare lang="id" />);
    const t = guidesTranslations.id.presetCompare;
    expect(
      screen.getByRole('region', { name: t.regionLabel })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: t.pressedToggle })
    ).toBeInTheDocument();
  });
});

describe('TintPreview', () => {
  it('switches between Warm, Graphite, custom hue, and brightness with copy support', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<TintPreview />);
    const t = guidesTranslations.en.tintPreview;

    expect(screen.getByText('JustTint.warm')).toBeInTheDocument();
    const preview = document.querySelector('[data-tint-preview]');
    expect(preview).toBeInTheDocument();
    expect(preview).toHaveStyle({
      backgroundColor: 'oklch(0.985 0.0035 80)',
    });

    fireEvent.click(screen.getByRole('radio', { name: t.graphiteLabel }));
    expect(screen.getByText('JustTint.graphite')).toBeInTheDocument();
    expect(preview).toHaveStyle({
      backgroundColor: 'oklch(0.985 0.0035 260)',
    });

    fireEvent.click(screen.getByRole('radio', { name: t.darkLabel }));
    expect(preview).toHaveStyle({
      backgroundColor: 'oklch(0.155 0.0035 260)',
    });

    const slider = screen.getByRole('slider', { name: t.hueLabel });
    fireEvent.change(slider, { target: { value: '145' } });
    expect(
      screen.getByText('JustTint(hue: 145, chroma: 0.0035)')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: t.copyCodeLabel }));
    expect(writeText).toHaveBeenCalledWith(
      'JustTint(hue: 145, chroma: 0.0035)'
    );
    expect(await screen.findByText(t.copied)).toBeInTheDocument();
  });

  it('renders Chinese copy via ASCII escapes when lang is cn', () => {
    render(<TintPreview lang="cn" />);
    const t = guidesTranslations.cn.tintPreview;
    expect(
      screen.getByRole('region', { name: t.regionLabel })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: t.darkLabel })
    ).toBeInTheDocument();
  });
});

describe('TouchTargetOverlay', () => {
  it('toggles visible 48x48dp hit-area boxes on all compact controls', () => {
    render(<TouchTargetOverlay />);
    const t = guidesTranslations.en.touchTarget;

    const toggle = screen.getByRole('switch', { name: t.toggleLabel });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByText(t.hitAreaNote)).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-hit-area="hidden"]')).toHaveLength(
      3
    );

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(t.hitAreaNote)).toBeInTheDocument();
    expect(document.querySelectorAll('[data-hit-area="visible"]')).toHaveLength(
      3
    );
    expect(
      screen.getByRole('button', { name: t.iconActionAria })
    ).toBeInTheDocument();
  });
});

describe('FormValidationDemo', () => {
  it('switches between idle, error, and valid states with polite announcements', () => {
    render(<FormValidationDemo />);
    const t = guidesTranslations.en.formValidation;

    const status = screen.getByRole('status', { name: t.announcementLabel });
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent(t.idleAnnouncement);
    expect(screen.getByText(t.emailHelper)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: t.errorLabel }));
    expect(status).toHaveTextContent(t.errorAnnouncement);
    expect(screen.getByText(t.emailError)).toBeInTheDocument();
    expect(screen.getByText(t.termsError)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: t.emailLabel })).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    fireEvent.click(screen.getByRole('radio', { name: t.validLabel }));
    expect(status).toHaveTextContent(t.validAnnouncement);
    expect(screen.getByText(t.emailValid)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: t.termsLabel })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: t.submitLabel }));
    expect(status).toHaveTextContent(t.errorAnnouncement);
  });
});
