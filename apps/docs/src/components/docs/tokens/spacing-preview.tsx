'use client';

// Client leaf: manages fluid viewport width and h/v insets sliders for spacing previews.
import { useState } from 'react';
import { NumberField } from '@/components/docs/playground/number-field';
import {
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
  SPACING_TOKENS,
  type SpacingToken,
} from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';
import { lerpFluid } from './token-fluid-math';

const DEFAULT_H_INDEX = 4;
const DEFAULT_V_INDEX = 3;
const FALLBACK_SPACING: SpacingToken = {
  name: 'lg',
  value: 16,
  fluidMin: 12,
  fluidMax: 16,
};
const GRID_CUE_STYLE = {
  backgroundImage:
    'repeating-linear-gradient(to right, var(--just-border-subtle) 0, var(--just-border-subtle) 1px, transparent 1px, transparent 4px)',
};

function spacingAt(index: number): SpacingToken {
  return SPACING_TOKENS[index] ?? SPACING_TOKENS[0] ?? FALLBACK_SPACING;
}

interface SpacingPreviewProps {
  lang?: Locale;
}

/** Proportional 9-step spacing scale with live fluid viewport slider. */
export function SpacingPreview({ lang = 'en' }: SpacingPreviewProps) {
  const t = tokenDocsTranslations[lang];
  const [viewportWidth, setViewportWidth] = useState<number>(FLUID_MAX_WIDTH);

  return (
    <div className="my-6 min-w-0 space-y-4">
      <div className="border-border-subtle bg-sunken rounded-(--just-radius-lg) border p-4">
        <NumberField
          label={t.viewportWidth}
          value={viewportWidth}
          min={FLUID_MIN_WIDTH}
          max={FLUID_MAX_WIDTH}
          step={8}
          suffix="px"
          onChange={setViewportWidth}
        />
      </div>

      <section
        aria-label={t.spacing.barsLabel}
        className="border-border-subtle bg-card divide-border-subtle min-w-0 divide-y rounded-(--just-radius-lg) border"
      >
        {SPACING_TOKENS.map((token) => {
          const scaled = lerpFluid(
            token.fluidMin,
            token.fluidMax,
            viewportWidth
          );
          const dartToken = `JustSpacing.${token.name}`;
          return (
            <div
              key={token.name}
              className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:grid-cols-[10rem_1fr_4rem]"
            >
              <TokenCopyButton
                value={dartToken}
                ariaLabel={`${t.copyRole}: ${dartToken}`}
                copiedLabel={t.copied}
                failedLabel={t.copyFailed}
                className="-ml-1.5 w-fit"
              >
                <code className="text-foreground text-xs font-medium">
                  {dartToken}
                </code>
              </TokenCopyButton>
              <span className="text-secondary text-right text-xs tabular-nums sm:order-last">
                {scaled}px
              </span>
              <div
                style={GRID_CUE_STYLE}
                className="border-border-subtle col-span-2 flex h-6 min-w-0 items-center overflow-hidden rounded-(--just-radius-xs) border sm:col-span-1"
              >
                <span
                  aria-hidden="true"
                  className="bg-inverse h-3 shrink-0 rounded-(--just-radius-xs) transition-[width] duration-150 motion-reduce:transition-none"
                  style={{ width: `${scaled}px` }}
                />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

/** Interactive box-model preview for JustSpacing.insets(h: ..., v: ...). */
export function SpacingInsetsDemo({ lang = 'en' }: SpacingPreviewProps) {
  const t = tokenDocsTranslations[lang];
  const [hIndex, setHIndex] = useState<number>(DEFAULT_H_INDEX);
  const [vIndex, setVIndex] = useState<number>(DEFAULT_V_INDEX);
  const hToken = spacingAt(hIndex);
  const vToken = spacingAt(vIndex);
  const maxIndex = SPACING_TOKENS.length - 1;
  const snippet = `JustSpacing.insets(h: JustSpacing.${hToken.name}, v: JustSpacing.${vToken.name})`;

  return (
    <div className="my-6 min-w-0 space-y-4">
      <div className="border-border-subtle bg-sunken grid min-w-0 gap-4 rounded-(--just-radius-lg) border p-4 sm:grid-cols-2">
        <NumberField
          label={`${t.spacing.horizontal}: ${hToken.name} (${hToken.value}px)`}
          value={hIndex}
          min={0}
          max={maxIndex}
          step={1}
          onChange={setHIndex}
        />
        <NumberField
          label={`${t.spacing.vertical}: ${vToken.name} (${vToken.value}px)`}
          value={vIndex}
          min={0}
          max={maxIndex}
          step={1}
          onChange={setVIndex}
        />
      </div>

      <section
        aria-label={t.spacing.insetsLabel}
        className="border-border-subtle bg-card flex min-w-0 flex-col items-start gap-4 rounded-(--just-radius-lg) border p-4"
      >
        <div
          className="bg-hover border-border-subtle inline-flex max-w-full rounded-(--just-radius-md) border border-dashed transition-[padding] duration-150 motion-reduce:transition-none"
          style={{
            paddingLeft: `${hToken.value}px`,
            paddingRight: `${hToken.value}px`,
            paddingTop: `${vToken.value}px`,
            paddingBottom: `${vToken.value}px`,
          }}
        >
          <div className="bg-card border-border-control text-foreground rounded-(--just-radius-sm) border px-3 py-2 text-sm font-medium">
            {t.spacing.contentLabel}
          </div>
        </div>

        <div className="bg-sunken border-border-subtle flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-(--just-radius-md) border px-3 py-2">
          <code className="text-foreground min-w-0 text-xs break-all">
            {snippet}
          </code>
          <TokenCopyButton
            value={snippet}
            ariaLabel={`${t.copyDart}: ${snippet}`}
            copiedLabel={t.copied}
            failedLabel={t.copyFailed}
          />
        </div>
      </section>
    </div>
  );
}
