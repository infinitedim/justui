'use client';

// Client leaf: interactive carousel fallback matching Ink and Paper tokens.
import { useEffect, useState, type ReactNode } from 'react';
import { KitCarousel } from '@/components/runner-kit/kit-disclosure';
import { kitSurface } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';
import { formatMessage } from '@/lib/helpers/format-message';
import {
  ArrowButton,
  AutoPlayToggle,
  CarouselIndicators,
  isDefaultCarousel,
  stepSlide,
  type CarouselConfig,
  type CarouselIndicator,
  type CarouselIndicatorPosition,
  type CarouselTransition,
} from './carousel-fallback-helpers';

export type {
  CarouselConfig,
  CarouselIndicator,
  CarouselIndicatorPosition,
  CarouselTransition,
};

interface CarouselFallbackProps {
  config: CarouselConfig;
  label: string;
  slideTemplate: string;
  dotTemplate: string;
  previousLabel: string;
  nextLabel: string;
  pauseLabel: string;
  playLabel: string;
}

function useAutoAdvance(
  config: CarouselConfig,
  paused: boolean,
  setCurrent: (updater: (prev: number) => number) => void
): void {
  useEffect(() => {
    if (!config.autoPlay || paused) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return undefined;
    const timer = window.setInterval(
      () => setCurrent((prev) => stepSlide(prev, 1, config.count, config.loop)),
      4000
    );
    return () => window.clearInterval(timer);
  }, [config.autoPlay, config.count, config.loop, paused, setCurrent]);
}

function CarouselSlideCard({
  config,
  active,
  slideText,
  previousLabel,
  nextLabel,
  indicators,
  onStep,
}: {
  config: CarouselConfig;
  active: number;
  slideText: string;
  previousLabel: string;
  nextLabel: string;
  indicators: ReactNode;
  onStep: (delta: number) => void;
}) {
  const inside = config.indicatorPosition === 'inside';
  return (
    <div
      className={cn(
        kitSurface,
        'text-ip-text-primary relative flex items-center justify-center text-sm font-semibold shadow-(--ip-shadow-md)',
        config.showArrows ? 'w-64' : 'w-50',
        inside && config.indicator !== 'none' ? 'h-28 pb-7' : 'h-18'
      )}
    >
      {config.showArrows ? (
        <>
          <ArrowButton
            label={previousLabel}
            direction="prev"
            disabled={!config.loop && active === 0}
            onClick={() => onStep(-1)}
          />
          <ArrowButton
            label={nextLabel}
            direction="next"
            disabled={!config.loop && active >= config.count - 1}
            onClick={() => onStep(1)}
          />
        </>
      ) : null}
      <span aria-live="polite" aria-atomic="true">
        {slideText}
      </span>
      {inside ? (
        <div className="absolute inset-x-0 bottom-2 flex justify-center">
          {indicators}
        </div>
      ) : null}
    </div>
  );
}

/** Semantic fallback for JustCarousel matching Ink and Paper --ip-* tokens. */
export function CarouselFallback(props: CarouselFallbackProps) {
  const { config, label, slideTemplate, dotTemplate } = props;
  const [current, setCurrent] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const active = Math.min(current, config.count - 1);
  useAutoAdvance(config, hoverPaused || focusPaused || userPaused, setCurrent);
  if (isDefaultCarousel(config))
    return (
      <KitCarousel
        label={label}
        slideTemplate={slideTemplate}
        dotTemplate={dotTemplate}
        total={config.count}
      />
    );
  const inside = config.indicatorPosition === 'inside';
  const indicators = (
    <CarouselIndicators
      config={config}
      current={active}
      label={label}
      dotTemplate={dotTemplate}
      onSelect={setCurrent}
    />
  );
  const go = (delta: number) =>
    setCurrent(stepSlide(active, delta, config.count, config.loop));
  const slideText = formatMessage(slideTemplate, {
    index: active + 1,
    total: config.count,
  });
  return (
    <div
      className="flex flex-col items-center gap-2.5"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setFocusPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocusPaused(false);
      }}
    >
      <CarouselSlideCard
        config={config}
        active={active}
        slideText={slideText}
        previousLabel={props.previousLabel}
        nextLabel={props.nextLabel}
        indicators={indicators}
        onStep={go}
      />
      {(!inside && config.indicator !== 'none') || config.autoPlay ? (
        <div className="flex items-center gap-2">
          {!inside ? indicators : null}
          {config.autoPlay ? (
            <AutoPlayToggle
              paused={userPaused}
              pauseLabel={props.pauseLabel}
              playLabel={props.playLabel}
              onToggle={() => setUserPaused((prev) => !prev)}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
