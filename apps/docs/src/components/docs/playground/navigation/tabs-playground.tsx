'use client';

// Client leaf: keeps tabs playground props in local state.
import { useState } from 'react';
import { KitTabs } from '@/components/runner-kit/kit-navigation';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { Locale } from '@/lib/types';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';

const VARIANTS = ['line', 'enclosed', 'pill', 'vertical'] as const;
type TabsVariant = (typeof VARIANTS)[number];

interface TabsConfig {
  variant: TabsVariant;
  showContent: boolean;
  showIcons: boolean;
  disableLast: boolean;
  initialIndex: number;
}

const INITIAL: TabsConfig = {
  variant: 'line',
  showContent: false,
  showIcons: false,
  disableLast: false,
  initialIndex: 0,
};

function tabsDartCode(config: TabsConfig, lang: Locale): string {
  const kit = getKitDictionary(lang);
  const icons = ['person_outline', 'receipt_long_outlined', 'group_outlined'];
  const tabs = kit.tabs.map((label, index) => {
    const lines = [
      '    JustTab(',
      `      label: ${dartString(label)},`,
      `      content: Text(${dartString(label)}),`,
    ];
    if (config.showIcons) {
      lines.push(
        `      icon: const Icon(Icons.${icons[index] ?? 'circle_outlined'}, size: 18),`
      );
    }
    if (config.disableLast && index === kit.tabs.length - 1) {
      lines.push('      enabled: false,');
    }
    lines.push('    ),');
    return lines.join('\n');
  });
  const args: string[] = [];
  if (config.variant !== 'line') {
    args.push(`  variant: .${config.variant},`);
  }
  if (config.initialIndex > 0) {
    args.push(`  initialIndex: ${config.initialIndex},`);
  }
  if (!config.showContent) {
    args.push('  showContent: false,');
  }
  args.push('  tabs: <JustTab>[', ...tabs, '  ],');
  const imports = ["import 'package:flutter/widgets.dart';"];
  if (config.showIcons) {
    imports.push("import 'package:material_ui/material_ui.dart' show Icons;");
  }
  imports.push("import 'package:your_app/widgets/tabs/just_tabs.dart';");
  return [...imports, '', 'JustTabs(', ...args, ')'].join('\n');
}

interface TabsControlsProps {
  config: TabsConfig;
  dictionary: (typeof playgroundTranslations)[Locale];
  onUpdate: (patch: Partial<TabsConfig>) => void;
}

function TabsControls({ config, dictionary: t, onUpdate }: TabsControlsProps) {
  const maxIndex = config.disableLast ? 1 : 2;
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.variant}
          options={VARIANTS}
          value={config.variant}
          onChange={(variant) => onUpdate({ variant })}
        />
        <BooleanField
          label={t.showContent}
          checked={config.showContent}
          onChange={(showContent) => onUpdate({ showContent })}
        />
      </ControlGroup>
      <ControlGroup label={t.behavior}>
        <BooleanField
          label={t.icon}
          checked={config.showIcons}
          onChange={(showIcons) => onUpdate({ showIcons })}
        />
        <BooleanField
          label={t.disabled}
          checked={config.disableLast}
          onChange={(disableLast) => onUpdate({ disableLast })}
        />
      </ControlGroup>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <NumberField
          label={t.selected}
          min={0}
          max={maxIndex}
          step={1}
          value={config.initialIndex}
          onChange={(initialIndex) => onUpdate({ initialIndex })}
        />
      </AdvancedControls>
    </>
  );
}

/** Interactive JustTabs playground with variant, content, icon, and disabled controls. */
export function TabsPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<TabsConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<TabsConfig>) =>
    setConfig((old) => {
      const next = { ...old, ...patch };
      const limit = next.disableLast ? 1 : 2;
      return {
        ...next,
        initialIndex: Math.min(next.initialIndex, limit),
      };
    });

  return (
    <PlaygroundShell
      scene="tabs"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      code={tabsDartCode(config, lang)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <div
          className={cn(
            'flex max-w-full justify-center overflow-x-auto p-1',
            config.variant === 'vertical' ? 'flex-row gap-3' : 'flex-col gap-2'
          )}
        >
          <KitTabs
            key={config.variant}
            label={kit.tabsLabel}
            tabs={kit.tabs}
            className={cn(
              config.variant === 'vertical' &&
                'flex-col border-r-(length:--ip-line) border-b-0 [&_button]:text-left',
              config.variant === 'enclosed' &&
                'bg-ip-surface rounded-(--just-radius-md) border-(length:--ip-line) border-(--ip-part-container-border) p-0.5',
              config.variant === 'pill' &&
                'gap-1 border-b-0 [&_button]:rounded-full [&_button[aria-selected=true]]:bg-(--ip-inverse) [&_button[aria-selected=true]]:text-(--ip-on-inverse) [&_button[aria-selected=true]]:shadow-none'
            )}
          />
          {config.showContent ? (
            <p className="text-secondary px-2 py-1 text-xs">
              {kit.tabs[config.initialIndex]}
            </p>
          ) : null}
        </div>
      }
      controls={
        <TabsControls config={config} dictionary={t} onUpdate={update} />
      }
    />
  );
}
