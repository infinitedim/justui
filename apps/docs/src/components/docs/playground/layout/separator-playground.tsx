'use client';

// Client leaf: manages playground configuration state for JustSeparator.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  SeparatorFallback,
  type SeparatorConfig,
  type SeparatorDirection,
} from './separator-fallback';

const DIRECTIONS: readonly SeparatorDirection[] = ['vertical', 'horizontal'];

const INITIAL: SeparatorConfig = {
  direction: 'vertical',
  thickness: 1,
  showLabel: false,
  label: 'OR',
};

function separatorDartCode(config: SeparatorConfig): string {
  const args: string[] = [];
  if (config.direction === 'vertical') {
    args.push('  direction: .vertical,');
    args.push(`  height: ${config.showLabel ? 96 : 20},`);
  } else {
    args.push('  width: 240,');
  }
  if (config.thickness !== 1) args.push(`  thickness: ${config.thickness},`);
  if (config.showLabel) args.push(`  label: ${dartString(config.label)},`);
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/separator/just_separator.dart';",
    '',
    'Widget buildSeparator() {',
    '  return JustSeparator(',
    ...args,
    '  );',
    '}',
  ].join('\n');
}

export function SeparatorPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SeparatorConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const tabs = getKitDictionary(lang).tabs;
  const startLabel = tabs[0] ?? '';
  const endLabel = tabs[1] ?? '';
  const update = (patch: Partial<SeparatorConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="separator"
      lang={lang}
      props={{
        direction: config.direction,
        thickness: config.thickness,
        showLabel: config.showLabel,
        label: config.label,
      }}
      code={separatorDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <SeparatorFallback
          config={config}
          startLabel={startLabel}
          endLabel={endLabel}
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.direction}
              options={DIRECTIONS}
              value={config.direction}
              onChange={(direction) => update({ direction })}
            />
            <NumberField
              label={t.thickness}
              value={config.thickness}
              min={1}
              max={4}
              step={0.5}
              suffix="px"
              onChange={(thickness) => update({ thickness })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <BooleanField
              label={t.showLabel}
              checked={config.showLabel}
              onChange={(showLabel) => update({ showLabel })}
            />
            {config.showLabel ? (
              <TextField
                label={t.label}
                value={config.label}
                hint={t.textHint}
                onChange={(label) => update({ label })}
              />
            ) : null}
          </ControlGroup>
        </>
      }
    />
  );
}
