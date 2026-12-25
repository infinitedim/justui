'use client';

// Client leaf: renders the resizable fallback matching preset tokens and props.
import { useState, type KeyboardEvent } from 'react';
import { KitResizable } from '@/components/runner-kit/kit-disclosure';
import { cn } from '@/lib/helpers/cn';

const controlBox =
  'bg-ip-surface rounded-(--ip-radius-control) border-(length:--ip-line) border-(--ip-part-control-border)';

export type ResizableDirection = 'horizontal' | 'vertical';
export type ResizableHandleVariant = 'grip' | 'line' | 'none';

export interface ResizableConfig {
  direction: ResizableDirection;
  handleVariant: ResizableHandleVariant;
  ratio: number;
  collapsible: boolean;
}

interface ResizableFallbackProps {
  config: ResizableConfig;
  startLabel: string;
  endLabel: string;
  splitterLabel: string;
}

function handleArrowKey(
  event: KeyboardEvent<HTMLDivElement>,
  config: ResizableConfig,
  collapsed: boolean,
  onResize: (next: number) => void,
  onToggle: () => void
): void {
  const isHoriz = config.direction === 'horizontal';
  if (config.collapsible && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    onToggle();
    return;
  }
  const prevKey = isHoriz ? 'ArrowLeft' : 'ArrowUp';
  const nextKey = isHoriz ? 'ArrowRight' : 'ArrowDown';
  const step = event.shiftKey ? 2 : 5;
  if (event.key === prevKey && !collapsed) {
    event.preventDefault();
    onResize(Math.max(20, config.ratio - step));
  } else if (event.key === nextKey && !collapsed) {
    event.preventDefault();
    onResize(Math.min(80, config.ratio + step));
  }
}

interface ResizableHandleProps {
  config: ResizableConfig;
  ratio: number;
  collapsed: boolean;
  label: string;
  onResize: (next: number) => void;
  onToggle: () => void;
}

function ResizableHandle({
  config,
  ratio,
  collapsed,
  label,
  onResize,
  onToggle,
}: ResizableHandleProps) {
  const isHoriz = config.direction === 'horizontal';
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={isHoriz ? 'vertical' : 'horizontal'}
      aria-valuenow={collapsed ? 0 : ratio}
      aria-valuemin={config.collapsible ? 0 : 20}
      aria-valuemax={80}
      onDoubleClick={onToggle}
      onKeyDown={(event) =>
        handleArrowKey(
          event,
          { ...config, ratio },
          collapsed,
          onResize,
          onToggle
        )
      }
      className={cn(
        'relative z-1 flex shrink-0 items-center justify-center outline-offset-2 focus-visible:outline-(length:--ip-focus-width) focus-visible:outline-(--just-focus-ring)',
        isHoriz ? '-mx-3 w-6 cursor-col-resize' : '-my-3 h-6 cursor-row-resize'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          isHoriz ? 'h-full w-(--ip-line)' : 'h-(--ip-line) w-full',
          config.handleVariant === 'none'
            ? 'bg-transparent'
            : 'bg-(--ip-part-control-border)'
        )}
      />
      {config.handleVariant === 'grip' ? (
        <span
          aria-hidden="true"
          className={cn(
            controlBox,
            'neo:rounded-none absolute top-1/2 left-1/2 -translate-1/2 rounded-[4px]',
            isHoriz ? 'h-5 w-2' : 'h-2 w-5'
          )}
        />
      ) : null}
    </div>
  );
}

/** Semantic fallback for JustResizable matching Ink and Paper --ip-* tokens. */
export function ResizableFallback({
  config,
  startLabel,
  endLabel,
  splitterLabel,
}: ResizableFallbackProps) {
  const [ratio, setRatio] = useState(config.ratio);
  const [collapsed, setCollapsed] = useState(false);
  const isDefault =
    config.direction === 'horizontal' &&
    config.handleVariant === 'grip' &&
    ratio === 40 &&
    !config.collapsible &&
    !collapsed;
  if (isDefault) return <KitResizable start={startLabel} end={endLabel} />;

  const isHoriz = config.direction === 'horizontal';
  const firstBasis = collapsed ? '0%' : `${ratio}%`;
  const toggleCollapse = () => {
    if (config.collapsible) setCollapsed((prev) => !prev);
  };
  return (
    <div
      className={cn(
        controlBox,
        'text-ip-text-secondary flex overflow-hidden text-xs font-semibold',
        isHoriz ? 'h-24 w-60 flex-row' : 'h-40 w-60 flex-col'
      )}
    >
      {!collapsed ? (
        <div
          style={{ flex: `0 0 ${firstBasis}` }}
          className="bg-ip-surface flex min-h-0 min-w-0 items-center justify-center overflow-hidden"
        >
          {startLabel}
        </div>
      ) : null}
      <ResizableHandle
        config={config}
        ratio={ratio}
        collapsed={collapsed}
        label={splitterLabel.replace('{index}', '1')}
        onResize={setRatio}
        onToggle={toggleCollapse}
      />
      <div className="bg-ip-sunken flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden">
        {endLabel}
      </div>
    </div>
  );
}
