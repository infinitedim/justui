'use client';

// Client leaf: date range playground keeps preset, span, and weekday settings.
import { useState } from 'react';
import { KitDateRangePicker } from '@/components/runner-kit/kit-data';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';

const FIRST_DAYS = ['sun', 'mon'] as const;
type FirstDayOption = (typeof FIRST_DAYS)[number];

interface DateRangePickerConfig {
  showPresets: boolean;
  rangeDays: number;
  firstDay: FirstDayOption;
}

const INITIAL: DateRangePickerConfig = {
  showPresets: false,
  rangeDays: 3,
  firstDay: 'sun',
};

function firstDayNumber(firstDay: FirstDayOption): number {
  return firstDay === 'mon' ? 1 : 7;
}

function dateRangePickerDartCode(config: DateRangePickerConfig): string {
  const endDay = 16 + config.rangeDays - 1;
  const args = [
    '  value: JustDateTimeRange(',
    '    start: DateTime(2025, 10, 16),',
    `    end: DateTime(2025, 10, ${endDay}),`,
    '  ),',
    '  onChanged: (JustDateTimeRange range) {},',
  ];
  if (config.showPresets) {
    args.push('  presets: JustDateRangePicker.defaultPresets(),');
  }
  if (config.firstDay === 'mon') {
    args.push('  firstDayOfWeek: 1,');
  }
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/date-range-picker/just_date_range_picker.dart';",
    '',
    'JustDateRangePicker(',
    ...args,
    ')',
  ].join('\n');
}

function DateRangePickerFallback({
  config,
  lang,
}: {
  config: DateRangePickerConfig;
  lang: Locale;
}) {
  const kit = getKitDictionary(lang);
  const startDayLabel = kit.weekdays[config.firstDay === 'mon' ? 0 : 6];
  const endDay = 16 + config.rangeDays - 1;
  return (
    <div className="flex w-full flex-col items-center gap-2 p-1">
      {config.showPresets ? (
        <div className="bg-ip-surface flex flex-wrap justify-center gap-1.5 rounded-(--just-radius-md) border-(length:--ip-line) border-(--ip-part-container-border) p-1.5">
          <span className="text-ip-text-primary rounded-(--just-radius-sm) px-2 py-0.5 text-xs font-medium">
            {kit.weekly}
          </span>
          <span className="text-ip-text-primary rounded-(--just-radius-sm) px-2 py-0.5 text-xs font-medium">
            {kit.monthly}
          </span>
        </div>
      ) : null}
      <div className="bg-ip-surface w-fit max-w-full rounded-(--just-radius-lg) border-(length:--ip-line) border-(--ip-part-container-border) p-3">
        <KitDateRangePicker month={kit.month} label={kit.daysLabel} />
        <p className="text-ip-text-secondary mt-2 flex justify-between gap-2 text-xs tabular-nums">
          <span>
            {kit.month} 16 - {endDay}
          </span>
          <span>{startDayLabel}</span>
        </p>
      </div>
    </div>
  );
}

function DateRangePickerControls({
  config,
  onChange,
  t,
}: {
  config: DateRangePickerConfig;
  onChange: (patch: Partial<DateRangePickerConfig>) => void;
  t: PlaygroundDictionary;
}) {
  return (
    <>
      <ControlGroup label={t.behavior}>
        <BooleanField
          label={t.showPresets}
          checked={config.showPresets}
          onChange={(showPresets) => onChange({ showPresets })}
        />
      </ControlGroup>
      <ControlGroup label={t.content}>
        <NumberField
          label={t.count}
          value={config.rangeDays}
          min={2}
          max={7}
          step={1}
          onChange={(rangeDays) => onChange({ rangeDays })}
        />
      </ControlGroup>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <ChoiceField
          label={t.firstDay}
          options={FIRST_DAYS}
          value={config.firstDay}
          onChange={(firstDay) => onChange({ firstDay })}
        />
      </AdvancedControls>
    </>
  );
}

/** Interactive JustDateRangePicker playground with presets, span, and week start. */
export function DateRangePickerPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<DateRangePickerConfig>(INITIAL);
  const update = (patch: Partial<DateRangePickerConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="date-range-picker"
      lang={lang}
      layout="interaction"
      props={{
        showPresets: config.showPresets,
        rangeDays: config.rangeDays,
        firstDayOfWeek: firstDayNumber(config.firstDay),
      }}
      code={dateRangePickerDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <DateRangePickerControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<DateRangePickerFallback config={config} lang={lang} />}
    />
  );
}
