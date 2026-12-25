'use client';

// Client leaf: tracks dismiss preview state for the badge fallback.
import { useState } from 'react';
import { Tag, X } from 'lucide-react';
import { KitBadge } from '@/components/runner-kit/kit-display';
import { cn } from '@/lib/helpers/cn';

export const BADGE_VARIANTS = ['solid', 'outline', 'soft', 'dot'] as const;
export const BADGE_SIZES = ['sm', 'md', 'lg'] as const;

export type BadgeVariant = (typeof BADGE_VARIANTS)[number];
export type BadgeSize = (typeof BADGE_SIZES)[number];

export interface BadgeConfig {
  label: string;
  variant: BadgeVariant;
  size: BadgeSize;
  icon: boolean;
  dismissible: boolean;
  animated: boolean;
}

const BADGE_SIZE_CLASS = {
  sm: 'h-[18px] px-1.5 text-[11px] rounded-(--just-radius-sm) neo:rounded-none',
  md: 'h-[22px] px-2 text-xs rounded-(--just-radius-sm) neo:rounded-none',
  lg: 'h-[26px] px-2.5 text-[13px] rounded-(--just-radius-md) neo:rounded-none',
} as const satisfies Record<BadgeSize, string>;

const DOT_SIZE_CLASS = {
  sm: 'size-1.5',
  md: 'size-2',
  lg: 'size-2.5',
} as const satisfies Record<BadgeSize, string>;

export function BadgeFallback({
  config,
  dismissLabel,
  resetLabel,
}: {
  config: BadgeConfig;
  dismissLabel: string;
  resetLabel: string;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (config.variant === 'dot') {
    return (
      <KitBadge
        aria-label={config.label}
        className={cn(
          'bg-ip-inverse border-ip-surface neo:bg-ip-inverse neo:border-ip-surface neo:border rounded-full border p-0',
          DOT_SIZE_CLASS[config.size],
          config.animated && 'animate-pulse motion-reduce:animate-none'
        )}
      >
        <span className="sr-only">{config.label}</span>
      </KitBadge>
    );
  }

  if (dismissed) {
    return (
      <button
        type="button"
        onClick={() => setDismissed(false)}
        className="text-ip-text-secondary hover:bg-ip-hover min-h-11 rounded-(--ip-radius-control) px-3 text-sm font-medium"
      >
        {resetLabel}
      </button>
    );
  }

  return (
    <KitBadge
      className={cn(
        'max-w-55 gap-1',
        BADGE_SIZE_CLASS[config.size],
        config.variant === 'solid' &&
          'bg-ip-inverse text-ip-on-inverse neo:bg-ip-inverse neo:border-transparent border-transparent',
        config.variant === 'soft' &&
          'bg-ip-hover text-ip-text-primary neo:bg-ip-hover neo:border-transparent border-transparent',
        config.variant === 'outline' &&
          'border-ip-border-control neo:bg-transparent bg-transparent'
      )}
    >
      {config.icon ? (
        <Tag size={12} aria-hidden="true" className="shrink-0" />
      ) : null}
      <span className="truncate">{config.label}</span>
      {config.dismissible ? (
        <button
          type="button"
          aria-label={dismissLabel}
          onClick={() => setDismissed(true)}
          className="-my-1 -mr-1.5 inline-flex min-h-6 min-w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm"
        >
          <X size={10} aria-hidden="true" />
        </button>
      ) : null}
    </KitBadge>
  );
}
