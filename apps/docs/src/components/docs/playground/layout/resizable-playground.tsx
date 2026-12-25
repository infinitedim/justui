'use client';

// Client leaf: manages playground configuration state for JustResizable.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  ResizableFallback,
  type ResizableConfig,
  type ResizableDirection,
  type ResizableHandleVariant,
} from './resizable-fallback';

const DIRECTIONS: readonly ResizableDirection[] = ['horizontal', 'vertical'];
const HANDLE_VARIANTS: readonly ResizableHandleVariant[] = [
  'grip',
  'line',
  'none',
];

const INITIAL: ResizableConfig = {
  direction: 'horizontal',
  handleVariant: 'grip',
  ratio: 40,
  collapsible: false,
};

function formatFraction(percent: number): string {
  return Number((percent / 100).toFixed(2)).toString();
}

function resizableDartCode(
  config: ResizableConfig,
  startLabel: string,
  endLabel: string
): string {
  const firstRatio = formatFraction(config.ratio);
  const secondRatio = formatFraction(100 - config.ratio);
  const lines: string[] = [];
  if (config.direction !== 'horizontal')
    lines.push(`      direction: .${config.direction},`);
  if (config.handleVariant !== 'line')
    lines.push(`      handleVariant: .${config.handleVariant},`);
  lines.push('      handleHitSize: 24.0,');
  if (config.collapsible) lines.push('      doubleTapBehavior: .toggle,');
  const firstExtra = config.collapsible
    ? '\n          collapsible: true,\n          minSize: 32.0,'
    : '';
  const height = config.direction === 'vertical' ? '160' : '96';
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/core/just_ui_core.dart';",
    "import 'package:your_app/widgets/resizable/just_resizable.dart';",
    '',
    'Widget buildResizable(BuildContext context) {',
    '  final JustColorScheme colors = context.justColors;',
    '  return SizedBox(',
    '    width: 240,',
    `    height: ${height},`,
    '    child: JustResizable(',
    ...lines,
    '      children: <JustResizablePanel>[',
    '        JustResizablePanel(',
    `          initialSize: ${firstRatio},${firstExtra}`,
    `          child: ColoredBox(color: colors.surface, child: Center(child: Text(${dartString(startLabel)}))),`,
    '        ),',
    '        JustResizablePanel(',
    `          initialSize: ${secondRatio},`,
    `          child: ColoredBox(color: colors.sunken, child: Center(child: Text(${dartString(endLabel)}))),`,
    '        ),',
    '      ],',
    '    ),',
    '  );',
    '}',
  ].join('\n');
}

export function ResizablePlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<ResizableConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<ResizableConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  const ratioFraction = Number((config.ratio / 100).toFixed(2));
  const fallbackKey = `${config.direction}-${config.handleVariant}-${config.ratio}-${config.collapsible}`;

  return (
    <PlaygroundShell
      scene="resizable"
      lang={lang}
      layout="wide"
      props={{
        direction: config.direction,
        handleVariant: config.handleVariant,
        ratio: ratioFraction,
        collapsible: config.collapsible,
      }}
      code={resizableDartCode(config, kit.files, kit.editor)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <ResizableFallback
          key={fallbackKey}
          config={config}
          startLabel={kit.files}
          endLabel={kit.editor}
          splitterLabel={kit.splitterLabel}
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
            <ChoiceField
              label={t.variant}
              options={HANDLE_VARIANTS}
              value={config.handleVariant}
              onChange={(handleVariant) => update({ handleVariant })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <NumberField
              label={t.ratio}
              value={config.ratio}
              min={20}
              max={80}
              step={5}
              suffix="%"
              onChange={(ratio) => update({ ratio })}
            />
            <BooleanField
              label={t.collapsible}
              checked={config.collapsible}
              onChange={(collapsible) => update({ collapsible })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
