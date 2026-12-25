'use client';

// Client leaf: manages interactive sample text, tabular numerals, and fluid ramp preview state.
import { useId, useState } from 'react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import { BooleanField } from '@/components/docs/playground/controls';
import { NumberField } from '@/components/docs/playground/number-field';
import {
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
  TYPOGRAPHY_TOKENS,
  type TypographyToken,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';
import { adaptiveLineHeight, lerpFluid } from './token-fluid-math';

const TYPE_MODES = ['static', 'fluid'] as const;
type TypeMode = (typeof TYPE_MODES)[number];
const CARD_CLS =
  'border-border-subtle bg-card flex min-w-0 flex-col gap-3 rounded-(--just-radius-lg) border p-4';
const SAMPLE_CLS =
  'text-foreground min-w-0 text-xl/snug font-semibold wrap-break-word';
const NUMS_CLS =
  'border-border-subtle text-secondary flex flex-col gap-1 border-t pt-3 text-sm';

function SpecimenPair(p: {
  sample: string;
  tabular: boolean;
  t: TokenDocsCopy;
}) {
  const num = p.tabular ? 'tabular-nums' : 'proportional-nums';
  const fonts = [
    ['var(--font-sans)', p.t.typography.sansHeading],
    ['var(--font-mono)', p.t.typography.monoHeading],
  ] as const;
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      {fonts.map(([fontFamily, heading]) => (
        <div key={fontFamily} className={CARD_CLS}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-secondary font-medium">{heading}</span>
            <span className="text-tertiary">{p.t.typography.numbersLabel}</span>
          </div>
          <p className={SAMPLE_CLS} style={{ fontFamily }}>
            {p.sample}
          </p>
          <div className={`${NUMS_CLS} ${num}`} style={{ fontFamily }}>
            <span>1,234.56 / 8,901.20</span>
            <span>0123456789</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function RampRow(p: {
  token: TypographyToken;
  sample: string;
  mode: TypeMode;
  width: number;
  copy: TokenDocsCopy;
}) {
  const { token, mode, width, copy } = p;
  const fluid =
    mode === 'fluid' && token.fluidMin !== null && token.fluidMax !== null;
  const size =
    mode === 'fluid' && token.fluidMin !== null && token.fluidMax !== null
      ? lerpFluid(token.fluidMin, token.fluidMax, width)
      : token.size;
  const height = fluid ? adaptiveLineHeight(size) : token.height;
  const dart = `JustTypo.${token.name}`;
  const style = {
    fontSize: `${size}px`,
    fontWeight: token.weight,
    lineHeight: String(height),
    letterSpacing: `${token.letterSpacing}px`,
  };
  return (
    <div className="min-w-0 space-y-2 overflow-hidden px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <TokenCopyButton
            value={dart}
            ariaLabel={`${copy.copyRole}: ${dart}`}
            copiedLabel={copy.copied}
            failedLabel={copy.copyFailed}
            className="-ml-1.5"
          >
            <code className="text-foreground text-xs font-medium">{dart}</code>
          </TokenCopyButton>
          {mode === 'fluid' && token.fluidMin === null && (
            <span className="border-border-subtle bg-sunken text-tertiary rounded-(--just-radius-sm) border px-1.5 py-0.5 text-xs">
              {copy.typography.staticMode}
            </span>
          )}
        </div>
        <span className="text-tertiary text-xs tabular-nums">
          {size}px / {token.weightLabel} / {height} / {token.letterSpacing}px
        </span>
      </div>
      <p
        className="text-foreground min-w-0 font-sans wrap-break-word"
        style={style}
      >
        {p.sample}
      </p>
    </div>
  );
}

/** Interactive font specimen cards and 11-step static/fluid typography ramp. */
export function TypographyPreview({ lang = 'en' }: { lang?: Locale }) {
  const t = tokenDocsTranslations[lang];
  const sampleId = useId();
  const [sample, setSample] = useState(t.typography.defaultSample);
  const [tabular, setTabular] = useState(true);
  const [mode, setMode] = useState<TypeMode>('static');
  const [width, setWidth] = useState(FLUID_MAX_WIDTH);
  return (
    <div className="my-6 min-w-0 space-y-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="min-w-0">
          <label
            htmlFor={sampleId}
            className="mb-1.5 block text-sm font-medium"
          >
            {t.typography.sampleLabel}
          </label>
          <input
            id={sampleId}
            type="text"
            aria-label={t.typography.sampleLabel}
            value={sample}
            onChange={(e) => setSample(e.currentTarget.value)}
            className="bg-card text-foreground border-border-control focus-visible:outline-foreground min-h-11 w-full rounded-(--just-radius-md) border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid"
          />
        </div>
        <BooleanField
          label={t.typography.tabularNums}
          checked={tabular}
          onChange={setTabular}
        />
      </div>
      <SpecimenPair sample={sample} tabular={tabular} t={t} />
      <div className="border-border-subtle bg-sunken grid min-w-0 gap-4 rounded-(--just-radius-lg) border p-4 sm:grid-cols-[13rem_1fr] sm:items-end">
        <ChoiceField
          label={`${t.typography.staticMode} / ${t.typography.fluidMode}`}
          hideLabel
          options={TYPE_MODES}
          value={mode}
          onChange={setMode}
          renderOption={(o) =>
            o === 'static' ? t.typography.staticMode : t.typography.fluidMode
          }
        />
        {mode === 'fluid' && (
          <NumberField
            label={t.viewportWidth}
            value={width}
            min={FLUID_MIN_WIDTH}
            max={FLUID_MAX_WIDTH}
            step={8}
            suffix="px"
            onChange={setWidth}
          />
        )}
      </div>
      <div className="divide-border-subtle border-border-subtle bg-card divide-y rounded-(--just-radius-lg) border">
        {TYPOGRAPHY_TOKENS.map((token) => (
          <RampRow
            key={token.name}
            token={token}
            sample={sample}
            mode={mode}
            width={width}
            copy={t}
          />
        ))}
      </div>
    </div>
  );
}
