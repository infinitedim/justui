'use client';

// Client leaf: interactive carousel fallback matching Ink and Paper tokens.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { KitCarousel } from '@/components/runner-kit/kit-disclosure';
import { kitSurface } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';
import { formatMessage } from '@/lib/helpers/format-message';

export type CarouselIndicator = 'dots' | 'line' | 'fraction' | 'none';
export type CarouselIndicatorPosition = 'inside' | 'outside';
export type CarouselTransition = 'none' | 'slide' | 'scale' | 'fade';

export interface CarouselConfig {
  indicator: CarouselIndicator;
  indicatorPosition: CarouselIndicatorPosition;
  transition: CarouselTransition;
  showArrows: boolean;
  loop: boolean;
  autoPlay: boolean;
  count: number;
}

interface CarouselFallbackProps {
  config: CarouselConfig;
  label: string;
  slideTemplate: string;
  dotTemplate: string;
  previousLabel: string;
  nextLabel: string;
}

function stepSlide(
  current: number,
  delta: number,
  count: number,
  loop: boolean
): number {
  if (loop) return (current + delta + count) % count;
  return Math.max(0, Math.min(count - 1, current + delta));
}

function CarouselIndicators({
  config,
  current,
  label,
  dotTemplate,
  onSelect,
}: {
  config: CarouselConfig;
  current: number;
  label: string;
  dotTemplate: string;
  onSelect: (index: number) => void;
}) {
  if (config.indicator === 'none') return null;
  if (config.indicator === 'fraction') {
    return (
      <span className="bg-ip-raised text-ip-text-primary rounded-(--ip-radius-control) border-(length:--ip-line) border-(--ip-part-container-border) px-2.5 py-0.5 text-xs font-semibold tabular-nums">
        {current + 1} / {config.count}
      </span>
    );
  }
  const items = Array.from({ length: config.count }, (_, index) => index);
  const isLine = config.indicator === 'line';
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {items.map((index) => (
        <button
          key={index}
          type="button"
          aria-label={formatMessage(dotTemplate, { index: index + 1 })}
          aria-current={index === current ? 'true' : undefined}
          onClick={() => onSelect(index)}
          className="flex min-h-6 min-w-6 shrink-0 cursor-pointer items-center justify-center rounded-md"
        >
          <span
            aria-hidden="true"
            className={cn(
              'neo:rounded-none neo:border-2 neo:border-ip-text-primary',
              isLine ? 'h-1.5 w-5 rounded-full' : 'size-2.5 rounded-full',
              index === current
                ? 'bg-ip-inverse'
                : 'bg-ip-border-control neo:bg-ip-surface'
            )}
          />
        </button>
      ))}
    </div>
  );
}

function ArrowButton({
  label,
  disabled,
  direction,
  onClick,
}: {
  label: string;
  disabled: boolean;
  direction: 'prev' | 'next';
  onClick: () => void;
}) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'bg-ip-surface text-ip-text-primary absolute top-1/2 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-(--ip-radius-control) border-(length:--ip-line) border-(--ip-part-control-border)',
        direction === 'prev' ? 'left-2' : 'right-2',
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
      )}
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  );
}

function isDefaultCarousel(config: CarouselConfig): boolean {
  return (
    config.indicator === 'dots' &&
    config.indicatorPosition === 'outside' &&
    !config.showArrows &&
    !config.loop &&
    !config.autoPlay &&
    config.transition === 'none' &&
    config.count === 3
  );
}

/** Semantic fallback for JustCarousel matching Ink and Paper --ip-* tokens. */
export function CarouselFallback(props: CarouselFallbackProps) {
  const { config, label, slideTemplate, dotTemplate } = props;
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = Math.min(current, config.count - 1);
  useEffect(() => {
    if (!config.autoPlay || paused) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return undefined;
    const timer = window.setInterval(
      () => setCurrent((prev) => stepSlide(prev, 1, config.count, config.loop)),
      4000
    );
    return () => window.clearInterval(timer);
  }, [config.autoPlay, config.count, config.loop, paused]);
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
  return (
    <div
      className="flex flex-col items-center gap-2.5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        aria-live="polite"
        className={cn(
          kitSurface,
          'text-ip-text-primary relative flex items-center justify-center text-sm font-semibold shadow-(--ip-shadow-md)',
          config.showArrows ? 'w-64' : 'w-50',
          inside && config.indicator !== 'none' ? 'h-28 pb-7' : 'h-18'
        )}
      >
        {config.showArrows ? (
          <ArrowButton
            label={props.previousLabel}
            direction="prev"
            disabled={!config.loop && active === 0}
            onClick={() => go(-1)}
          />
        ) : null}
        <span>
          {formatMessage(slideTemplate, {
            index: active + 1,
            total: config.count,
          })}
        </span>
        {config.showArrows ? (
          <ArrowButton
            label={props.nextLabel}
            direction="next"
            disabled={!config.loop && active >= config.count - 1}
            onClick={() => go(1)}
          />
        ) : null}
        {inside ? (
          <div className="absolute inset-x-0 bottom-2 flex justify-center">
            {indicators}
          </div>
        ) : null}
      </div>
      {!inside ? indicators : null}
    </div>
  );
}
