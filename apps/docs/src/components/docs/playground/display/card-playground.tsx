'use client';

// Client leaf: tracks card configuration for the live preview and Dart output.
import { useState } from 'react';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitCard } from '@/components/runner-kit/kit-surfaces';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';

const VARIANTS = ['elevated', 'outlined', 'filled'] as const;
type CardVariant = (typeof VARIANTS)[number];

interface CardConfig {
  variant: CardVariant;
  title: string;
  description: string;
  showHeader: boolean;
  showFooter: boolean;
  interactive: boolean;
}

const INITIAL: CardConfig = {
  variant: 'elevated',
  title: 'Notifications',
  description: 'Choose what reaches your inbox.',
  showHeader: false,
  showFooter: false,
  interactive: false,
};

function cardDartCode(config: CardConfig, footerText: string): string {
  const lines = ['JustCard('];
  if (config.variant !== 'elevated')
    lines.push(`  variant: .${config.variant},`);
  if (config.showHeader) {
    lines.push(
      `  header: const JustCardTitle(child: Text(${dartString(config.title)})),`
    );
  }
  if (config.showFooter) {
    lines.push(`  footer: const Text(${dartString(footerText)}),`);
  }
  if (config.interactive) lines.push('  onTap: () {},');
  if (config.showHeader) {
    lines.push(
      `  child: const JustCardDescription(child: Text(${dartString(config.description)})),`
    );
  } else {
    lines.push(
      '  child: const Column(',
      '    mainAxisSize: .min,',
      '    crossAxisAlignment: .start,',
      '    children: <Widget>[',
      `      JustCardTitle(child: Text(${dartString(config.title)})),`,
      '      SizedBox(height: 4),',
      `      JustCardDescription(child: Text(${dartString(config.description)})),`,
      '    ],',
      '  ),'
    );
  }
  lines.push(')');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/card/just_card.dart';",
    '',
    ...lines,
  ].join('\n');
}

function CardFallback({
  config,
  footerText,
}: {
  config: CardConfig;
  footerText: string;
}) {
  return (
    <KitCard
      title={config.title}
      description={config.description}
      className={cn(
        'max-w-65 min-w-0 wrap-break-word',
        config.variant === 'outlined' &&
          'border-ip-border-control neo:border-(length:--ip-surface-line) neo:border-(--ip-part-container-border) border shadow-none',
        config.variant === 'filled' &&
          'bg-ip-sunken neo:border-(length:--ip-surface-line) neo:border-(--ip-part-container-border) border-transparent shadow-none',
        config.showHeader &&
          '[&>p:first-child]:border-border-subtle [&>p:first-child]:mb-2.5 [&>p:first-child]:border-b [&>p:first-child]:pb-2.5',
        config.interactive &&
          'cursor-pointer transition-transform duration-150 active:scale-[0.99] motion-reduce:transition-none'
      )}
    >
      {config.showFooter ? (
        <div className="border-border-subtle text-ip-text-primary mt-3 border-t pt-2.5 text-xs font-semibold">
          {footerText}
        </div>
      ) : null}
    </KitCard>
  );
}

export function CardPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<CardConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const footerText = getKitDictionary(lang).save;
  const update = (patch: Partial<CardConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  return (
    <PlaygroundShell
      scene="card"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={cardDartCode(config, footerText)}
      preview={<CardFallback config={config} footerText={footerText} />}
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.title}
              value={config.title}
              hint={t.textHint}
              onChange={(title) => update({ title })}
            />
            <TextField
              label={t.description}
              value={config.description}
              hint={t.textHint}
              onChange={(description) => update({ description })}
            />
          </ControlGroup>
          <div className="min-w-0 space-y-4">
            <ControlGroup label={t.appearance}>
              <ChoiceField
                label={t.variant}
                options={VARIANTS}
                value={config.variant}
                onChange={(variant) => update({ variant })}
              />
            </ControlGroup>
            <ControlGroup label={t.behavior}>
              <BooleanField
                label={t.action}
                checked={config.interactive}
                onChange={(interactive) => update({ interactive })}
              />
            </ControlGroup>
          </div>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <div className="grid gap-3 @xl:grid-cols-2">
              <BooleanField
                label={t.header}
                checked={config.showHeader}
                onChange={(showHeader) => update({ showHeader })}
              />
              <BooleanField
                label={t.footer}
                checked={config.showFooter}
                onChange={(showFooter) => update({ showFooter })}
              />
            </div>
          </AdvancedControls>
        </>
      }
    />
  );
}
