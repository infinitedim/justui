'use client';

// Client leaf: tracks badge configuration for the live preview and Dart output.
import { useState } from 'react';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  BADGE_SIZES,
  BADGE_VARIANTS,
  BadgeFallback,
  type BadgeConfig,
} from './badge-fallback';

const INITIAL: BadgeConfig = {
  label: 'Draft',
  variant: 'outline',
  size: 'md',
  icon: false,
  dismissible: false,
  animated: false,
};

function badgeDartCode(config: BadgeConfig): string {
  const isDot = config.variant === 'dot';
  const lines = ['JustBadge('];
  if (!isDot) lines.push(`  label: ${dartString(config.label)},`);
  if (config.variant !== 'solid') lines.push(`  variant: .${config.variant},`);
  if (config.size !== 'md') lines.push(`  size: .${config.size},`);
  if (!isDot && config.icon)
    lines.push('  leading: const Icon(Icons.label_outline),');
  if (!isDot && config.dismissible) lines.push('  onDismiss: () {},');
  if (isDot && config.animated) lines.push('  pulse: true,');
  lines.push(')');
  const imports = ["import 'package:flutter/widgets.dart';"];
  if (!isDot && config.icon)
    imports.push("import 'package:material_ui/material_ui.dart' show Icons;");
  imports.push("import 'package:your_app/widgets/badge/just_badge.dart';");
  return [...imports, '', ...lines].join('\n');
}

export function BadgePlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<BadgeConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const update = (patch: Partial<BadgeConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  return (
    <PlaygroundShell
      scene="badge"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={badgeDartCode(config)}
      preview={
        <BadgeFallback
          key={`${config.variant}-${config.dismissible}`}
          config={config}
          dismissLabel={t.dismissible}
          resetLabel={t.reset}
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={BADGE_VARIANTS}
              value={config.variant}
              onChange={(variant) => update({ variant })}
            />
            <ChoiceField
              label={t.size}
              options={BADGE_SIZES}
              value={config.size}
              onChange={(size) => update({ size })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <TextField
              label={t.label}
              value={config.label}
              hint={t.textHint}
              onChange={(label) => update({ label })}
            />
          </ControlGroup>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <div className="grid gap-3 @xl:grid-cols-3">
              <BooleanField
                label={t.icon}
                checked={config.icon}
                onChange={(icon) => update({ icon })}
              />
              <BooleanField
                label={t.dismissible}
                checked={config.dismissible}
                onChange={(dismissible) => update({ dismissible })}
              />
              <BooleanField
                label={t.animated}
                checked={config.animated}
                onChange={(animated) => update({ animated })}
              />
            </div>
          </AdvancedControls>
        </>
      }
    />
  );
}
