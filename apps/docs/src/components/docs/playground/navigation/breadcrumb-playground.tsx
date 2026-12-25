'use client';

// Client leaf: keeps breadcrumb playground props in local state.
import { useState } from 'react';
import { KitBreadcrumb } from '@/components/runner-kit/kit-navigation';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { Locale } from '@/lib/types';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';

const SEPARATORS = ['chevron', 'slash', 'arrow'] as const;
type BreadcrumbSeparator = (typeof SEPARATORS)[number];

interface BreadcrumbConfig {
  separator: BreadcrumbSeparator;
  count: number;
  maxVisible: number;
  current: string;
  showIcons: boolean;
}

const INITIAL: BreadcrumbConfig = {
  separator: 'chevron',
  count: 3,
  maxVisible: 5,
  current: 'button',
  showIcons: false,
};

function buildTrail(count: number): readonly string[] {
  switch (count) {
    case 2:
      return ['lib'];
    case 4:
      return ['lib', 'src', 'widgets'];
    case 5:
      return ['lib', 'src', 'components', 'widgets'];
    default:
      return ['lib', 'widgets'];
  }
}

function separatorSnippet(separator: BreadcrumbSeparator): string | null {
  if (separator === 'slash') return null;
  const icon = separator === 'arrow' ? 'arrow_forward' : 'chevron_right';
  return `  separator: const Icon(Icons.${icon}, size: 14),`;
}

function breadcrumbDartCode(config: BreadcrumbConfig): string {
  const needsIcons = config.separator !== 'slash' || config.showIcons;
  const trail = buildTrail(config.count);
  const itemLines = [
    ...trail.map((segment) => {
      const iconArg = config.showIcons
        ? ' icon: const Icon(Icons.folder_outlined, size: 16),'
        : '';
      return `    JustBreadcrumbItem(label: ${dartString(segment)},${iconArg} onTap: () {}),`;
    }),
    `    JustBreadcrumbItem(label: ${dartString(config.current)}${
      config.showIcons ? ', icon: const Icon(Icons.code, size: 16)' : ''
    }),`,
  ];
  const args: string[] = [];
  if (config.maxVisible < config.count) {
    args.push(`  maxItems: ${config.maxVisible},`);
  }
  const sepLine = separatorSnippet(config.separator);
  if (sepLine !== null) args.push(sepLine);
  args.push('  items: <JustBreadcrumbItem>[', ...itemLines, '  ],');
  const imports = ["import 'package:flutter/widgets.dart';"];
  if (needsIcons) {
    imports.push("import 'package:material_ui/material_ui.dart' show Icons;");
  }
  imports.push(
    "import 'package:your_app/widgets/breadcrumb/just_breadcrumb.dart';"
  );
  return [...imports, '', 'JustBreadcrumb(', ...args, ')'].join('\n');
}

/** Interactive JustBreadcrumb playground with separator, collapse, and label controls. */
export function BreadcrumbPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<BreadcrumbConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const trail = buildTrail(config.count);
  const collapsed = config.maxVisible < config.count;
  const fallbackTrail = collapsed ? [trail[0] ?? 'lib', '...'] : trail;
  const update = (patch: Partial<BreadcrumbConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  return (
    <PlaygroundShell
      scene="breadcrumb"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      code={breadcrumbDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <KitBreadcrumb
          label={kit.breadcrumb}
          trail={fallbackTrail}
          current={config.current}
          className="max-w-full justify-center"
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={SEPARATORS}
              value={config.separator}
              onChange={(separator) => update({ separator })}
            />
            <BooleanField
              label={t.icon}
              checked={config.showIcons}
              onChange={(showIcons) => update({ showIcons })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <TextField
              label={t.label}
              value={config.current}
              hint={t.textHint}
              onChange={(current) => update({ current })}
            />
            <NumberField
              label={t.count}
              min={2}
              max={5}
              step={1}
              value={config.count}
              onChange={(count) => update({ count })}
            />
            <NumberField
              label={t.maxVisible}
              min={2}
              max={5}
              step={1}
              value={config.maxVisible}
              onChange={(maxVisible) => update({ maxVisible })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
