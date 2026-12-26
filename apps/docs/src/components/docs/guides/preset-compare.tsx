'use client';

// Client leaf: toggles pressed and selected preview state across both presets.
import { useId, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';
import { presetScopeClass } from '@/lib/helpers/presets';
import type { GuidesDictionary } from '@/lib/constants/guides-translations';
import type { JustUIPreset, Locale } from '@/lib/types';

export interface PresetCompareProps {
  lang?: Locale;
}

interface PresetPanelProps {
  preset: JustUIPreset;
  pressed: boolean;
  t: GuidesDictionary['presetCompare'];
}

function PresetDeltaList({
  preset,
  t,
}: {
  preset: JustUIPreset;
  t: GuidesDictionary['presetCompare'];
}) {
  const isNeo = preset === 'neobrutalism';
  const rows = [
    { label: t.borderWidth, value: isNeo ? t.neoBorder : t.defaultBorder },
    { label: t.radius, value: isNeo ? t.neoRadius : t.defaultRadius },
    { label: t.shadowOffset, value: isNeo ? t.neoShadow : t.defaultShadow },
    { label: t.motionFast, value: isNeo ? t.neoMotion : t.defaultMotion },
  ];

  return (
    <dl
      aria-label={t.deltasLabel}
      className="border-border-subtle mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-xs"
    >
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-tertiary font-mono wrap-break-word">
            {row.label}
          </dt>
          <dd className="text-foreground font-mono font-medium tabular-nums">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PresetPanel({ preset, pressed, t }: PresetPanelProps) {
  const inputId = useId();
  const isNeo = preset === 'neobrutalism';
  const title = isNeo ? t.neoTitle : t.defaultTitle;

  return (
    <section
      aria-label={title}
      className={cn(
        'border-border bg-card flex min-w-0 flex-col rounded-(--just-radius-md) border-(length:--just-border-width) p-4 shadow-sm',
        presetScopeClass(preset)
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-foreground text-base font-medium">{title}</h3>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full border-(length:--just-border-width) px-2.5 py-0.5 text-xs font-medium',
            pressed
              ? 'bg-inverse text-on-inverse border-inverse'
              : 'bg-sunken text-foreground border-(--just-part-control-border)'
          )}
        >
          <CheckCircle2 size={12} aria-hidden="true" />
          {t.badgeLabel}
        </span>
      </div>

      <p className="text-foreground mt-3 text-sm font-medium">
        {t.surfaceHeading}
      </p>
      <p className="text-secondary mt-1 text-xs">{t.surfaceBody}</p>

      <div className="mt-3 flex flex-col gap-2">
        <label htmlFor={inputId} className="text-secondary text-xs font-medium">
          {t.inputLabel}
        </label>
        <input
          id={inputId}
          type="text"
          readOnly
          value={t.inputValue}
          className="bg-card text-foreground min-h-9 w-full rounded-(--just-radius-md) border-(length:--just-border-width) border-(--just-part-control-border) px-2.5 font-mono text-xs"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-pressed={pressed ? 'true' : undefined}
          className={cn(
            'bg-primary-bg text-primary-fg border-primary-border neo:font-bold inline-flex min-h-9 cursor-pointer items-center justify-center rounded-(--just-radius-md) border-(length:--just-border-width) px-3.5 text-xs font-medium shadow-sm',
            pressed
              ? isNeo
                ? 'translate-1 shadow-none!'
                : 'scale-[0.97]'
              : 'just-press'
          )}
        >
          {t.primaryButton}
        </button>
        <button
          type="button"
          className="text-foreground hover:bg-hover inline-flex min-h-9 cursor-pointer items-center justify-center rounded-(--just-radius-md) border-(length:--just-border-width) border-(--just-part-control-border) bg-transparent px-3.5 text-xs font-medium"
        >
          {t.secondaryButton}
        </button>
      </div>

      <PresetDeltaList preset={preset} t={t} />
    </section>
  );
}

/** Side-by-side comparison of Default and Neobrutalism preset tokens. */
export function PresetCompare({ lang = 'en' }: PresetCompareProps) {
  const [pressed, setPressed] = useState(false);
  const toggleId = useId();
  const t = getGuidesDictionary(lang).presetCompare;

  return (
    <div
      role="region"
      aria-label={t.regionLabel}
      className="not-prose border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4"
    >
      <label
        htmlFor={toggleId}
        className="text-foreground inline-flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm font-medium"
      >
        <input
          id={toggleId}
          type="checkbox"
          checked={pressed}
          onChange={(event) => setPressed(event.currentTarget.checked)}
          className="accent-inverse size-4 cursor-pointer"
        />
        <span>{t.pressedToggle}</span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PresetPanel preset="default" pressed={pressed} t={t} />
        <PresetPanel preset="neobrutalism" pressed={pressed} t={t} />
      </div>
    </div>
  );
}
