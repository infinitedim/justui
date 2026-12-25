import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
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

export function stepSlide(
  current: number,
  delta: number,
  count: number,
  loop: boolean
): number {
  if (loop) return (current + delta + count) % count;
  return Math.max(0, Math.min(count - 1, current + delta));
}

export function isDefaultCarousel(c: CarouselConfig): boolean {
  return (
    c.indicator === 'dots' &&
    c.indicatorPosition === 'outside' &&
    !c.showArrows &&
    !c.loop &&
    !c.autoPlay &&
    c.transition === 'none' &&
    c.count === 3
  );
}

export function AutoPlayToggle({
  paused,
  pauseLabel,
  playLabel,
  onToggle,
}: {
  paused: boolean;
  pauseLabel: string;
  playLabel: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={paused ? playLabel : pauseLabel}
      aria-pressed={paused}
      onClick={onToggle}
      className="bg-ip-surface text-ip-text-primary flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-(--ip-radius-control) border-(length:--ip-line) border-(--ip-part-control-border)"
    >
      {paused ? (
        <Play size={12} aria-hidden="true" />
      ) : (
        <Pause size={12} aria-hidden="true" />
      )}
    </button>
  );
}

export function ArrowButton({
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

export function CarouselIndicators({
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
              'neo:rounded-none neo:border-(length:--ip-line) neo:border-ip-text-primary',
              isLine ? 'h-2 w-5 rounded-full' : 'size-2.5 rounded-full',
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
