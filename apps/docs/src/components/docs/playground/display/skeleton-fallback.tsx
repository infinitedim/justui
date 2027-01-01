import { KitSkeleton } from '@/components/runner-kit/kit-display';
import { cn } from '@/lib/helpers/cn';

export type SkeletonShape = 'composite' | 'circle' | 'rect' | 'text';
export type SkeletonSize = 'sm' | 'md' | 'lg';

export interface SkeletonConfig {
  shape: SkeletonShape;
  size: SkeletonSize;
  count: number;
  loading: boolean;
  animated: boolean;
}

const CIRCLE_CLASS = {
  sm: 'size-8',
  md: 'size-10',
  lg: 'size-14',
} satisfies Record<SkeletonSize, string>;

const BAR_HEIGHT = {
  sm: 'h-2.5',
  md: 'h-3',
  lg: 'h-4',
} satisfies Record<SkeletonSize, string>;

const RECT_HEIGHT = {
  sm: 'h-12',
  md: 'h-18',
  lg: 'h-24',
} satisfies Record<SkeletonSize, string>;

function LoadedContent({
  config,
  title,
}: {
  config: SkeletonConfig;
  title: string;
}) {
  if (config.shape === 'circle') {
    return (
      <span
        className={cn(
          'bg-ip-sunken border-ip-border-subtle text-ip-text-primary neo:border-[2.5px] neo:border-ip-text-primary flex shrink-0 items-center justify-center rounded-full border text-xs font-bold',
          CIRCLE_CLASS[config.size]
        )}
      >
        JU
      </span>
    );
  }
  if (config.shape === 'rect') {
    return (
      <div
        className={cn(
          'bg-ip-surface border-ip-border-subtle text-ip-text-primary neo:rounded-none neo:border-[2.5px] neo:border-ip-text-primary flex w-45 items-center justify-center rounded-(--ip-radius-control) border text-sm font-semibold',
          RECT_HEIGHT[config.size]
        )}
      >
        {title}
      </div>
    );
  }
  const lines = Array.from({ length: config.count }, (_, index) =>
    index === 0 ? title : `lib/widgets/skeleton`
  );
  return (
    <div className="flex items-center gap-3">
      {config.shape === 'composite' ? (
        <span
          className={cn(
            'bg-ip-sunken border-ip-border-subtle text-ip-text-primary neo:border-[2.5px] neo:border-ip-text-primary flex shrink-0 items-center justify-center rounded-full border text-xs font-bold',
            CIRCLE_CLASS[config.size]
          )}
        >
          JU
        </span>
      ) : null}
      <div className="flex flex-col gap-1">
        {lines.map((line, index) => (
          <span
            key={`${index}-${line}`}
            className={cn(
              index === 0
                ? 'text-ip-text-primary text-sm font-semibold'
                : 'text-ip-text-secondary font-mono text-xs'
            )}
          >
            {line}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Semantic fallback for JustSkeleton matching Ink and Paper --ip-* tokens. */
export function SkeletonFallback({
  config,
  title,
}: {
  config: SkeletonConfig;
  title: string;
}) {
  if (!config.loading) {
    return <LoadedContent config={config} title={title} />;
  }
  const isKitDefault =
    config.shape === 'composite' &&
    config.size === 'md' &&
    config.count === 2 &&
    !config.animated;
  if (isKitDefault) {
    return <KitSkeleton />;
  }
  const shimmer = config.animated && 'animate-pulse motion-reduce:animate-none';
  const bar = cn(
    'bg-ip-selection rounded-[6px] neo:rounded-none',
    BAR_HEIGHT[config.size],
    shimmer
  );
  if (config.shape === 'circle') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'bg-ip-selection block shrink-0 rounded-full',
          CIRCLE_CLASS[config.size],
          shimmer
        )}
      />
    );
  }
  if (config.shape === 'rect') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'bg-ip-selection neo:rounded-none block w-45 rounded-[6px]',
          RECT_HEIGHT[config.size],
          shimmer
        )}
      />
    );
  }
  const lineIndices = Array.from({ length: config.count }, (_, index) => index);
  return (
    <span aria-hidden="true" className="flex items-center gap-3">
      {config.shape === 'composite' ? (
        <span
          className={cn(
            'bg-ip-selection shrink-0 rounded-full',
            CIRCLE_CLASS[config.size],
            shimmer
          )}
        />
      ) : null}
      <span className="flex w-37.5 flex-col gap-2">
        {lineIndices.map((index) => (
          <span
            key={index}
            className={cn(
              bar,
              index === lineIndices.length - 1 && index > 0 ? 'w-2/3' : 'w-full'
            )}
          />
        ))}
      </span>
    </span>
  );
}
