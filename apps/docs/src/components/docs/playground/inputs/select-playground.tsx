'use client';

// Client leaf: the playground keeps chosen select props and initial value synced.
import { useEffect, useRef, useState } from 'react';
import { StatusMessage } from '@/components/atoms/status-message';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitSelect } from '@/components/runner-kit/kit-fields';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  INITIAL_SELECT_CONFIG,
  SELECT_SIZE_CLASSES,
  SELECT_SIZES,
  SELECT_VALUES,
  selectDartCode,
  type SelectConfig,
} from './select-playground-helpers';

function SelectFallback({
  config,
  lang,
}: {
  config: SelectConfig;
  lang: Locale;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const kit = getKitDictionary(lang);
  const options =
    config.value === 'none'
      ? Array.from(new Set([config.placeholder, kit.weekly, kit.monthly]))
      : [kit.weekly, kit.monthly];
  const selectedLabel =
    config.value === 'none'
      ? config.placeholder
      : config.value === 'weekly'
        ? kit.weekly
        : kit.monthly;

  useEffect(() => {
    const select = wrapperRef.current?.querySelector('select');
    if (select instanceof HTMLSelectElement) {
      select.value = selectedLabel;
    }
  }, [selectedLabel, options.length]);

  return (
    <div ref={wrapperRef} className="flex w-full max-w-55 flex-col gap-1.5 p-1">
      <fieldset disabled={config.disabled} className="m-0 border-0 p-0">
        <KitSelect
          label={config.label}
          options={options}
          className={cn(
            SELECT_SIZE_CLASSES[config.size],
            config.error &&
              '[&_select]:border-ip-error [&_select]:border-(length:--ip-error-width)',
            config.disabled &&
              '[&_select]:bg-ip-sunken opacity-50 [&_select]:cursor-not-allowed [&_select]:shadow-none'
          )}
        />
      </fieldset>
      {config.error ? (
        <StatusMessage tone="error">
          {playgroundTranslations[lang].selectFrequencyError}
        </StatusMessage>
      ) : null}
    </div>
  );
}

interface SelectControlsProps {
  config: SelectConfig;
  onChange: (patch: Partial<SelectConfig>) => void;
  t: PlaygroundDictionary;
}

function SelectControls({ config, onChange, t }: SelectControlsProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.size}
          options={SELECT_SIZES}
          value={config.size}
          onChange={(size) => onChange({ size })}
        />
        <ChoiceField
          label={t.value}
          options={SELECT_VALUES}
          value={config.value}
          onChange={(value) => onChange({ value })}
        />
      </ControlGroup>
      <div className="min-w-0 space-y-4">
        <ControlGroup label={t.content}>
          <TextField
            label={t.label}
            value={config.label}
            hint={t.textHint}
            onChange={(label) => onChange({ label })}
          />
          <TextField
            label={t.placeholder}
            value={config.placeholder}
            hint={t.textHint}
            onChange={(placeholder) => onChange({ placeholder })}
          />
        </ControlGroup>
      </div>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <div className="grid gap-3 @xl:grid-cols-3">
          <BooleanField
            label={t.searchable}
            checked={config.searchable}
            onChange={(searchable) => onChange({ searchable })}
          />
          <BooleanField
            label={t.disabled}
            checked={config.disabled}
            onChange={(disabled) => onChange({ disabled })}
          />
          <BooleanField
            label={t.error}
            checked={config.error}
            onChange={(error) => onChange({ error })}
          />
        </div>
      </AdvancedControls>
    </>
  );
}

/** Interactive JustSelect playground with live preview and Dart output. */
export function SelectPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SelectConfig>(INITIAL_SELECT_CONFIG);
  const update = (patch: Partial<SelectConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="select"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      code={selectDartCode(config)}
      onReset={() => setConfig(INITIAL_SELECT_CONFIG)}
      controls={
        <SelectControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<SelectFallback config={config} lang={lang} />}
    />
  );
}
