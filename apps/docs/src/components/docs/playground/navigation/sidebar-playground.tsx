'use client';

// Client leaf: keeps sidebar playground props in local state.
import { useState } from 'react';
import { KitSidebar } from '@/components/runner-kit/kit-navigation';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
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
import {
  INITIAL_SIDEBAR,
  SIDEBAR_VARIANTS,
  sidebarDartCode,
  type SidebarConfig,
} from './sidebar-playground-code';

const WIDTH_CLASS: Record<number, string> = {
  180: 'w-45',
  200: 'w-50',
  220: 'w-55',
  240: 'w-60',
  260: 'w-65',
};

interface SidebarControlsProps {
  config: SidebarConfig;
  dictionary: (typeof playgroundTranslations)[Locale];
  onUpdate: (patch: Partial<SidebarConfig>) => void;
}

function SidebarControls({
  config,
  dictionary: t,
  onUpdate,
}: SidebarControlsProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <ChoiceField
          label={t.variant}
          options={SIDEBAR_VARIANTS}
          value={config.variant}
          onChange={(variant) => onUpdate({ variant })}
          renderOption={(option) =>
            option === 'default_' ? 'default' : option
          }
        />
        <BooleanField
          label={t.collapsed}
          checked={config.isCollapsed}
          onChange={(isCollapsed) => onUpdate({ isCollapsed })}
        />
      </ControlGroup>
      <ControlGroup label={t.content}>
        <BooleanField
          label={t.header}
          checked={config.showHeader}
          onChange={(showHeader) => onUpdate({ showHeader })}
        />
        <BooleanField
          label={t.footer}
          checked={config.showFooter}
          onChange={(showFooter) => onUpdate({ showFooter })}
        />
      </ControlGroup>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <div className="grid gap-3 @xl:grid-cols-2">
          <NumberField
            label={t.selected}
            min={0}
            max={2}
            step={1}
            value={config.selectedIndex}
            onChange={(selectedIndex) => onUpdate({ selectedIndex })}
          />
          <NumberField
            label={t.size}
            min={180}
            max={260}
            step={20}
            suffix="px"
            value={config.width}
            onChange={(width) => onUpdate({ width })}
          />
        </div>
      </AdvancedControls>
    </>
  );
}

/** Interactive JustSidebar playground with variant, collapse, header, and footer controls. */
export function SidebarPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SidebarConfig>(INITIAL_SIDEBAR);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<SidebarConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));
  const fallbackItems = config.isCollapsed
    ? kit.sidebar.map((label) => label.slice(0, 1))
    : kit.sidebar;

  return (
    <PlaygroundShell
      scene="sidebar"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      code={sidebarDartCode(config, lang)}
      onReset={() => setConfig(INITIAL_SIDEBAR)}
      preview={
        <div className="flex flex-col items-start gap-2">
          {config.showHeader ? (
            <span className="text-foreground px-1 text-xs font-semibold">
              {config.isCollapsed ? 'J' : 'JustUI'}
            </span>
          ) : null}
          <KitSidebar
            key={`${config.selectedIndex}-${config.isCollapsed}`}
            label={kit.sidebarLabel}
            items={fallbackItems}
            defaultIndex={config.selectedIndex}
            className={cn(
              config.isCollapsed
                ? 'w-17 items-center [&_button]:w-full [&_button]:text-center'
                : (WIDTH_CLASS[config.width] ?? 'w-55'),
              config.variant === 'default_' &&
                'rounded-none border-y-0 border-l-0',
              config.variant === 'floating' && 'shadow-md'
            )}
          />
          {config.showFooter ? (
            <span className="text-secondary px-1 text-xs">
              {config.isCollapsed ? 'v0' : 'v0.1.0'}
            </span>
          ) : null}
        </div>
      }
      controls={
        <SidebarControls config={config} dictionary={t} onUpdate={update} />
      }
    />
  );
}
