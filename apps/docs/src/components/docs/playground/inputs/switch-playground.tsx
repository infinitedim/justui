'use client';

// Client leaf: the playground keeps chosen switch props in state.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitSwitch } from '@/components/runner-kit/kit-selection';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';

const SIZES = ['sm', 'md', 'lg'] as const;
type SwitchSize = (typeof SIZES)[number];

interface SwitchConfig {
  label: string;
  size: SwitchSize;
  checked: boolean;
  disabled: boolean;
}

const INITIAL: SwitchConfig = {
  label: 'Wi-Fi',
  size: 'md',
  checked: true,
  disabled: false,
};

const SWITCH_SIZES: Record<SwitchSize, string> = {
  sm: 'origin-center scale-90',
  md: '',
  lg: 'origin-center scale-110',
};

function switchDartCode(config: SwitchConfig): string {
  const args = ['      value: _value,'];
  if (config.size !== 'md') args.push(`      size: .${config.size},`);
  if (config.disabled) args.push('      isDisabled: true,');
  args.push(
    `      label: Text(${dartString(config.label)}),`,
    '      onChanged: (bool value) => setState(() => _value = value),'
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/switch/just_switch.dart';",
    '',
    'class ExampleSwitch extends StatefulWidget {',
    '  const ExampleSwitch({super.key});',
    '  @override',
    '  State<ExampleSwitch> createState() => _ExampleSwitchState();',
    '}',
    '',
    'class _ExampleSwitchState extends State<ExampleSwitch> {',
    `  bool _value = ${config.checked};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustSwitch(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}

function SwitchFallback({ config }: { config: SwitchConfig }) {
  return (
    <div className="flex w-full max-w-60 items-center justify-center p-1">
      <fieldset disabled={config.disabled} className="m-0 border-0 p-0">
        <KitSwitch
          key={`${config.checked}-${config.disabled}`}
          label={config.label}
          defaultChecked={config.checked}
          className={cn(
            'min-h-6',
            SWITCH_SIZES[config.size],
            config.disabled && 'cursor-not-allowed opacity-50'
          )}
        />
      </fieldset>
    </div>
  );
}

interface SwitchControlsProps {
  config: SwitchConfig;
  onChange: (patch: Partial<SwitchConfig>) => void;
  t: PlaygroundDictionary;
}

function SwitchControls({ config, onChange, t }: SwitchControlsProps) {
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
              label={t.checked}
              checked={config.checked}
              onChange={(checked) => onChange({ checked })}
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

/** Interactive JustSwitch playground with live preview and Dart output. */
export function SwitchPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SwitchConfig>(INITIAL);
  const update = (patch: Partial<SwitchConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="switch"
      lang={lang}
      props={{ ...config }}
      code={switchDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <SwitchControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<SwitchFallback config={config} />}
    />
  );
}
