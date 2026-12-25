'use client';

// Client leaf: the playground keeps chosen checkbox props and DOM indeterminate state.
import { useEffect, useRef, useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitCheckbox } from '@/components/runner-kit/kit-selection';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';

const SIZES = ['sm', 'md', 'lg'] as const;
type CheckboxSize = (typeof SIZES)[number];

interface CheckboxConfig {
  label: string;
  size: CheckboxSize;
  checked: boolean;
  indeterminate: boolean;
  disabled: boolean;
}

const INITIAL: CheckboxConfig = {
  label: 'Remember this device',
  size: 'md',
  checked: true,
  indeterminate: false,
  disabled: false,
};

const CHECKBOX_SIZES: Record<CheckboxSize, string> = {
  sm: '[&>span:first-of-type]:size-4 neo:[&>span:first-of-type]:size-5 [&>span:last-of-type]:text-xs',
  md: '',
  lg: '[&>span:first-of-type]:size-6 neo:[&>span:first-of-type]:size-7 [&>span:last-of-type]:text-base',
};

const INDETERMINATE_STYLES =
  '[&_input:indeterminate+span]:relative [&_input:indeterminate+span]:border-ip-inverse [&_input:indeterminate+span]:bg-ip-inverse [&_input:indeterminate+span>svg]:invisible [&_input:indeterminate+span]:after:absolute [&_input:indeterminate+span]:after:h-0.5 [&_input:indeterminate+span]:after:w-2.5 [&_input:indeterminate+span]:after:rounded-full [&_input:indeterminate+span]:after:bg-ip-on-inverse [&_input:indeterminate+span]:after:content-[""]';

function checkboxDartCode(config: CheckboxConfig): string {
  const initialValue = config.indeterminate ? 'null' : `${config.checked}`;
  const args = ['      value: _value,'];
  if (config.size !== 'md') args.push(`      size: .${config.size},`);
  if (config.disabled) args.push('      isDisabled: true,');
  args.push(
    `      label: Text(${dartString(config.label)}),`,
    '      onChanged: (bool? value) => setState(() => _value = value),'
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/checkbox/just_checkbox.dart';",
    '',
    'class ExampleCheckbox extends StatefulWidget {',
    '  const ExampleCheckbox({super.key});',
    '  @override',
    '  State<ExampleCheckbox> createState() => _ExampleCheckboxState();',
    '}',
    '',
    'class _ExampleCheckboxState extends State<ExampleCheckbox> {',
    `  bool? _value = ${initialValue};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustCheckbox(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}

function CheckboxFallback({ config }: { config: CheckboxConfig }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [checked, setChecked] = useState(
    config.indeterminate ? false : config.checked
  );
  const [mixed, setMixed] = useState(config.indeterminate);

  useEffect(() => {
    const input = wrapperRef.current?.querySelector('input[type="checkbox"]');
    if (input instanceof HTMLInputElement) {
      input.indeterminate = mixed;
    }
  }, [mixed, checked]);

  return (
    <div
      ref={wrapperRef}
      className="flex w-full max-w-60 items-center justify-center p-1"
    >
      <fieldset disabled={config.disabled} className="m-0 border-0 p-0">
        <KitCheckbox
          label={config.label}
          checked={mixed ? false : checked}
          onCheckedChange={(next) => {
            if (mixed) {
              setMixed(false);
              setChecked(true);
              return;
            }
            setChecked(next);
          }}
          className={cn(
            'min-h-6',
            CHECKBOX_SIZES[config.size],
            INDETERMINATE_STYLES,
            config.disabled && 'cursor-not-allowed opacity-50'
          )}
        />
      </fieldset>
    </div>
  );
}

interface CheckboxControlsProps {
  config: CheckboxConfig;
  onChange: (patch: Partial<CheckboxConfig>) => void;
  t: PlaygroundDictionary;
}

function CheckboxControls({ config, onChange, t }: CheckboxControlsProps) {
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
          <BooleanField
            label={t.checked}
            checked={config.checked && !config.indeterminate}
            onChange={(checked) => onChange({ checked, indeterminate: false })}
          />
          <BooleanField
            label={t.indeterminate}
            checked={config.indeterminate}
            onChange={(indeterminate) => onChange({ indeterminate })}
          />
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

/** Interactive JustCheckbox playground with live preview and Dart output. */
export function CheckboxPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<CheckboxConfig>(INITIAL);
  const update = (patch: Partial<CheckboxConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="checkbox"
      lang={lang}
      props={{ ...config }}
      code={checkboxDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <CheckboxControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={
        <CheckboxFallback
          key={`${config.checked}-${config.indeterminate}-${config.disabled}`}
          config={config}
        />
      }
    />
  );
}
