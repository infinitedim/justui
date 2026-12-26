'use client';

// Client leaf: manages playground configuration state for JustProgress.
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
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  ProgressFallback,
  type ProgressConfig,
  type ProgressSize,
  type ProgressVariant,
} from './progress-fallback';

const VARIANTS: readonly ProgressVariant[] = ['linear', 'circular'];
const SIZES: readonly ProgressSize[] = ['sm', 'md', 'lg'];

const INITIAL: ProgressConfig = {
  variant: 'linear',
  size: 'md',
  value: 65,
  indeterminate: false,
  showLabel: true,
  label: 'Uploading',
};

function progressDartCode(config: ProgressConfig): string {
  const ctor =
    config.variant === 'circular' ? 'JustProgress.circular' : 'JustProgress';
  const args: string[] = [];
  if (!config.indeterminate) {
    const fraction = Number((config.value / 100).toFixed(2));
    args.push(`    value: ${fraction},`);
  }
  if (config.size !== 'md') args.push(`    size: .${config.size},`);
  if (config.showLabel && config.variant === 'circular') {
    args.push('    showLabel: true,');
  }
  const widget =
    args.length === 0 ? `${ctor}()` : `${ctor}(\n${args.join('\n')}\n  )`;
  const body = config.showLabel
    ? [
        '  return const Column(',
        '    mainAxisSize: .min,',
        '    children: <Widget>[',
        `      Text(${dartString(config.label)}),`,
        '      SizedBox(height: 8),',
        `      ${widget.replace(/\n/g, '\n      ')},`,
        '    ],',
        '  );',
      ].join('\n')
    : `  return const ${widget};`;
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/progress/just_progress.dart';",
    '',
    'Widget buildProgress() {',
    body,
    '}',
  ].join('\n');
}

export function ProgressPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<ProgressConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const update = (patch: Partial<ProgressConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="progress"
      lang={lang}
      props={{ ...config }}
      code={progressDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      preview={<ProgressFallback config={config} />}
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={VARIANTS}
              value={config.variant}
              onChange={(variant) => update({ variant })}
            />
            <ChoiceField
              label={t.size}
              options={SIZES}
              value={config.size}
              onChange={(size) => update({ size })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <NumberField
              label={t.value}
              value={config.value}
              min={0}
              max={100}
              step={1}
              suffix="%"
              onChange={(value) => update({ value })}
            />
            <TextField
              label={t.label}
              value={config.label}
              hint={t.textHint}
              onChange={(label) => update({ label })}
            />
            <div className="grid grid-cols-2 gap-3">
              <BooleanField
                label={t.loading}
                checked={config.indeterminate}
                onChange={(indeterminate) => update({ indeterminate })}
              />
              <BooleanField
                label={t.showLabels}
                checked={config.showLabel}
                onChange={(showLabel) => update({ showLabel })}
              />
            </div>
          </ControlGroup>
        </>
      }
    />
  );
}
