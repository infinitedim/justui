'use client';

// Client leaf: reads window.innerWidth via resize listener for the live breakpoint ruler.
import { useEffect, useState } from 'react';
import { BREAKPOINT_TOKENS as TOKENS } from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy as Copy,
} from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';
import {
  BreakpointRuler,
  FLUID_HATCH,
  MAX_BREAKPOINT_WIDTH,
} from './breakpoint-ruler';
import { TokenCopyButton } from './token-copy-button';

const BAND_BG = { backgroundImage: FLUID_HATCH };
const SAMPLE_WIDTHS = [390, 640, 768, 1024, 1280] as const;
const findActive = (w: number) => TOKENS.findLast((b) => w >= b.width) ?? null;
const rangeFor = (width: number, baseLabel: string): string => {
  const index = TOKENS.findIndex((token) => token.width > width);
  if (index === 0) return `${baseLabel}: 0-${(TOKENS[0]?.width ?? 640) - 1}px`;
  const active = index < 0 ? TOKENS.at(-1) : TOKENS[index - 1];
  if (!active) return `${baseLabel}: 0-639px`;
  const next = index < 0 ? null : TOKENS[index];
  return next
    ? `${active.name}: ${active.width}-${next.width - 1}px`
    : `${active.name}: ${active.width}px+`;
};

function Markers({ w, bp }: { w: number | null; bp: Copy['breakpoints'] }) {
  const rows = [
    {
      name: 'sm',
      width: 640,
      label: bp.separatorMarker,
      active: w !== null && w >= 640,
      state: w !== null && w >= 640 ? bp.vertical : bp.horizontal,
    },
    {
      name: 'md',
      width: 768,
      label: bp.sidebarMarker,
      active: w !== null && w <= 768,
      state: w !== null && w <= 768 ? bp.collapsed : bp.expanded,
    },
  ] as const;
  const base = 'size-2 shrink-0 rounded-(--just-radius-xs) border';
  const dot = (active: boolean) =>
    active
      ? `${base} bg-inverse border-inverse`
      : `${base} bg-card border-border-control`;
  const box = 'border-border-subtle space-y-2 border-t pt-3 text-xs';
  return (
    <div role="region" aria-label={bp.markersLabel} className={box}>
      <p className="text-foreground font-medium">{bp.markersLabel}</p>
      <ul className="space-y-1.5 tabular-nums">
        {rows.map((row) => (
          <li key={row.name} className="flex flex-wrap items-center gap-2">
            <span aria-hidden className={dot(row.active)} />
            <code className="text-foreground font-medium">
              {row.width}px ({row.name})
            </code>
            <span className="text-secondary">{row.label}</span>
            {w !== null && (
              <span className="text-foreground font-medium">{row.state}</span>
            )}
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
            <span className="text-secondary tabular-nums">
              {t.breakpoints.minimumWidth}: {b.width}px
            </span>
            <span className="text-secondary tabular-nums">
              {t.breakpoints.activeRange}:{' '}
              {rangeFor(b.width, t.breakpoints.baseRange)}
            </span>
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
  const [sampleWidth, setSampleWidth] = useState<number | null>(null);
  useEffect(() => {
    const sync = () => setW(window.innerWidth);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  const shownWidth = sampleWidth ?? w;
  const active = shownWidth !== null ? findActive(shownWidth) : null;
  const card =
    'border-border-subtle bg-card min-w-0 space-y-4 rounded-(--just-radius-lg) border p-4';
  const badge =
    'bg-sunken border-border-subtle text-foreground rounded-(--just-radius-sm) border px-2 py-0.5 text-xs font-medium';
  const swatch =
    'border-border-control h-3 w-5 shrink-0 rounded-(--just-radius-xs) border';
  const readout = shownWidth === null ? '--' : `${shownWidth}px`;
  const range = shownWidth === null ? null : rangeFor(shownWidth, bp.baseRange);
  const widthLabel =
    sampleWidth === null ? bp.currentViewport : bp.simulatedWidth;
  const sampleButton =
    'border-border-control min-h-11 rounded-(--just-radius-md) border px-3 text-xs font-medium';
  return (
    <div className="my-6 min-w-0 space-y-4">
      <section aria-label={bp.rulerLabel} className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-secondary">{widthLabel}</span>
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="text-foreground font-medium">{readout}</span>
            {shownWidth !== null && shownWidth > MAX_BREAKPOINT_WIDTH && (
              <span className="text-secondary text-xs">
                (&gt; {MAX_BREAKPOINT_WIDTH}px)
              </span>
            )}
            {range && <span className={badge}>{range}</span>}
          </div>
        </div>
        <div
          role="group"
          aria-label={bp.exploreWidths}
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={sampleWidth === null}
            onClick={() => setSampleWidth(null)}
            className={`${sampleButton} ${sampleWidth === null ? 'bg-inverse text-on-inverse' : 'bg-card text-foreground hover:bg-hover'}`}
          >
            {bp.liveWindow}
          </button>
          {SAMPLE_WIDTHS.map((width) => (
            <button
              key={width}
              type="button"
              aria-pressed={sampleWidth === width}
              onClick={() => setSampleWidth(width)}
              className={`${sampleButton} ${sampleWidth === width ? 'bg-inverse text-on-inverse' : 'bg-card text-foreground hover:bg-hover'}`}
            >
              {width}px
            </button>
          ))}
        </div>
        <BreakpointRuler width={shownWidth} label={widthLabel} />
        <div className="text-secondary flex items-center gap-2 text-xs">
          <span aria-hidden style={BAND_BG} className={swatch} />
          <span>{bp.fluidBand}</span>
        </div>
        <Markers w={shownWidth} bp={bp} />
      </section>
      <TokenGrid active={active?.name ?? null} t={t} />
    </div>
  );
}
