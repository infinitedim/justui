'use client';

// Client leaf: renders the separator fallback matching preset tokens and props.
import { KitSeparator } from '@/components/runner-kit/kit-display';
import { kitLabel } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';

export type SeparatorDirection = 'vertical' | 'horizontal';

export interface SeparatorConfig {
  direction: SeparatorDirection;
  thickness: number;
  showLabel: boolean;
  label: string;
}

interface SeparatorFallbackProps {
  config: SeparatorConfig;
  startLabel: string;
  endLabel: string;
}

/** Semantic fallback for JustSeparator matching Ink and Paper --ip-* tokens. */
export function SeparatorFallback({
  config,
  startLabel,
  endLabel,
}: SeparatorFallbackProps) {
  const isDefault =
    config.direction === 'vertical' &&
    config.thickness === 1 &&
    !config.showLabel;
  if (isDefault) return <KitSeparator start={startLabel} end={endLabel} />;

  const isHorizontal = config.direction === 'horizontal';
  const lineSize = `${config.thickness}px`;
  const lineStyle = isHorizontal ? { height: lineSize } : { width: lineSize };
  const lineClass = 'bg-(--ip-part-separator) shrink-0';

  if (!config.showLabel) {
    return (
      <div
        className={cn(
          'flex items-center gap-3',
          isHorizontal ? 'w-60 flex-col' : 'flex-row'
        )}
      >
        <span className={kitLabel}>{startLabel}</span>
        <span
          role="separator"
          aria-orientation={config.direction}
          style={lineStyle}
          className={cn(lineClass, isHorizontal ? 'w-full' : 'h-5')}
        />
        <span className={kitLabel}>{endLabel}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3',
        isHorizontal ? 'w-60 flex-col' : 'flex-row'
      )}
    >
      <span className={kitLabel}>{startLabel}</span>
      <div
        role="separator"
        aria-orientation={config.direction}
        aria-label={config.label}
        className={cn(
          'flex min-w-0 items-center justify-center gap-2',
          isHorizontal ? 'w-full flex-row' : 'h-24 max-w-27 flex-col'
        )}
      >
        <span
          style={lineStyle}
          className={cn(
            lineClass,
            'flex-1',
            isHorizontal ? 'min-w-3' : 'min-h-3'
          )}
        />
        <span className="text-ip-text-secondary max-w-full truncate text-xs font-medium">
          {config.label}
        </span>
        <span
          style={lineStyle}
          className={cn(
            lineClass,
            'flex-1',
            isHorizontal ? 'min-w-3' : 'min-h-3'
          )}
        />
      </div>
      <span className={kitLabel}>{endLabel}</span>
    </div>
  );
}
