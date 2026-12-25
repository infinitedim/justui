'use client';

// Client leaf: reads window.innerWidth via resize listener for the live breakpoint ruler.
import { useEffect, useState } from 'react';
import {
  BREAKPOINT_TOKENS as TOKENS,
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy as Copy,
} from '@/lib/constants/token-docs-translations';
import { cn } from '@/lib/helpers/cn';
import type { Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';

const MAX_W = 1536;
const HATCH =
  'repeating-linear-gradient(-45deg, var(--just-border-subtle) 0, var(--just-border-subtle) 2px, transparent 2px, transparent 7px)';
const clampW = (w: number) => Math.min(Math.max(w, 0), MAX_W);
const pct = (w: number) => (clampW(w) / MAX_W) * 100;
const BAND_BG = { backgroundImage: HATCH };
const BAND = {
  ...BAND_BG,
  left: `${pct(FLUID_MIN_WIDTH)}%`,
  width: `${pct(FLUID_MAX_WIDTH) - pct(FLUID_MIN_WIDTH)}%`,
};
const LABELS = [{ name: '0', width: 0 }, ...TOKENS];
const findActive = (w: number) => TOKENS.findLast((b) => w >= b.width) ?? null;

function Ruler({ w, label }: { w: number | null; label: string }) {
  const over = w !== null && w > MAX_W;
  const pos = w !== null ? pct(w) : 0;
  const shift = over ? '-translate-x-full' : pos <= 0 ? '' : '-translate-x-1/2';
  const mCls = `bg-inverse absolute -inset-y-1 z-10 w-1 rounded-(--just-radius-xs) ${shift}`;
  const tCls =
    'bg-sunken border-border-subtle relative h-10 rounded-(--just-radius-sm) border';
  const fCls =
    'bg-hover absolute inset-y-0 left-0 rounded-l-(--just-radius-sm)';
  const lbl = 'absolute leading-none whitespace-nowrap tabular-nums';
  const txt = over ? `${w}px (> ${MAX_W}px)` : `${w ?? 0}px`;
  const bandCls = 'border-border-control absolute inset-y-0 border-x';
  const tickCls = 'bg-border-control absolute inset-y-0 w-px';
  return (
    <div className="min-w-0 pt-1">
      <div className={tCls}>
        {w !== null && (
          <span aria-hidden className={fCls} style={{ width: `${pos}%` }} />
        )}
        <span aria-hidden style={BAND} className={bandCls} />
        {TOKENS.slice(0, -1).map((b) => (
          <span
            key={b.name}
            aria-hidden
            className={tickCls}
            style={{ left: `${pct(b.width)}%` }}
          />
        ))}
        {w !== null && (
          <div
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={MAX_W}
            aria-valuenow={clampW(w)}
            aria-valuetext={txt}
            data-clamped={over}
            style={{ left: `${pos}%` }}
            className={mCls}
          />
        )}
      </div>
      <div aria-hidden className="text-secondary relative mt-1.5 h-8 text-xs">
        {LABELS.map((b, i) => {
          const st =
            b.width === MAX_W ? { right: 0 } : { left: `${pct(b.width)}%` };
          const al = b.width > 0 && b.width < MAX_W && '-translate-x-1/2';
          const cls = cn(lbl, al, i > 0 && i % 2 === 0 ? 'top-4' : 'top-0');
          return (
            <span key={b.name} style={st} className={cls}>
              {b.name}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Markers({ w, bp }: { w: number | null; bp: Copy['breakpoints'] }) {
  const rows = [
    ['sm', 640, bp.separatorMarker],
    ['md', 768, bp.sidebarMarker],
  ] as const;
  const base = 'size-2 shrink-0 rounded-(--just-radius-xs) border';
  const dot = (px: number) =>
    w !== null && w >= px
      ? `${base} bg-inverse border-inverse`
      : `${base} bg-card border-border-control`;
  const box = 'border-border-subtle space-y-2 border-t pt-3 text-xs';
  return (
    <div role="region" aria-label={bp.markersLabel} className={box}>
      <p className="text-foreground font-medium">{bp.markersLabel}</p>
      <ul className="space-y-1.5 tabular-nums">
        {rows.map(([n, px, text]) => (
          <li key={n} className="flex flex-wrap items-center gap-2">
            <span aria-hidden className={dot(px)} />
            <code className="text-foreground font-medium">
              {px}px ({n})
            </code>
            <span className="text-secondary">{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TokenGrid({ active, t }: { active: string | null; t: Copy }) {
  const grid =
    'grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5';
  const base =
    'flex min-w-0 flex-col gap-1 rounded-(--just-radius-md) border px-3 py-2.5 text-xs';
  return (
    <div className={grid}>
      {TOKENS.map((b) => {
        const dart = `JustBreakpoints.${b.name}`;
        const on = active === b.name;
        const c = on
          ? `${base} border-border-control bg-hover`
          : `${base} border-border-subtle bg-card`;
        return (
          <div key={b.name} data-active={on ? 'true' : undefined} className={c}>
            <TokenCopyButton
              value={dart}
              ariaLabel={`${t.copyRole}: ${dart}`}
              copiedLabel={t.copied}
              failedLabel={t.copyFailed}
              className="-ml-1.5 w-fit max-w-full"
            >
              <code className="text-foreground font-medium">{dart}</code>
            </TokenCopyButton>
            <span className="text-secondary tabular-nums">{b.width}px</span>
          </div>
        );
      })}
    </div>
  );
}

/** Proportional 0-1536px breakpoint ruler with live viewport marker and fluid zone. */
export function BreakpointsPreview({ lang = 'en' }: { lang?: Locale }) {
  const t = tokenDocsTranslations[lang];
  const bp = t.breakpoints;
  const [w, setW] = useState<number | null>(null);
  useEffect(() => {
    const sync = () => setW(window.innerWidth);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  const active = w !== null ? findActive(w) : null;
  const card =
    'border-border-subtle bg-card min-w-0 space-y-4 rounded-(--just-radius-lg) border p-4';
  const badge =
    'bg-sunken border-border-subtle text-foreground rounded-(--just-radius-sm) border px-2 py-0.5 text-xs font-medium';
  const swatch =
    'border-border-control h-3 w-5 shrink-0 rounded-(--just-radius-xs) border';
  const readout = w === null ? '--' : `${w}px`;
  const range = active ? `>= ${active.name}` : '< sm';
  return (
    <div className="my-6 min-w-0 space-y-4">
      <section aria-label={bp.rulerLabel} className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-secondary">{bp.currentViewport}</span>
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="text-foreground font-medium">{readout}</span>
            {w !== null && w > MAX_W && (
              <span className="text-secondary text-xs">(&gt; {MAX_W}px)</span>
            )}
            {w !== null && <span className={badge}>{range}</span>}
          </div>
        </div>
        <Ruler w={w} label={bp.currentViewport} />
        <div className="text-secondary flex items-center gap-2 text-xs">
          <span aria-hidden style={BAND_BG} className={swatch} />
          <span>{bp.fluidBand}</span>
        </div>
        <Markers w={w} bp={bp} />
      </section>
      <TokenGrid active={active?.name ?? null} t={t} />
    </div>
  );
}
