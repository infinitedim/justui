'use client';

// Client leaf: manages neutral tint preset, custom hue slider, and brightness preview.
import { useState } from 'react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import { NumberField } from '@/components/docs/playground/number-field';
import { TokenCopyButton } from '@/components/docs/tokens/token-copy-button';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';
import type { Locale } from '@/lib/types';

export interface TintPreviewProps {
  lang?: Locale;
}

const TINT_MODES = ['warm', 'graphite', 'custom'] as const;
type TintMode = (typeof TINT_MODES)[number];

const BRIGHTNESS_MODES = ['light', 'dark'] as const;
type BrightnessMode = (typeof BRIGHTNESS_MODES)[number];

// Values mirror JustTint.warm and JustTint.graphite in packages/core/lib/src/theme/tint.dart.
const DEFAULT_CHROMA = 0.0035;
const PRESET_HUES = {
  warm: 80,
  graphite: 260,
} as const;

function oklch(lightness: number, chroma: number, hue: number): string {
  return `oklch(${lightness} ${chroma} ${hue})`;
}

function buildDartExpression(mode: TintMode, hue: number): string {
  if (mode === 'warm') return 'JustTint.warm';
  if (mode === 'graphite') return 'JustTint.graphite';
  return `JustTint(hue: ${hue}, chroma: ${DEFAULT_CHROMA})`;
}

interface SwatchSpec {
  role: string;
  color: string;
}

function buildSwatches(
  brightness: BrightnessMode,
  hue: number,
  roles: { canvas: string; surface: string; raised: string; sunken: string }
): readonly SwatchSpec[] {
  const c = DEFAULT_CHROMA;
  if (brightness === 'light') {
    return [
      { role: roles.canvas, color: oklch(0.985, c, hue) },
      { role: roles.surface, color: oklch(1.0, 0, hue) },
      { role: roles.raised, color: oklch(1.0, 0, hue) },
      { role: roles.sunken, color: oklch(0.959, c, hue) },
    ];
  }
  return [
    { role: roles.canvas, color: oklch(0.155, c, hue) },
    { role: roles.surface, color: oklch(0.192, c, hue) },
    { role: roles.raised, color: oklch(0.227, c, hue) },
    { role: roles.sunken, color: oklch(0.135, c, hue) },
  ];
}

interface TintSwatchPanelProps {
  swatches: readonly SwatchSpec[];
  colors: { bg: string; border: string; primary: string; secondary: string };
  heading: string;
  body: string;
}

function TintSwatchPanel({
  swatches,
  colors,
  heading,
  body,
}: TintSwatchPanelProps) {
  return (
    <div
      data-tint-preview
      className="flex flex-col gap-4 rounded-(--just-radius-md) border p-4"
      style={{
        backgroundColor: colors.bg,
        borderColor: colors.border,
        color: colors.primary,
      }}
    >
      <div>
        <p className="text-sm font-medium">{heading}</p>
        <p className="mt-1 text-xs" style={{ color: colors.secondary }}>
          {body}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {swatches.map((swatch) => (
          <div key={swatch.role} className="min-w-0">
            <div
              aria-hidden="true"
              className="h-12 w-full rounded-(--just-radius-sm) border"
              style={{
                backgroundColor: swatch.color,
                borderColor: colors.border,
              }}
            />
            <span className="mt-1.5 block truncate font-mono text-xs">
              {swatch.role}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Interactive OKLCH neutral tint explorer for JustTint. */
export function TintPreview({ lang = 'en' }: TintPreviewProps) {
  const [mode, setMode] = useState<TintMode>('warm');
  const [customHue, setCustomHue] = useState<number>(210);
  const [brightness, setBrightness] = useState<BrightnessMode>('light');
  const t = getGuidesDictionary(lang).tintPreview;

  const activeHue = mode === 'custom' ? customHue : PRESET_HUES[mode];
  const dartCode = buildDartExpression(mode, activeHue);
  const isLight = brightness === 'light';
  const swatches = buildSwatches(brightness, activeHue, {
    canvas: t.canvasRole,
    surface: t.surfaceRole,
    raised: t.raisedRole,
    sunken: t.sunkenRole,
  });
  // Lightness values match packages/tokens/design/ink_and_paper.tokens.json roles.
  const colors = {
    bg: oklch(isLight ? 0.985 : 0.155, DEFAULT_CHROMA, activeHue),
    border: oklch(isLight ? 0.905 : 0.285, DEFAULT_CHROMA, activeHue),
    primary: oklch(isLight ? 0.174 : 0.955, DEFAULT_CHROMA, activeHue),
    secondary: oklch(isLight ? 0.376 : 0.815, DEFAULT_CHROMA, activeHue),
  };

  return (
    <div
      role="region"
      aria-label={t.regionLabel}
      className="not-prose border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChoiceField
          label={t.presetLabel}
          options={TINT_MODES}
          value={mode}
          onChange={setMode}
          renderOption={(o) =>
            o === 'warm'
              ? t.warmLabel
              : o === 'graphite'
                ? t.graphiteLabel
                : t.customLabel
          }
        />
        <ChoiceField
          label={t.brightnessLabel}
          options={BRIGHTNESS_MODES}
          value={brightness}
          onChange={setBrightness}
          renderOption={(o) => (o === 'light' ? t.lightLabel : t.darkLabel)}
        />
      </div>
      <NumberField
        label={t.hueLabel}
        value={activeHue}
        min={0}
        max={359}
        step={1}
        suffix=" deg"
        onChange={(next) => {
          setMode('custom');
          setCustomHue(next);
        }}
      />
      <TintSwatchPanel
        swatches={swatches}
        colors={colors}
        heading={t.sampleHeading}
        body={t.sampleBody}
      />
      <div className="border-border-subtle bg-sunken flex flex-wrap items-center justify-between gap-2 rounded-(--just-radius-md) border px-3 py-2">
        <code className="text-foreground font-mono text-xs">{dartCode}</code>
        <TokenCopyButton
          value={dartCode}
          ariaLabel={t.copyCodeLabel}
          copiedLabel={t.copied}
          failedLabel={t.copyFailed}
          className="text-foreground min-h-8 px-2 text-xs font-medium"
        >
          <span>{t.copy}</span>
        </TokenCopyButton>
      </div>
    </div>
  );
}
