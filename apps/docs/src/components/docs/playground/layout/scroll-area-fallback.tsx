'use client';

// Client leaf: renders the scroll area fallback matching preset tokens and props.
import { KitScrollArea } from '@/components/runner-kit/kit-disclosure';
import { cn } from '@/lib/helpers/cn';

const controlBox =
  'bg-ip-surface rounded-(--ip-radius-control) border-(length:--ip-line) border-(--ip-part-control-border)';

export type ScrollDirection = 'vertical' | 'horizontal';
export type ScrollFadeMode = 'overlay' | 'mask';

export interface ScrollAreaConfig {
  direction: ScrollDirection;
  showScrollbar: boolean;
  fadeEdges: boolean;
  fadeMode: ScrollFadeMode;
  count: number;
}

export const SCROLL_PATHS: readonly string[] = [
  'lib/widgets/button/',
  'lib/widgets/card/',
  'lib/widgets/input/',
  'lib/widgets/select/',
  'lib/widgets/dialog/',
  'lib/widgets/toast/',
  'lib/widgets/badge/',
  'lib/widgets/tabs/',
  'lib/widgets/avatar/',
  'lib/widgets/switch/',
  'lib/widgets/slider/',
  'lib/widgets/sheet/',
  'lib/widgets/table/',
  'lib/widgets/checkbox/',
  'lib/widgets/radio/',
  'lib/widgets/accordion/',
];

interface ScrollAreaFallbackProps {
  config: ScrollAreaConfig;
  label: string;
}

function buildMaskStyle(direction: ScrollDirection): string {
  return direction === 'vertical'
    ? 'linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)'
    : 'linear-gradient(to right, transparent, black 20%, black 80%, transparent)';
}

/** Semantic fallback for JustScrollArea matching Ink and Paper --ip-* tokens. */
export function ScrollAreaFallback({ config, label }: ScrollAreaFallbackProps) {
  const lines = SCROLL_PATHS.slice(0, config.count);
  const isDefault =
    config.direction === 'vertical' &&
    config.showScrollbar &&
    !config.fadeEdges &&
    config.count === 6;
  if (isDefault) return <KitScrollArea lines={lines} />;

  const isVertical = config.direction === 'vertical';
  const useMask = config.fadeEdges && config.fadeMode === 'mask';
  const useOverlay = config.fadeEdges && config.fadeMode === 'overlay';
  const maskValue = useMask ? buildMaskStyle(config.direction) : undefined;
  return (
    <div
      className={cn(
        controlBox,
        'text-ip-text-secondary relative h-28 w-60 overflow-hidden font-mono text-xs/5.5'
      )}
    >
      <div
        role="region"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable region must be reachable by keyboard.
        tabIndex={0}
        aria-label={label}
        style={
          maskValue
            ? { maskImage: maskValue, WebkitMaskImage: maskValue }
            : undefined
        }
        className={cn(
          'size-full scrollbar-none -outline-offset-2 focus-visible:outline-(length:--ip-focus-width) focus-visible:outline-(--just-focus-ring) [&::-webkit-scrollbar]:hidden',
          isVertical
            ? 'overflow-x-hidden overflow-y-auto py-2 pl-3'
            : 'flex items-center gap-3 overflow-x-auto overflow-y-hidden px-3',
          isVertical && (config.showScrollbar ? 'pr-5.5' : 'pr-3'),
          !isVertical && (config.showScrollbar ? 'pb-4' : 'pb-0')
        )}
      >
        {lines.map((line) => (
          <div
            key={line}
            className={cn(!isVertical && 'shrink-0 whitespace-nowrap')}
          >
            {line}
          </div>
        ))}
      </div>
      {useOverlay ? (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute',
            isVertical
              ? 'inset-x-0 bottom-0 h-6 bg-linear-to-t from-(--ip-surface) to-transparent'
              : 'inset-y-0 right-0 w-6 bg-linear-to-l from-(--ip-surface) to-transparent'
          )}
        />
      ) : null}
      {config.showScrollbar ? (
        <span
          aria-hidden="true"
          className={cn(
            'bg-ip-sunken neo:rounded-none pointer-events-none absolute rounded-full',
            isVertical
              ? 'inset-y-1.5 right-1.5 w-1.5'
              : 'inset-x-1.5 bottom-1.5 h-1.5'
          )}
        >
          <span
            className={cn(
              'bg-ip-border-control neo:bg-ip-text-primary neo:rounded-none absolute top-0 left-0 rounded-full',
              isVertical ? 'h-[45%] w-1.5' : 'h-1.5 w-[45%]'
            )}
          />
        </span>
      ) : null}
    </div>
  );
}
