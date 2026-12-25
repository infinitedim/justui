'use client';

// Client leaf: the playground keeps chosen radio group props in state.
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
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';

const DIRECTIONS = ['vertical', 'horizontal'] as const;
const VALUES = ['weekly', 'monthly'] as const;
type RadioDirection = (typeof DIRECTIONS)[number];
type RadioValue = (typeof VALUES)[number];

interface RadioGroupConfig {
  label: string;
  direction: RadioDirection;
  value: RadioValue;
  disabled: boolean;
}

const INITIAL: RadioGroupConfig = {
  label: 'Frequency',
  direction: 'vertical',
  value: 'weekly',
  disabled: false,
};

function radioGroupDartCode(config: RadioGroupConfig): string {
  const args = ['        value: _selected,'];
  if (config.direction !== 'vertical') {
    args.push(`        direction: .${config.direction},`);
  }
  if (config.disabled) args.push('        isDisabled: true,');
  args.push(
    '        onChanged: (String value) => setState(() => _selected = value),',
    '        options: const [',
    "          JustRadioOption(value: 'weekly', label: Text('Weekly')),",
    "          JustRadioOption(value: 'monthly', label: Text('Monthly')),",
    '        ],'
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/radio-group/just_radio_group.dart';",
    '',
    'class ExampleRadioGroup extends StatefulWidget {',
    '  const ExampleRadioGroup({super.key});',
    '  @override',
    '  State<ExampleRadioGroup> createState() => _ExampleRadioGroupState();',
    '}',
    '',
    'class _ExampleRadioGroupState extends State<ExampleRadioGroup> {',
    `  String _selected = ${dartString(config.value)};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return Semantics(',
    '      container: true,',
    `      label: ${dartString(config.label)},`,
    '      child: JustRadioGroup<String>(',
    ...args,
    '      ),',
    '    );',
    '  }',
    '}',
  ].join('\n');
}

function RadioGroupFallback({
  config,
  lang,
}: {
  config: RadioGroupConfig;
  lang: Locale;
}) {
  const groupName = useId();
  const kit = getKitDictionary(lang);
  return (
    <div className="flex w-full max-w-65 items-center justify-center p-1">
      <fieldset disabled={config.disabled} className="m-0 border-0 p-0">
        <KitRadioGroup
          key={`${config.value}-${config.disabled}-${lang}`}
          label={config.label}
          name={groupName}
          options={[kit.weekly, kit.monthly]}
          defaultIndex={config.value === 'weekly' ? 0 : 1}
          className={cn(
            config.direction === 'horizontal' && 'flex-row flex-wrap gap-4',
            config.disabled && 'opacity-50 [&_label]:cursor-not-allowed'
          )}
        />
      </fieldset>
    </div>
  );
}

interface RadioGroupControlsProps {
  config: RadioGroupConfig;
  onChange: (patch: Partial<RadioGroupConfig>) => void;
  t: PlaygroundDictionary;
}

function RadioGroupControls({ config, onChange, t }: RadioGroupControlsProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.direction}
          options={DIRECTIONS}
          value={config.direction}
          onChange={(direction) => onChange({ direction })}
        />
        <ChoiceField
          label={t.value}
          options={VALUES}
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
        </ControlGroup>
        <ControlGroup label={t.behavior}>
          <BooleanField
            label={t.disabled}
            checked={config.disabled}
            onChange={(disabled) => onChange({ disabled })}
          />
        </ControlGroup>
      </div>
    </>
  );
}

/** Interactive JustRadioGroup playground with live preview and Dart output. */
export function RadioGroupPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<RadioGroupConfig>(INITIAL);
  const update = (patch: Partial<RadioGroupConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="radio-group"
      lang={lang}
      props={{ ...config, single: false }}
      code={radioGroupDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <RadioGroupControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<RadioGroupFallback config={config} lang={lang} />}
    />
  );
}
