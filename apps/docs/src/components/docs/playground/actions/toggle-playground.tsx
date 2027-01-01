'use client';

// Client leaf: the playground keeps chosen toggle props in state.
import { useState } from 'react';
import { KitToggle } from '@/components/runner-kit/kit-selection';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';

const SIZES = ['sm', 'md', 'lg'] as const;
type ToggleSize = (typeof SIZES)[number];

interface ToggleConfig {
  selected: boolean;
  size: ToggleSize;
  enabled: boolean;
  label: string;
}

const INITIAL: ToggleConfig = {
  selected: true,
  size: 'md',
  enabled: true,
  label: 'Bold',
};

const TOGGLE_SIZES: Record<ToggleSize, string> = {
  sm: 'h-8 w-auto px-3',
  md: 'h-10 w-auto px-4',
  lg: 'h-12 w-auto px-5',
};

function toggleDartCode(config: ToggleConfig): string {
  const args = [`    selected: ${config.selected},`];
  if (config.size !== 'md') args.push(`    size: .${config.size},`);
  if (!config.enabled) args.push('    enabled: false,');
  args.push(
    '    onPressed: () {},',
    `    child: const Icon(Icons.format_bold, size: 16, semanticLabel: ${dartString(config.label)}),`
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:material_ui/material_ui.dart' show Icons;",
    "import 'package:your_app/widgets/toggle/just_toggle.dart';",
    '',
    'Widget buildToggle() {',
    '  return JustToggle(',
    ...args,
    '  );',
    '}',
  ].join('\n');
}

function ToggleFallback({ config }: { config: ToggleConfig }) {
  return (
    <div className="flex w-full max-w-full items-center justify-center p-1">
      <fieldset disabled={!config.enabled} className="m-0 border-0 p-0">
        <KitToggle
          key={`${config.selected}-${config.enabled}`}
          label={config.label}
          defaultPressed={config.selected}
          className={cn(
            TOGGLE_SIZES[config.size],
            !config.enabled &&
              'bg-ip-sunken text-ip-text-disabled border-ip-border-subtle cursor-not-allowed shadow-none'
          )}
        />
      </fieldset>
    </div>
  );
}

interface ToggleControlsProps {
  config: ToggleConfig;
  onChange: (patch: Partial<ToggleConfig>) => void;
  t: PlaygroundDictionary;
}

function ToggleControls({ config, onChange, t }: ToggleControlsProps) {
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
              checked={!config.enabled}
              onChange={(disabled) => onChange({ enabled: !disabled })}
            />
          </div>
        </ControlGroup>
      </div>
    </>
  );
}

/** Interactive JustToggle playground with live preview and Dart output. */
export function TogglePlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<ToggleConfig>(INITIAL);
  const update = (patch: Partial<ToggleConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="toggle"
      lang={lang}
      props={{ ...config }}
      code={toggleDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      controls={
        <ToggleControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<ToggleFallback config={config} />}
    />
  );
}
