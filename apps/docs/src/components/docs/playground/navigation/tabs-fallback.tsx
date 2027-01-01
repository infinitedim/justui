'use client';

// Client leaf: interactive tabs fallback honoring initialIndex, icons, disabled, and panel ARIA.
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ReceiptText, User, Users } from 'lucide-react';
import { KitTabs } from '@/components/runner-kit/kit-navigation';
import { cn } from '@/lib/helpers/cn';

const TAB_ICONS = [User, ReceiptText, Users] as const;

export type TabsVariant = 'line' | 'enclosed' | 'pill' | 'vertical';

export interface TabsConfig {
  variant: TabsVariant;
  showContent: boolean;
  showIcons: boolean;
  disableLast: boolean;
  initialIndex: number;
}

function nextEnabledIndex(
  current: number,
  step: number,
  maxIndex: number
): number {
  if (maxIndex < 0) return 0;
  return (current + step + (maxIndex + 1)) % (maxIndex + 1);
}

function handleTabsKey(
  event: KeyboardEvent<HTMLButtonElement>,
  vertical: boolean,
  active: number,
  maxIndex: number,
  onSelect: (index: number) => void
): void {
  const prevKey = vertical ? 'ArrowUp' : 'ArrowLeft';
  const nextKey = vertical ? 'ArrowDown' : 'ArrowRight';
  if (event.key === prevKey) {
    event.preventDefault();
    onSelect(nextEnabledIndex(active, -1, maxIndex));
  } else if (event.key === nextKey) {
    event.preventDefault();
    onSelect(nextEnabledIndex(active, 1, maxIndex));
  } else if (event.key === 'Home') {
    event.preventDefault();
    onSelect(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    onSelect(Math.max(0, maxIndex));
  }
}

function TabBarButton({
  id,
  label,
  index,
  config,
  isSelected,
  isDisabled,
  panelId,
  buttonRef,
  onSelect,
  onKeyDown,
}: {
  id: string;
  label: string;
  index: number;
  config: TabsConfig;
  isSelected: boolean;
  isDisabled: boolean;
  panelId?: string;
  buttonRef: (node: HTMLButtonElement | null) => void;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const vertical = config.variant === 'vertical';
  const Icon = TAB_ICONS[index % TAB_ICONS.length] ?? User;
  const activeStyle =
    config.variant === 'pill'
      ? 'bg-ip-inverse text-ip-on-inverse font-(--ip-strong-weight)'
      : vertical
        ? 'text-ip-text-primary neo:shadow-[inset_-4px_0_0_var(--ip-inverse)] font-(--ip-strong-weight) shadow-[inset_-2px_0_0_var(--ip-inverse)]'
        : 'text-ip-text-primary neo:shadow-[inset_0_-4px_0_var(--ip-inverse)] font-(--ip-strong-weight) shadow-[inset_0_-2px_0_var(--ip-inverse)]';
  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      role="tab"
      disabled={isDisabled}
      aria-selected={isSelected}
      aria-controls={panelId}
      tabIndex={isSelected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        'flex h-9.5 items-center gap-1.5 px-3 text-sm whitespace-nowrap transition-shadow duration-200',
        vertical ? 'justify-start text-left' : 'justify-center',
        isDisabled
          ? 'text-ip-text-disabled cursor-not-allowed opacity-50'
          : 'cursor-pointer',
        config.variant === 'pill' && 'rounded-full',
        isSelected ? activeStyle : 'text-ip-text-tertiary font-medium'
      )}
    >
      {config.showIcons ? <Icon size={14} aria-hidden="true" /> : null}
      <span>{label}</span>
    </button>
  );
}

function tablistClassName(variant: TabsVariant): string {
  const vertical = variant === 'vertical';
  return cn(
    'flex border-(--ip-part-container-border)',
    vertical
      ? 'flex-col border-r-(length:--ip-line)'
      : 'border-b-(length:--ip-line)',
    variant === 'enclosed' &&
      'bg-ip-surface rounded-(--ip-radius-control) border-(length:--ip-line) p-0.5',
    variant === 'pill' && 'gap-1 border-b-0'
  );
}

/** Syncs tab selection, roving focus, disabled state, icons, orientation, and tabpanel semantics. */
export function TabsFallback({
  config,
  label,
  tabs,
}: {
  config: TabsConfig;
  label: string;
  tabs: readonly [string, string, string];
}) {
  const baseId = useId();
  const [selected, setSelected] = useState(config.initialIndex);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isDefault =
    config.variant === 'line' &&
    !config.showContent &&
    !config.showIcons &&
    !config.disableLast &&
    config.initialIndex === 0;
  if (isDefault) return <KitTabs label={label} tabs={tabs} />;

  const vertical = config.variant === 'vertical';
  const maxIndex = config.disableLast ? tabs.length - 2 : tabs.length - 1;
  const active = Math.min(selected, Math.max(0, maxIndex));
  const moveTo = (index: number) => {
    setSelected(index);
    tabRefs.current[index]?.focus();
  };
  return (
    <div
      className={cn(
        'flex max-w-full justify-center overflow-x-auto p-1',
        vertical ? 'flex-row items-start gap-3' : 'flex-col gap-2'
      )}
    >
      <div
        role="tablist"
        aria-label={label}
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        className={tablistClassName(config.variant)}
      >
        {tabs.map((tab, index) => (
          <TabBarButton
            key={tab}
            id={`${baseId}-tab-${index}`}
            label={tab}
            index={index}
            config={config}
            isSelected={index === active}
            isDisabled={config.disableLast && index === tabs.length - 1}
            panelId={
              config.showContent && index === active
                ? `${baseId}-panel-${index}`
                : undefined
            }
            buttonRef={(node) => {
              tabRefs.current[index] = node;
            }}
            onSelect={() => setSelected(index)}
            onKeyDown={(e) =>
              handleTabsKey(e, vertical, active, maxIndex, moveTo)
            }
          />
        ))}
      </div>
      {config.showContent ? (
        <div
          id={`${baseId}-panel-${active}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${active}`}
          className="text-ip-text-secondary px-2 py-1 text-xs"
        >
          {tabs[active]}
        </div>
      ) : null}
    </div>
  );
}
