'use client';

// Client leaf: keeps bottom navigation playground props in local state.
import { useState } from 'react';
import { KitBottomNav } from '@/components/runner-kit/kit-navigation';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { Locale } from '@/lib/types';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';

const VARIANTS = ['fixed', 'shifting', 'floating'] as const;
type BottomNavVariant = (typeof VARIANTS)[number];

interface BottomNavConfig {
  variant: BottomNavVariant;
  showLabels: boolean;
  count: number;
  selectedIndex: number;
}

const INITIAL: BottomNavConfig = {
  variant: 'fixed',
  showLabels: true,
  count: 3,
  selectedIndex: 0,
};

interface BottomNavEntry {
  label: string;
  icon: string;
  activeIcon?: string;
}

function buildItems(lang: Locale, count: number): readonly BottomNavEntry[] {
  const kit = getKitDictionary(lang);
  const pool: readonly BottomNavEntry[] = [
    {
      label: kit.bottomNav[0],
      icon: 'home_outlined',
      activeIcon: 'home',
    },
    { label: kit.bottomNav[1], icon: 'search' },
    {
      label: kit.bottomNav[2],
      icon: 'person_outline',
      activeIcon: 'person',
    },
    { label: kit.files, icon: 'folder_outlined', activeIcon: 'folder' },
    {
      label: kit.settings,
      icon: 'settings_outlined',
      activeIcon: 'settings',
    },
  ];
  return pool.slice(0, count);
}

function bottomNavDartCode(config: BottomNavConfig, lang: Locale): string {
  const items = buildItems(lang, config.count).map((item) => {
    const lines = [
      '          JustBottomNavItem(',
      `            label: ${dartString(item.label)},`,
      `            icon: Icon(Icons.${item.icon}, size: 18),`,
    ];
    if (item.activeIcon !== undefined) {
      lines.push(
        `            activeIcon: Icon(Icons.${item.activeIcon}, size: 18),`
      );
    }
    lines.push('          ),');
    return lines.join('\n');
  });
  const args = [
    '      selectedIndex: _selectedIndex,',
    '      onItemSelected: (int index) => setState(() => _selectedIndex = index),',
  ];
  if (config.variant !== 'fixed') {
    args.push(`      variant: .${config.variant},`);
  }
  if (!config.showLabels && config.variant !== 'shifting') {
    args.push('      showLabels: false,');
  }
  args.push('      items: const <JustBottomNavItem>[', ...items, '      ],');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:material_ui/material_ui.dart' show Icons;",
    "import 'package:your_app/widgets/bottom-nav/just_bottom_nav.dart';",
    '',
    'class ExampleBottomNav extends StatefulWidget {',
    '  const ExampleBottomNav({super.key});',
    '  @override',
    '  State<ExampleBottomNav> createState() => _ExampleBottomNavState();',
    '}',
    '',
    'class _ExampleBottomNavState extends State<ExampleBottomNav> {',
    `  int _selectedIndex = ${config.selectedIndex};`,
    '',
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustBottomNav(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}

/** Interactive JustBottomNav playground with variant, label, and count controls. */
export function BottomNavPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<BottomNavConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const items = buildItems(lang, config.count);
  const labels = items.map((item) => item.label);
  const update = (patch: Partial<BottomNavConfig>) =>
    setConfig((old) => {
      const next = { ...old, ...patch };
      return {
        ...next,
        selectedIndex: Math.min(next.selectedIndex, next.count - 1),
      };
    });

  return (
    <PlaygroundShell
      scene="bottom-nav"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      code={bottomNavDartCode(config, lang)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <div className="w-full max-w-full overflow-x-auto p-1">
          <KitBottomNav
            key={`${config.count}-${config.selectedIndex}`}
            label={kit.bottomNavLabel}
            items={labels}
            defaultIndex={config.selectedIndex}
            className={cn(
              'mx-auto max-w-70',
              config.variant === 'floating' &&
                'rounded-full border-(length:--ip-line) px-3 shadow-md',
              config.variant === 'shifting' &&
                '[&_button:not([aria-current])>span:first-child]:sr-only',
              !config.showLabels &&
                config.variant !== 'shifting' &&
                '[&_button>span:first-child]:sr-only'
            )}
          />
        </div>
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={VARIANTS}
              value={config.variant}
              onChange={(variant) => update({ variant })}
            />
            <BooleanField
              label={t.showLabels}
              checked={config.showLabels}
              onChange={(showLabels) => update({ showLabels })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <NumberField
              label={t.count}
              min={3}
              max={5}
              step={1}
              value={config.count}
              onChange={(count) => update({ count })}
            />
            <NumberField
              label={t.selected}
              min={0}
              max={config.count - 1}
              step={1}
              value={config.selectedIndex}
              onChange={(selectedIndex) => update({ selectedIndex })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
