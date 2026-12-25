'use client';

// Client leaf: manages playground configuration state for JustScrollArea.
import { useState } from 'react';
import {
  AdvancedControls,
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
  SCROLL_PATHS,
  ScrollAreaFallback,
  type ScrollAreaConfig,
  type ScrollDirection,
  type ScrollFadeMode,
} from './scroll-area-fallback';

const DIRECTIONS: readonly ScrollDirection[] = ['vertical', 'horizontal'];
const FADE_MODES: readonly ScrollFadeMode[] = ['overlay', 'mask'];

const INITIAL: ScrollAreaConfig = {
  direction: 'vertical',
  showScrollbar: true,
  fadeEdges: false,
  fadeMode: 'overlay',
  count: 6,
};

function scrollAreaDartCode(config: ScrollAreaConfig): string {
  const args: string[] = [];
  if (config.direction !== 'vertical')
    args.push(`      direction: .${config.direction},`);
  if (!config.showScrollbar) args.push('      showScrollbar: false,');
  if (config.showScrollbar)
    args.push('      thumbVisibility: true,', '      trackVisibility: true,');
  if (config.fadeEdges) args.push('      fadeEdges: true,');
  if (config.fadeEdges && config.fadeMode !== 'overlay')
    args.push(`      fadeMode: .${config.fadeMode},`);
  const items = SCROLL_PATHS.slice(0, config.count)
    .map((item) => `          Text(${dartString(item)}),`)
    .join('\n');
  const layout = config.direction === 'vertical' ? 'Column' : 'Row';
  const align =
    config.direction === 'vertical'
      ? '\n        crossAxisAlignment: .start,'
      : '';
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/scroll-area/just_scroll_area.dart';",
    '',
    'Widget buildScrollArea() {',
    '  return SizedBox(',
    '    width: 240,',
    '    height: 112,',
    '    child: JustScrollArea(',
    ...args,
    `      child: ${layout}(`,
    `        mainAxisSize: .min,${align}`,
    '        children: const <Widget>[',
    items,
    '        ],',
    '      ),',
    '    ),',
    '  );',
    '}',
  ].join('\n');
}

export function ScrollAreaPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<ScrollAreaConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<ScrollAreaConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="scroll-area"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      code={scrollAreaDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <ScrollAreaFallback
          key={config.direction}
          config={config}
          label={kit.scrollAreaLabel}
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
              label={t.count}
              value={config.count}
              min={6}
              max={16}
              step={2}
              onChange={(count) => update({ count })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <BooleanField
              label={t.showScrollbars}
              checked={config.showScrollbar}
              onChange={(showScrollbar) => update({ showScrollbar })}
            />
            <BooleanField
              label={t.fadeEdges}
              checked={config.fadeEdges}
              onChange={(fadeEdges) => update({ fadeEdges })}
            />
          </ControlGroup>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <ChoiceField
              label={t.mode}
              options={FADE_MODES}
              value={config.fadeMode}
              onChange={(fadeMode) => update({ fadeMode })}
            />
          </AdvancedControls>
        </>
      }
    />
  );
}
