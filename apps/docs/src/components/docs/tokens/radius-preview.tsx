'use client';

// Client leaf: manages preset scope and fluid viewport slider for radius previews.
import { useState } from 'react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import { NumberField } from '@/components/docs/playground/number-field';
import { PRESETS } from '@/lib/constants';
import {
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
  RADIUS_TOKENS,
  type RadiusToken,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import { presetScopeClass } from '@/lib/helpers/presets';
import { cn } from '@/lib/helpers/cn';
import type { JustUIPreset, Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';
import { lerpFluid } from './token-fluid-math';

export interface RadiusPreviewProps {
  lang?: Locale;
}

function resolveRadiusPx(
  token: RadiusToken,
  preset: JustUIPreset,
  viewportWidth: number
): number {
  if (token.name === 'full') return 9999;
  if (preset === 'neobrutalism') return 0;
  return lerpFluid(token.fluidMin, token.fluidMax, viewportWidth);
}

interface RadiusCardProps {
  token: RadiusToken;
  radiusPx: number;
  t: TokenDocsCopy;
}

function RadiusCard({ token, radiusPx, t }: RadiusCardProps) {
  const tokenName = `JustRadius.${token.name}`;
  const radiusLabel = `${radiusPx}px`;

  return (
    <div className="bg-ip-surface border-ip-border-subtle flex min-w-0 flex-col gap-3 rounded-(--just-radius-md) border p-3">
      <div className="flex h-16 items-center justify-center">
        <div
          aria-hidden="true"
          className="bg-ip-raised h-14 w-full max-w-24 border-solid"
          style={{
            borderRadius: radiusLabel,
            borderWidth: 'var(--ip-line)',
            borderColor: 'var(--ip-part-control-border)',
          }}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <TokenCopyButton
          value={tokenName}
          ariaLabel={`${t.copy}: ${tokenName}`}
          copiedLabel={t.copied}
          failedLabel={t.copyFailed}
          className="text-foreground -ml-1.5 max-w-full text-xs font-medium"
        >
          <span className="truncate">{tokenName}</span>
        </TokenCopyButton>
        <span className="text-secondary text-xs tabular-nums">
          {radiusLabel}
        </span>
      </div>
    </div>
  );
}

interface RadiusShapeRowProps {
  preset: JustUIPreset;
  t: TokenDocsCopy;
}

function RadiusShapeRow({ preset, t }: RadiusShapeRowProps) {
  const standardRadius = preset === 'neobrutalism' ? '0px' : '12px';
  const boxStyle = {
    borderWidth: 'var(--ip-line)',
    borderColor: 'var(--ip-part-control-border)',
  };

  return (
    <div className="border-ip-border-subtle flex flex-wrap items-center gap-4 border-t pt-4">
      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="bg-ip-raised h-9 w-14 border-solid"
          style={{ ...boxStyle, borderRadius: standardRadius }}
        />
        <span className="text-secondary text-xs">
          {t.radius.standardLabel}{' '}
          <span className="tabular-nums">({standardRadius})</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="bg-ip-raised h-9 w-16 border-solid"
          style={{ ...boxStyle, borderRadius: '9999px' }}
        />
        <span className="text-secondary text-xs">{t.radius.pillLabel}</span>
      </div>
      <div className="flex items-center gap-2">
        <div
          aria-hidden="true"
          className="bg-ip-raised size-9 border-solid"
          style={{ ...boxStyle, borderRadius: '9999px' }}
        />
        <span className="text-secondary text-xs">{t.radius.circleLabel}</span>
      </div>
    </div>
  );
}

/** Interactive preview of JustRadius tiers across presets and fluid viewport widths. */
export function RadiusPreview({ lang = 'en' }: RadiusPreviewProps) {
  const [preset, setPreset] = useState<JustUIPreset>('default');
  const [viewportWidth, setViewportWidth] = useState<number>(FLUID_MAX_WIDTH);
  const t = tokenDocsTranslations[lang];

  return (
    <div className="border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <ChoiceField
          label={t.preset}
          options={PRESETS}
          value={preset}
          onChange={setPreset}
          renderOption={(option) =>
            option === 'default' ? t.defaultPreset : t.neoPreset
          }
          className="w-full sm:w-64"
        />
        <NumberField
          label={t.viewportWidth}
          value={viewportWidth}
          min={FLUID_MIN_WIDTH}
          max={FLUID_MAX_WIDTH}
          step={8}
          suffix="px"
          onChange={setViewportWidth}
          className="w-full sm:w-64"
        />
      </div>

      <div className="ink-paper">
        <div
          className={cn(
            'flex flex-col gap-4 rounded-(--just-radius-md) p-3',
            presetScopeClass(preset)
          )}
        >
          {preset === 'neobrutalism' ? (
            <p className="text-secondary text-sm">{t.radius.sharpNote}</p>
          ) : null}

          <div
            role="group"
            aria-label={t.radius.gridLabel}
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {RADIUS_TOKENS.map((token) => (
              <RadiusCard
                key={token.name}
                token={token}
                radiusPx={resolveRadiusPx(token, preset, viewportWidth)}
                t={t}
              />
            ))}
          </div>

          <RadiusShapeRow preset={preset} t={t} />
        </div>
      </div>
    </div>
  );
}
