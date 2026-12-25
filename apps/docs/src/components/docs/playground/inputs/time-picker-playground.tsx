'use client';

// Client leaf: time picker playground keeps mode, variant, and format props.
import { useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import { KitTimePicker } from '@/components/runner-kit/kit-data';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  SelectField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import {
  INITIAL_TIME_PICKER_CONFIG,
  TIME_FORMATS,
  TIME_PICKER_MODES,
  TIME_PICKER_VARIANTS,
  timePickerDartCode,
  type TimePickerConfig,
} from './time-picker-playground-helpers';

function TimePickerFallback({
  config,
  lang,
}: {
  config: TimePickerConfig;
  lang: Locale;
}) {
  const [open, setOpen] = useState(false);
  const kit = getKitDictionary(lang);
  const picker = (
    <div
      data-mode={config.mode}
      className={cn(
        'flex w-fit max-w-full items-center gap-2',
        config.showContainer &&
          'bg-ip-surface rounded-(--just-radius-lg) border-(length:--ip-line) border-(--ip-part-container-border) p-4'
      )}
    >
      <KitTimePicker hours="09" minutes="41" />
      {config.timeFormat === 'twelveHour' ? (
        <span className="bg-ip-inverse text-ip-on-inverse rounded-(--just-radius-sm) px-2 py-1 text-xs font-semibold">
          {kit.amLabel}
        </span>
      ) : null}
    </div>
  );
  if (config.variant === 'inline') {
    return <div className="flex w-full justify-center p-1">{picker}</div>;
  }
  return (
    <div className="flex w-full flex-col items-center gap-2 p-1">
      <div className="flex flex-col items-start gap-1">
        {config.variant !== 'modal' ? (
          <span className="text-ip-text-primary text-xs font-semibold">
            {config.label}
          </span>
        ) : null}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="bg-ip-surface text-ip-text-tertiary hover:bg-ip-hover flex min-h-11 items-center gap-2 rounded-(--just-radius-md) border-(length:--ip-line) border-(--ip-part-control-border) px-3 text-sm"
        >
          <Clock size={16} aria-hidden="true" className="shrink-0" />
          <span>{config.placeholder}</span>
          {config.variant !== 'modal' ? (
            <ChevronDown size={16} aria-hidden="true" className="shrink-0" />
          ) : null}
        </button>
      </div>
      {open ? picker : null}
    </div>
  );
}

function TimePickerControls({
  config,
  onChange,
  t,
}: {
  config: TimePickerConfig;
  onChange: (patch: Partial<TimePickerConfig>) => void;
  t: PlaygroundDictionary;
}) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <SelectField
          label={t.variant}
          options={TIME_PICKER_VARIANTS}
          value={config.variant}
          onChange={(variant) => onChange({ variant })}
        />
        <ChoiceField
          label={t.mode}
          options={TIME_PICKER_MODES}
          value={config.mode}
          onChange={(mode) => onChange({ mode })}
        />
      </ControlGroup>
      <ControlGroup label={t.content}>
        <ChoiceField
          label={t.value}
          options={TIME_FORMATS}
          value={config.timeFormat}
          onChange={(timeFormat) => onChange({ timeFormat })}
          renderOption={(option) => (option === 'twelveHour' ? '12h' : '24h')}
        />
        <TextField
          label={t.label}
          value={config.label}
          hint={t.textHint}
          onChange={(label) => onChange({ label })}
        />
      </ControlGroup>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <TextField
          label={t.placeholder}
          value={config.placeholder}
          hint={t.textHint}
          onChange={(placeholder) => onChange({ placeholder })}
        />
        <div className="grid grid-cols-2 gap-3">
          <BooleanField
            label={t.showLabels}
            checked={config.allowModeSwitch}
            onChange={(allowModeSwitch) => onChange({ allowModeSwitch })}
          />
          <BooleanField
            label={t.bordered}
            checked={config.showContainer}
            onChange={(showContainer) => onChange({ showContainer })}
          />
        </div>
      </AdvancedControls>
    </>
  );
}

/** Interactive JustTimePicker playground with mode, variant, and format props. */
export function TimePickerPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<TimePickerConfig>(
    INITIAL_TIME_PICKER_CONFIG
  );
  const update = (patch: Partial<TimePickerConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="time-picker"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      code={timePickerDartCode(config)}
      onReset={() => setConfig(INITIAL_TIME_PICKER_CONFIG)}
      controls={
        <TimePickerControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<TimePickerFallback config={config} lang={lang} />}
    />
  );
}
