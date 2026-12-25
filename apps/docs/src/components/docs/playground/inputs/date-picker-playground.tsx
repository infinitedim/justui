'use client';

// Client leaf: date picker playground keeps config and fallback popover state.
import { useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { KitDatePicker } from '@/components/runner-kit/kit-data';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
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

const VARIANTS = ['inline', 'dropdown', 'modal', 'responsive'] as const;
const VIEWS = ['day', 'month', 'year'] as const;

type DatePickerVariant = (typeof VARIANTS)[number];
type CalendarView = (typeof VIEWS)[number];

interface DatePickerConfig {
  variant: DatePickerVariant;
  initialView: CalendarView;
  showContainer: boolean;
  label: string;
  placeholder: string;
}

const INITIAL: DatePickerConfig = {
  variant: 'inline',
  initialView: 'day',
  showContainer: true,
  label: 'Event date',
  placeholder: 'Select date',
};

function datePickerDartCode(config: DatePickerConfig): string {
  const args: string[] = [];
  if (config.variant !== 'inline') {
    args.push(`  variant: .${config.variant},`);
    if (config.variant !== 'modal') {
      args.push(`  label: ${dartString(config.label)},`);
    }
    args.push(`  placeholder: ${dartString(config.placeholder)},`);
  } else {
    args.push('  value: DateTime(2025, 10, 17),');
    if (config.initialView !== 'day') {
      args.push(`  initialView: .${config.initialView},`);
    }
    if (!config.showContainer) args.push('  showContainer: false,');
  }
  args.push('  onChanged: (DateTime date) {},');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/date-picker/just_date_picker.dart';",
    '',
    'JustDatePicker(',
    ...args,
    ')',
  ].join('\n');
}

function DatePickerFallback({
  config,
  lang,
}: {
  config: DatePickerConfig;
  lang: Locale;
}) {
  const [open, setOpen] = useState(false);
  const kit = getKitDictionary(lang);
  const picker = (
    <div
      data-view={config.initialView}
      className={cn(
        'w-fit max-w-full',
        config.showContainer &&
          'bg-ip-surface rounded-(--just-radius-lg) border-(length:--ip-line) border-(--ip-part-container-border) p-3'
      )}
    >
      <KitDatePicker month={kit.month} label={config.label || kit.daysLabel} />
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
          <Calendar size={16} aria-hidden="true" className="shrink-0" />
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

function DatePickerControls({
  config,
  onChange,
  t,
}: {
  config: DatePickerConfig;
  onChange: (patch: Partial<DatePickerConfig>) => void;
  t: PlaygroundDictionary;
}) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <SelectField
          label={t.variant}
          options={VARIANTS}
          value={config.variant}
          onChange={(variant) => onChange({ variant })}
        />
        <ChoiceField
          label={t.mode}
          options={VIEWS}
          value={config.initialView}
          onChange={(initialView) => onChange({ initialView })}
        />
      </ControlGroup>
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
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <BooleanField
          label={t.bordered}
          checked={config.showContainer}
          onChange={(showContainer) => onChange({ showContainer })}
        />
      </AdvancedControls>
    </>
  );
}

/** Interactive JustDatePicker playground with live preview and Dart output. */
export function DatePickerPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<DatePickerConfig>(INITIAL);
  const update = (patch: Partial<DatePickerConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="date-picker"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      code={datePickerDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <DatePickerControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<DatePickerFallback config={config} lang={lang} />}
    />
  );
}
