import { CURVE_TOKENS, type CurveToken } from '@/lib/constants/token-docs-data';
import type { TokenDocsCopy } from '@/lib/constants/token-docs-translations';
import { cn } from '@/lib/helpers/cn';
import { TokenCopyButton } from './token-copy-button';
import { Bar } from './motion-preview-duration';

const px = (v: number) => 24 + v * 192;
const py = (v: number) => 148 - v * 80;
const CHIP_BASE =
  'min-h-8 cursor-pointer rounded-(--just-radius-sm) border px-2.5 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none';

function CurveSvg({ active }: { active: CurveToken }) {
  const [x1, y1, x2, y2] = active.points;
  const curveD = `M${px(0)} ${py(0)} C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(1)} ${py(1)}`;
  const handleD = `M${px(0)} ${py(0)} L${px(x1)} ${py(y1)} M${px(1)} ${py(1)} L${px(x2)} ${py(y2)}`;
  const handles: ReadonlyArray<readonly [number, number]> = [
    [x1, y1],
    [x2, y2],
  ];
  return (
    <svg
      viewBox="0 0 240 176"
      role="img"
      aria-label={active.label}
      className="bg-sunken border-border-subtle w-full rounded-(--just-radius-md) border"
    >
      <path
        d="M24 68h192v80H24z"
        fill="none"
        stroke="var(--just-border-subtle)"
      />
      <path
        d="M24 148L216 68"
        stroke="var(--just-border-subtle)"
        strokeDasharray="4 4"
      />
      <path d={handleD} stroke="var(--just-text-tertiary)" fill="none" />
      {handles.map(([hx, hy], i) => (
        <circle
          key={i}
          cx={px(hx)}
          cy={py(hy)}
          r="3.5"
          fill="var(--just-surface)"
          stroke="var(--just-text-secondary)"
          strokeWidth="1.5"
        />
      ))}
      <path
        d={curveD}
        fill="none"
        stroke="var(--just-text-primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface CurvePlotProps {
  t: TokenDocsCopy;
  active: CurveToken;
  onSelect: (c: CurveToken) => void;
  atEnd: boolean;
  ms: number;
}

export function CurvePlot({ t, active, onSelect, atEnd, ms }: CurvePlotProps) {
  const [x1, y1, x2, y2] = active.points;
  const dart = `JustCurves.${active.name}`;
  return (
    <section
      aria-label={t.motion.curvesLabel}
      className="border-border-subtle space-y-3 border-t pt-5"
    >
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label={t.motion.curvesLabel}
      >
        {CURVE_TOKENS.map((c) => {
          const on = c.name === active.name;
          return (
            <button
              key={c.name}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(c)}
              className={cn(
                CHIP_BASE,
                on
                  ? 'bg-inverse text-on-inverse border-inverse'
                  : 'border-border-control text-secondary hover:bg-hover'
              )}
            >
              {c.name}
            </button>
          );
        })}
      </div>
      <div className="grid gap-4 sm:grid-cols-[15rem_1fr] sm:items-center">
        <CurveSvg active={active} />
        <div className="min-w-0 space-y-3">
          <div className="flex flex-col items-start gap-1">
            <TokenCopyButton
              value={dart}
              ariaLabel={`${t.copy}: ${dart}`}
              copiedLabel={t.copied}
              failedLabel={t.copyFailed}
              className="-ml-1.5"
            >
              <code className="text-foreground text-sm font-medium">
                {dart}
              </code>
            </TokenCopyButton>
            <code className="text-secondary text-xs tabular-nums">
              {active.label}
            </code>
          </div>
          <Bar
            id={`curve-${active.name}`}
            atEnd={atEnd}
            ms={ms}
            easing={`cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`}
          />
        </div>
      </div>
    </section>
  );
}
