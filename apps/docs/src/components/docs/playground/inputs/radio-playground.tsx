'use client';

// Client leaf: the playground keeps chosen radio props in state.
import { useId, useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitRadioGroup } from '@/components/runner-kit/kit-selection';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';

const SIZES = ['sm', 'md', 'lg'] as const;
type RadioSize = (typeof SIZES)[number];

interface RadioConfig {
  label: string;
  size: RadioSize;
  selected: boolean;
  disabled: boolean;
}

const INITIAL: RadioConfig = {
  label: 'Weekly',
  size: 'md',
  selected: true,
  disabled: false,
};

const RADIO_SIZES: Record<RadioSize, string> = {
  sm: '[&_label>span:first-of-type]:size-4 neo:[&_label>span:first-of-type]:size-5 [&_label>span:last-of-type]:text-xs',
  md: '',
  lg: '[&_label>span:first-of-type]:size-6 neo:[&_label>span:first-of-type]:size-7 [&_label>span:last-of-type]:text-base',
};

function radioDartCode(config: RadioConfig): string {
  const args = [
    '      value: true,',
    '      groupValue: _selected ? true : null,',
  ];
  if (config.size !== 'md') args.push(`      size: .${config.size},`);
  if (config.disabled) args.push('      isDisabled: true,');
  args.push(
    `      label: Text(${dartString(config.label)}),`,
    '      onChanged: (bool value) => setState(() => _selected = value),'
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/radio/just_radio.dart';",
    '',
    'class ExampleRadio extends StatefulWidget {',
    '  const ExampleRadio({super.key});',
    '  @override',
    '  State<ExampleRadio> createState() => _ExampleRadioState();',
    '}',
    '',
    'class _ExampleRadioState extends State<ExampleRadio> {',
    `  bool _selected = ${config.selected};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustRadio<bool>(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}

function RadioFallback({ config }: { config: RadioConfig }) {
  const groupName = useId();
  return (
    <div className="flex w-full max-w-60 items-center justify-center p-1">
      <fieldset disabled={config.disabled} className="m-0 border-0 p-0">
        <KitRadioGroup
          key={`${config.selected}-${config.disabled}-${config.label}`}
          label={config.label}
          name={groupName}
          options={[config.label]}
          defaultIndex={config.selected ? 0 : -1}
          className={cn(
            'min-h-6',
            RADIO_SIZES[config.size],
            config.disabled && 'opacity-50 [&_label]:cursor-not-allowed'
          )}
        />
      </fieldset>
    </div>
  );
}

interface RadioControlsProps {
  config: RadioConfig;
  onChange: (patch: Partial<RadioConfig>) => void;
  t: PlaygroundDictionary;
}

function RadioControls({ config, onChange, t }: RadioControlsProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.size}
          options={SIZES}
          value={config.size}
          onChange={(size) => onChange({ size })}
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
        </ControlGroup>
        <ControlGroup label={t.behavior}>
          <div className="grid grid-cols-2 gap-3">
            <BooleanField
              label={t.selected}
              checked={config.selected}
              onChange={(selected) => onChange({ selected })}
            />
            <BooleanField
              label={t.disabled}
              checked={config.disabled}
              onChange={(disabled) => onChange({ disabled })}
            />
          </div>
        </ControlGroup>
      </div>
    </>
  );
}

/** Interactive JustRadio playground with live preview and Dart output. */
export function RadioPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<RadioConfig>(INITIAL);
  const update = (patch: Partial<RadioConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="radio"
      lang={lang}
      props={{ ...config, single: true }}
      code={radioDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <RadioControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<RadioFallback config={config} />}
    />
  );
}
