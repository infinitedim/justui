import { KitProgress } from '@/components/runner-kit/kit-range';
import { kitFieldLabel } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';

export type ProgressVariant = 'linear' | 'circular';
export type ProgressSize = 'sm' | 'md' | 'lg';

export interface ProgressConfig {
  variant: ProgressVariant;
  size: ProgressSize;
  value: number;
  indeterminate: boolean;
  showLabel: boolean;
  label: string;
}

const BAR_HEIGHT = {
  sm: 'h-1 neo:h-2',
  md: 'h-2 neo:h-3',
  lg: 'h-3 neo:h-4',
} satisfies Record<ProgressSize, string>;

const CIRCLE_SIZE = {
  sm: 32,
  md: 48,
  lg: 64,
} satisfies Record<ProgressSize, number>;

const CIRCLE_STROKE = {
  sm: 3,
  md: 4,
  lg: 5,
} satisfies Record<ProgressSize, number>;

function CircularProgress({ config }: { config: ProgressConfig }) {
  const diameter = CIRCLE_SIZE[config.size];
  const stroke = CIRCLE_STROKE[config.size];
  const radius = (diameter - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = config.indeterminate ? 0.75 : config.value / 100;
  const dashOffset = circumference * (1 - fraction);
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        role="progressbar"
        aria-label={config.label}
        aria-valuemin={config.indeterminate ? undefined : 0}
        aria-valuemax={config.indeterminate ? undefined : 100}
        aria-valuenow={config.indeterminate ? undefined : config.value}
        className="relative flex items-center justify-center"
        style={{ width: diameter, height: diameter }}
      >
        <svg
          width={diameter}
          height={diameter}
          viewBox={`0 0 ${diameter} ${diameter}`}
          className={cn(
            config.indeterminate
              ? 'animate-spin motion-reduce:animate-none'
              : '-rotate-90'
          )}
          aria-hidden="true"
        >
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            stroke="var(--ip-border-control)"
            strokeWidth={stroke}
          />
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            stroke="var(--ip-inverse)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        {config.showLabel && !config.indeterminate ? (
          <span
            className={cn(
              'text-ip-text-primary absolute font-semibold tabular-nums',
              config.size === 'lg' ? 'text-xs' : 'text-[10px]'
            )}
          >
            {config.value}%
          </span>
        ) : null}
      </div>
      {config.showLabel ? (
        <span className={kitFieldLabel}>{config.label}</span>
      ) : null}
    </div>
  );
}

/** Semantic fallback for JustProgress matching Ink and Paper --ip-* tokens. */
export function ProgressFallback({ config }: { config: ProgressConfig }) {
  if (config.variant === 'circular') {
    return <CircularProgress config={config} />;
  }
  const isKitDefault =
    !config.indeterminate && config.showLabel && config.size === 'md';
  if (isKitDefault) {
    return (
      <KitProgress
        label={config.label}
        value={config.value}
        className="max-w-55"
      />
    );
  }
  return (
    <div className="flex w-full max-w-55 flex-col gap-2">
      {config.showLabel ? (
        <div className="flex justify-between">
          <span className={kitFieldLabel}>{config.label}</span>
          {!config.indeterminate ? (
            <span className={cn(kitFieldLabel, 'tabular-nums')}>
              {config.value}%
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={config.label}
        aria-valuemin={config.indeterminate ? undefined : 0}
        aria-valuemax={config.indeterminate ? undefined : 100}
        aria-valuenow={config.indeterminate ? undefined : config.value}
        className={cn(
          'bg-ip-border-control neo:rounded-none neo:border-[2.5px] neo:border-ip-text-primary neo:bg-ip-surface relative w-full overflow-hidden rounded-full',
          BAR_HEIGHT[config.size]
        )}
      >
        <div
          className={cn(
            'bg-ip-inverse absolute inset-y-0 left-0',
            config.indeterminate
              ? 'w-[35%] animate-pulse motion-reduce:animate-none'
              : 'w-full origin-left'
          )}
          style={
            config.indeterminate
              ? undefined
              : { transform: `scaleX(${config.value / 100})` }
          }
        />
      </div>
    </div>
  );
}
