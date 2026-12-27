import {
  BREAKPOINT_TOKENS as TOKENS,
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
} from '@/lib/constants/token-docs-data';

export const MAX_BREAKPOINT_WIDTH = 1536;
export const FLUID_HATCH =
  'repeating-linear-gradient(-45deg, var(--just-border-subtle) 0, var(--just-border-subtle) 2px, transparent 2px, transparent 7px)';

const clampWidth = (width: number) =>
  Math.min(Math.max(width, 0), MAX_BREAKPOINT_WIDTH);
const percent = (width: number) =>
  (clampWidth(width) / MAX_BREAKPOINT_WIDTH) * 100;
const band = {
  backgroundImage: FLUID_HATCH,
  left: `${percent(FLUID_MIN_WIDTH)}%`,
  width: `${percent(FLUID_MAX_WIDTH) - percent(FLUID_MIN_WIDTH)}%`,
};
const labels = [{ name: '0', width: 0 }, ...TOKENS];

function RulerLabels() {
  return (
    <div aria-hidden className="text-secondary relative mt-1.5 h-8 text-xs">
      {labels.map((token, index) => {
        const style =
          token.width === MAX_BREAKPOINT_WIDTH
            ? { right: 0 }
            : { left: `${percent(token.width)}%` };
        const align =
          token.width > 0 && token.width < MAX_BREAKPOINT_WIDTH
            ? '-translate-x-1/2'
            : '';
        const positionClass = index > 0 && index % 2 === 0 ? 'top-4' : 'top-0';
        return (
          <span
            key={token.name}
            style={style}
            className={`absolute leading-none whitespace-nowrap tabular-nums ${align} ${positionClass}`}
          >
            {token.name}
          </span>
        );
      })}
    </div>
  );
}

/** Draws the width marker and the fluid interpolation band. */
export function BreakpointRuler({
  width,
  label,
}: {
  width: number | null;
  label: string;
}) {
  const over = width !== null && width > MAX_BREAKPOINT_WIDTH;
  const position = width !== null ? percent(width) : 0;
  const shift = over
    ? '-translate-x-full'
    : position <= 0
      ? ''
      : '-translate-x-1/2';
  const marker = `bg-inverse absolute -inset-y-1 z-10 w-1 rounded-(--just-radius-xs) ${shift}`;
  const track =
    'bg-sunken border-border-subtle relative h-10 rounded-(--just-radius-sm) border';
  const fill =
    'bg-hover absolute inset-y-0 left-0 rounded-l-(--just-radius-sm)';
  const tick = 'bg-border-control absolute inset-y-0 w-px';
  const value = over
    ? `${width}px (> ${MAX_BREAKPOINT_WIDTH}px)`
    : `${width ?? 0}px`;

  return (
    <div className="min-w-0 pt-1">
      <div className={track}>
        {width !== null && (
          <span
            aria-hidden
            className={fill}
            style={{ width: `${position}%` }}
          />
        )}
        <span
          aria-hidden
          style={band}
          className="border-border-control absolute inset-y-0 border-x"
        />
        {TOKENS.slice(0, -1).map((token) => (
          <span
            key={token.name}
            aria-hidden
            className={tick}
            style={{ left: `${percent(token.width)}%` }}
          />
        ))}
        {width !== null && (
          <div
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={MAX_BREAKPOINT_WIDTH}
            aria-valuenow={clampWidth(width)}
            aria-valuetext={value}
            data-clamped={over}
            style={{ left: `${position}%` }}
            className={marker}
          />
        )}
      </div>
      <RulerLabels />
    </div>
  );
}
