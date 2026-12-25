'use client';

// Client leaf: slider playground tracks value, mode, size, and tooltip props.
import { useState } from 'react';
import { KitSlider } from '@/components/runner-kit/kit-range';
import { cn } from '@/lib/helpers/cn';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import {
  INITIAL_SLIDER_CONFIG,
  SLIDER_MODES,
  SLIDER_SIZES,
  sliderDartCode,
  snapSliderValue,
  type SliderConfig,
} from './slider-playground-helpers';

function SliderFallback({
  config,
  onValueChange,
}: {
  config: SliderConfig;
  onValueChange: (value: number) => void;
}) {
  const rangeStart = Math.min(20, config.value);
  return (
    <div className="flex w-full max-w-55 flex-col items-center gap-2 p-1">
      <fieldset
        disabled={config.disabled}
        className={cn(
          'm-0 w-full border-0 p-0',
          config.disabled && 'cursor-not-allowed opacity-60'
        )}
      >
        <KitSlider
          label={config.label}
          value={config.value}
          onValueChange={(next) =>
            onValueChange(snapSliderValue(next, config.divisions))
          }
          className="max-w-55"
        />
      </fieldset>
      {config.mode === 'range' || config.showTooltip ? (
        <p className="text-ip-text-secondary flex w-full justify-between text-xs tabular-nums">
          <span>
            {config.mode === 'range'
              ? `${Math.round(rangeStart)}% - ${Math.round(config.value)}%`
              : `${Math.round(config.value)}%`}
          </span>
          {config.divisions > 0 ? <span>{config.divisions}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

function SliderControls({
  config,
  onChange,
  t,
}: {
  config: SliderConfig;
  onChange: (patch: Partial<SliderConfig>) => void;
  t: PlaygroundDictionary;
}) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.mode}
          options={SLIDER_MODES}
          value={config.mode}
          onChange={(mode) => onChange({ mode })}
        />
        <ChoiceField
          label={t.size}
          options={SLIDER_SIZES}
          value={config.size}
          onChange={(size) => onChange({ size })}
        />
      </ControlGroup>
      <ControlGroup label={t.content}>
        <TextField
          label={t.label}
          value={config.label}
          hint={t.textHint}
          onChange={(label) => onChange({ label })}
        />
        <NumberField
          label={t.value}
          value={config.value}
          min={0}
          max={100}
          step={1}
          suffix="%"
          onChange={(value) => onChange({ value })}
        />
      </ControlGroup>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <NumberField
          label={t.count}
          value={config.divisions}
          min={0}
          max={10}
          step={1}
          onChange={(divisions) => onChange({ divisions })}
        />
        <div className="grid grid-cols-2 gap-3">
          <BooleanField
            label={t.tooltip}
            checked={config.showTooltip}
            onChange={(showTooltip) => onChange({ showTooltip })}
          />
          <BooleanField
            label={t.disabled}
            checked={config.disabled}
            onChange={(disabled) => onChange({ disabled })}
          />
        </div>
      </AdvancedControls>
    </>
  );
}

/** Interactive JustSlider playground supporting single and range modes. */
export function SliderPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SliderConfig>(INITIAL_SLIDER_CONFIG);
  const update = (patch: Partial<SliderConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="slider"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      code={sliderDartCode(config)}
      onReset={() => setConfig(INITIAL_SLIDER_CONFIG)}
      controls={
        <SliderControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={
        <SliderFallback
          config={config}
          onValueChange={(value) => update({ value })}
        />
      }
    />
  );
}
