'use client';

// Client leaf: renders BottomNav fallback with icons when labels are hidden.
import { useState } from 'react';
import { Folder, Home, Search, Settings, User } from 'lucide-react';
import { KitBottomNav } from '@/components/runner-kit/kit-navigation';
import { cn } from '@/lib/helpers/cn';

const NAV_ICONS = [Home, Search, User, Folder, Settings] as const;

interface BottomNavFallbackProps {
  label: string;
  items: readonly string[];
  variant: 'fixed' | 'shifting' | 'floating';
  showLabels: boolean;
  selectedIndex: number;
}

/** Keeps inactive destinations identifiable and interactive when labels are hidden. */
export function BottomNavFallback({
  label,
  items,
  variant,
  showLabels,
  selectedIndex,
}: BottomNavFallbackProps) {
  const [current, setCurrent] = useState(selectedIndex);
  const needsIcons = variant === 'shifting' || !showLabels;
  const floatingClass =
    variant === 'floating' &&
    'neo:rounded-none rounded-full border-(length:--ip-line) px-3 shadow-md';
  if (!needsIcons) {
    return (
      <KitBottomNav
        key={`${items.length}-${selectedIndex}`}
        label={label}
        items={items}
        defaultIndex={selectedIndex}
        className={cn('mx-auto max-w-70', floatingClass)}
      />
    );
  }
  const activeIndex = Math.min(current, Math.max(0, items.length - 1));
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'bg-ip-surface mx-auto flex w-full max-w-70 justify-around border-t-(length:--ip-line) border-(--ip-part-container-border) pt-2 pb-1',
        floatingClass
      )}
    >
      {items.map((item, index) => {
        const Icon = NAV_ICONS[index % NAV_ICONS.length] ?? Home;
        const active = index === activeIndex;
        const hideText =
          (variant === 'shifting' && !active) ||
          (variant !== 'shifting' && !showLabels);
        return (
          <button
            key={item}
            type="button"
            aria-label={hideText ? item : undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => setCurrent(index)}
            className={cn(
              'flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-1 px-2 py-1 text-xs',
              active
                ? 'text-ip-text-primary font-bold'
                : 'text-ip-text-tertiary font-medium'
            )}
          >
            <Icon size={16} aria-hidden="true" />
            {hideText ? null : <span>{item}</span>}
            <span
              aria-hidden="true"
              className={cn(
                'bg-ip-inverse neo:h-1 neo:rounded-none h-0.75 w-5 rounded-full transition-transform duration-200',
                active ? 'scale-x-100' : 'scale-x-0'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
