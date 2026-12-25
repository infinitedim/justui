'use client';

// Client leaf: manages playback, slow-mo, reduced-motion, and curve selection for motion previews.
import { useEffect, useRef, useState } from 'react';
import { BooleanField } from '@/components/docs/playground/controls';
import {
  CURVE_TOKENS,
  DURATION_TOKENS,
  SPRING_TOKENS,
  type CurveToken,
  type SpringToken,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import { cn } from '@/lib/helpers/cn';
import type { Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';

const DASH: Record<string, string | undefined> = {
  smooth: '6 3',
  expressive: '2 3',
};
const px = (v: number) => 24 + v * 192;
const py = (v: number) => 148 - v * 80;
const FALLBACK: CurveToken = {
  name: 'emphasized',
  points: [0.2, 0, 0, 1],
  label: 'Cubic(0.2, 0.0, 0.0, 1.0)',
};
const CHIP_BASE =
  'min-h-8 cursor-pointer rounded-(--just-radius-sm) border px-2.5 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none';

function springPath(s: SpringToken): string {
  const w0 = Math.sqrt(s.stiffness / s.mass);
  const z = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  const val = (t: number) => {
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z);
      const ratio = z / Math.sqrt(1 - z * z);
      return (
        1 -
        Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ratio * Math.sin(wd * t))
      );
    }
    const rt = Math.sqrt(Math.max(0, z * z - 1));
    if (rt === 0) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const [r1, r2] = [-w0 * (z - rt), -w0 * (z + rt)];
    return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  };
  return Array.from({ length: 49 }, (_, i) => {
    const f = i / 48;
    return `${i ? 'L' : 'M'}${px(f).toFixed(1)} ${(128 - val(f * 0.8) * 84).toFixed(1)}`;
  }).join(' ');
}

function springStroke(name: string): string {
  return name === 'smooth'
    ? 'var(--just-text-secondary)'
    : 'var(--just-text-primary)';
}

function Bar({
  id,
  atEnd,
  ms,
  easing,
}: {
  id: string;
  atEnd: boolean;
  ms: number;
  easing: string;
}) {
  return (
    <div className="bg-sunken border-border-subtle col-span-2 h-3 overflow-hidden rounded-(--just-radius-xs) border sm:col-span-1">
      <div
        aria-hidden="true"
        data-duration-track={id}
        className={cn(
          'bg-inverse size-full origin-left',
          atEnd
            ? 'transition-transform motion-reduce:transition-none'
            : 'transition-none'
        )}
        style={{
          transform: atEnd ? 'scaleX(1)' : 'scaleX(0)',
          transitionDuration: `${ms}ms`,
          transitionTimingFunction: easing,
        }}
      />
    </div>
  );
}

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

interface DurationSectionProps {
  t: TokenDocsCopy;
  atEnd: boolean;
  hasPlayed: boolean;
  slowMo: boolean;
  reduced: boolean;
  onPlay: () => void;
  onSlowMo: (v: boolean) => void;
  onReduced: (v: boolean) => void;
}

function DurationSection({
  t,
  atEnd,
  hasPlayed,
  slowMo,
  reduced,
  onPlay,
  onSlowMo,
  onReduced,
}: DurationSectionProps) {
  const ease = 'cubic-bezier(0.2, 0, 0, 1)';
  return (
    <section aria-label={t.motion.durationsLabel} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPlay}
          className="bg-inverse text-on-inverse hover:bg-inverse-hover min-h-9 cursor-pointer rounded-(--just-radius-sm) px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none"
        >
          {hasPlayed ? t.motion.replay : t.motion.playAll}
        </button>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <BooleanField
            label={t.motion.slowMo}
            checked={slowMo}
            onChange={onSlowMo}
          />
          <BooleanField
            label={t.motion.reducedPreview}
            checked={reduced}
            onChange={onReduced}
          />
        </div>
      </div>
      <div className="space-y-2">
        {DURATION_TOKENS.map((tok) => {
          const ms = reduced ? 0 : slowMo ? tok.ms * 5 : tok.ms;
          const dart = `JustDuration.${tok.name}`;
          return (
            <div
              key={tok.name}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[11.5rem_minmax(0,1fr)_3.75rem]"
            >
              <TokenCopyButton
                value={dart}
                ariaLabel={`${t.copy}: ${dart}`}
                copiedLabel={t.copied}
                failedLabel={t.copyFailed}
                className="-ml-1.5 w-full justify-between"
              >
                <code className="text-foreground text-xs font-medium whitespace-nowrap">
                  {dart}
                </code>
              </TokenCopyButton>
              <span className="text-secondary text-right text-xs tabular-nums sm:order-last">
                {ms}ms
              </span>
              <Bar id={tok.name} atEnd={atEnd} ms={ms} easing={ease} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface CurvePlotProps {
  t: TokenDocsCopy;
  active: CurveToken;
  onSelect: (c: CurveToken) => void;
  atEnd: boolean;
  ms: number;
}

function CurvePlot({ t, active, onSelect, atEnd, ms }: CurvePlotProps) {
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

function SpringPlot({ t }: { t: TokenDocsCopy }) {
  return (
    <section
      aria-label={t.motion.springsLabel}
      className="border-border-subtle space-y-3 border-t pt-5"
    >
      <svg
        viewBox="0 0 240 148"
        role="img"
        aria-label={t.motion.springsLabel}
        className="bg-sunken border-border-subtle max-h-56 w-full rounded-(--just-radius-md) border"
      >
        <path d="M24 128H216" stroke="var(--just-border-subtle)" />
        <path
          d="M24 44H216"
          stroke="var(--just-border-subtle)"
          strokeDasharray="4 4"
        />
        {SPRING_TOKENS.map((s) => (
          <path
            key={s.name}
            d={springPath(s)}
            fill="none"
            stroke={springStroke(s.name)}
            strokeWidth={s.name === 'snappy' ? 2.25 : 2}
            strokeDasharray={DASH[s.name]}
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {SPRING_TOKENS.map((s) => {
          const dart = `JustSpring.${s.name}`;
          return (
            <div key={s.name} className="flex items-center gap-1.5 text-xs">
              <svg
                width="18"
                height="8"
                aria-hidden="true"
                className="shrink-0"
              >
                <line
                  x1="0"
                  y1="4"
                  x2="18"
                  y2="4"
                  stroke={springStroke(s.name)}
                  strokeWidth="2"
                  strokeDasharray={DASH[s.name]}
                />
              </svg>
              <TokenCopyButton
                value={dart}
                ariaLabel={`${t.copy}: ${dart}`}
                copiedLabel={t.copied}
                failedLabel={t.copyFailed}
                className="-mx-1"
              >
                <code className="text-foreground font-medium">{dart}</code>
              </TokenCopyButton>
              <span className="text-tertiary tabular-nums">
                m {s.mass} / k {s.stiffness} / c {s.damping}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Interactive preview of JustDuration, JustCurves, and JustSpring motion tokens. */
export function MotionPreview({ lang = 'en' }: { lang?: Locale }) {
  const t = tokenDocsTranslations[lang];
  const [hasPlayed, setHasPlayed] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [curve, setCurve] = useState<CurveToken>(CURVE_TOKENS[0] ?? FALLBACK);
  const raf = useRef<number>(0);

  useEffect(() => () => window.cancelAnimationFrame(raf.current), []);

  function play(): void {
    window.cancelAnimationFrame(raf.current);
    setHasPlayed(true);
    if (!atEnd) return setAtEnd(true);
    setAtEnd(false);
    raf.current = window.requestAnimationFrame(() => {
      raf.current = window.requestAnimationFrame(() => setAtEnd(true));
    });
  }

  return (
    <div className="not-prose border-border-subtle bg-card my-6 min-w-0 space-y-5 rounded-(--just-radius-lg) border p-4">
      <DurationSection
        t={t}
        atEnd={atEnd}
        hasPlayed={hasPlayed}
        slowMo={slowMo}
        reduced={reduced}
        onPlay={play}
        onSlowMo={setSlowMo}
        onReduced={setReduced}
      />
      <CurvePlot
        t={t}
        active={curve}
        onSelect={(c) => {
          setCurve(c);
          play();
        }}
        atEnd={atEnd}
        ms={reduced ? 0 : slowMo ? 2000 : 400}
      />
      <SpringPlot t={t} />
    </div>
  );
}
