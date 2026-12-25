import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';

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
