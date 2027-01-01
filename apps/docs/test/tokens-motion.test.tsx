import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MotionPreview } from '@/components/docs/tokens/motion-preview';
import { MotionProfilesTable } from '@/components/docs/tokens/motion-profiles-table';
import {
  CURVE_TOKENS,
  DURATION_TOKENS,
  MOTION_PROFILE_TOKENS,
  SPRING_TOKENS,
} from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';

describe('MotionPreview durations', () => {
  it('renders all 5 duration tokens, toggles play/replay, applies 5x slow-mo, and forces 0ms in reduced motion', () => {
    const { container } = render(<MotionPreview />);
    const en = tokenDocsTranslations.en;
    const section = screen.getByRole('region', {
      name: en.motion.durationsLabel,
    });

    for (const token of DURATION_TOKENS) {
      expect(
        within(section).getByRole('button', {
          name: `${en.copy}: JustDuration.${token.name}`,
        })
      ).toBeInTheDocument();
      expect(within(section).getByText(`${token.ms}ms`)).toBeInTheDocument();
    }

    const normalTrack = container.querySelector(
      '[data-duration-track="normal"]'
    );
    expect(normalTrack).toHaveStyle({ transform: 'scaleX(0)' });
    expect(normalTrack?.getAttribute('style')).toContain(
      'transition-duration: 250ms'
    );

    fireEvent.click(
      within(section).getByRole('button', { name: en.motion.playAll })
    );
    expect(
      within(section).getByRole('button', { name: en.motion.replay })
    ).toBeInTheDocument();
    expect(normalTrack).toHaveStyle({ transform: 'scaleX(1)' });

    fireEvent.click(
      within(section).getByRole('switch', { name: en.motion.slowMo })
    );
    expect(within(section).getByText('1250ms')).toBeInTheDocument();
    expect(within(section).getByText('3000ms')).toBeInTheDocument();
    expect(normalTrack?.getAttribute('style')).toContain(
      'transition-duration: 1250ms'
    );

    fireEvent.click(
      within(section).getByRole('switch', { name: en.motion.reducedPreview })
    );
    expect(within(section).getAllByText('0ms')).toHaveLength(
      DURATION_TOKENS.length
    );
    expect(normalTrack?.getAttribute('style')).toContain(
      'transition-duration: 0ms'
    );
  });
});

describe('MotionPreview curves and springs', () => {
  it('switches cubic-bezier SVG path and Dart copy button when selecting curves', () => {
    render(<MotionPreview />);
    const en = tokenDocsTranslations.en;
    const section = screen.getByRole('region', {
      name: en.motion.curvesLabel,
    });

    const springCurve = CURVE_TOKENS.find((c) => c.name === 'spring');
    if (!springCurve) throw new Error('Missing spring curve token');

    fireEvent.click(within(section).getByRole('button', { name: 'spring' }));
    expect(
      within(section).getByRole('button', { name: 'spring' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(section).getByRole('button', {
        name: `${en.copy}: JustCurves.spring`,
      })
    ).toBeInTheDocument();
    expect(within(section).getByText(springCurve.label)).toBeInTheDocument();
    const springSvg = within(section).getByRole('img', {
      name: springCurve.label,
    });
    const springD = springSvg
      .querySelector('path[stroke-width="2.5"]')
      ?.getAttribute('d');
    expect(springD).toContain('C');

    const mechCurve = CURVE_TOKENS.find((c) => c.name === 'mechanical');
    if (!mechCurve) throw new Error('Missing mechanical curve token');
    fireEvent.click(
      within(section).getByRole('button', { name: 'mechanical' })
    );
    expect(
      within(section).getByRole('button', {
        name: `${en.copy}: JustCurves.mechanical`,
      })
    ).toBeInTheDocument();
    expect(within(section).getByText(mechCurve.label)).toBeInTheDocument();
    const mechSvg = within(section).getByRole('img', {
      name: mechCurve.label,
    });
    const mechD = mechSvg
      .querySelector('path[stroke-width="2.5"]')
      ?.getAttribute('d');
    expect(mechD).not.toBe(springD);
  });

  it('renders all 3 spring curves with legend copy buttons and physics specs', () => {
    render(<MotionPreview />);
    const en = tokenDocsTranslations.en;
    const section = screen.getByRole('region', {
      name: en.motion.springsLabel,
    });

    const svg = within(section).getByRole('img', {
      name: en.motion.springsLabel,
    });
    expect(svg.querySelectorAll('path[fill="none"]')).toHaveLength(
      SPRING_TOKENS.length
    );

    for (const spring of SPRING_TOKENS) {
      expect(
        within(section).getByRole('button', {
          name: `${en.copy}: JustSpring.${spring.name}`,
        })
      ).toBeInTheDocument();
      expect(
        within(section).getByText(
          `m ${spring.mass} / k ${spring.stiffness} / c ${spring.damping}`
        )
      ).toBeInTheDocument();
    }
  });
});

describe('MotionProfilesTable', () => {
  it('renders all 5 profiles in both desktop table region and mobile card layout', () => {
    const { container } = render(<MotionProfilesTable />);
    const en = tokenDocsTranslations.en;
    const region = screen.getByRole('region', {
      name: en.motion.profilesLabel,
    });
    expect(region).toHaveAttribute('tabindex', '0');

    const rows = within(region).getAllByRole('row');
    expect(rows).toHaveLength(MOTION_PROFILE_TOKENS.length + 1);
    for (const profile of MOTION_PROFILE_TOKENS) {
      expect(within(region).getByText(profile.name)).toBeInTheDocument();
      expect(
        within(region).getByText(`${profile.durations.join(' / ')} ms`)
      ).toBeInTheDocument();
    }

    const mobileCards = container.querySelectorAll('article');
    expect(mobileCards).toHaveLength(MOTION_PROFILE_TOKENS.length);
    const firstCard = mobileCards[0];
    if (!firstCard) throw new Error('Missing mobile card');
    for (const tier of en.motion.tierNames) {
      expect(within(firstCard).getByText(tier)).toBeInTheDocument();
    }
  });

  it('uses Indonesian labels when lang is id', () => {
    render(<MotionProfilesTable lang="id" />);
    const id = tokenDocsTranslations.id;
    const region = screen.getByRole('region', {
      name: id.motion.profilesLabel,
    });
    expect(within(region).getByText(id.motion.profile)).toBeInTheDocument();
    expect(
      within(region).getByText(id.motion.springPhysics)
    ).toBeInTheDocument();
    expect(within(region).getAllByText(id.motion.curveEnter)).toHaveLength(
      MOTION_PROFILE_TOKENS.length
    );
    expect(within(region).getAllByText(id.motion.curveExit)).toHaveLength(
      MOTION_PROFILE_TOKENS.length
    );
  });
});
