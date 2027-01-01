'use client';

// Client leaf: the preview opens and closes an example slide-over sheet.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import { SheetFallback, type SheetConfig } from './sheet-fallback';

const DIRECTIONS = ['bottom', 'top', 'left', 'right'] as const;

const INITIAL: SheetConfig = {
  title: 'Share project',
  direction: 'bottom',
  barrierDismissable: true,
};

/** The trigger lives under a JustSheetScope, as described in Usage. */
function sheetDartCode(config: SheetConfig, lang: Locale): string {
  const t = getKitDictionary(lang);
  return [
    'JustButton(',
    `  label: ${dartString(t.share)},`,
    '  variant: .secondary,',
    '  onPressed: () async {',
    '    await context.justSheet.show<void>(',
    `      direction: .${config.direction},`,
    `      barrierDismissable: ${config.barrierDismissable},`,
    '      draggable: true,',
    '      content: Column(',
    '        mainAxisSize: .min,',
    '        crossAxisAlignment: .stretch,',
    '        children: <Widget>[',
    `          const Text(${dartString(config.title)}, style: TextStyle(fontWeight: .w700)),`,
    '          const SizedBox(height: 14),',
    '          JustButton(',
    `            label: ${dartString(t.cancel)},`,
    '            variant: .secondary,',
    '            size: .sm,',
    '            onPressed: () => context.justSheet.dismiss(),',
    '          ),',
    '        ],',
    '      ),',
    '    );',
    '  },',
    ')',
  ].join('\n');
}

export function SheetPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SheetConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  return (
    <PlaygroundShell
      scene="sheet"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      preview={
        <SheetFallback
          key={JSON.stringify(config)}
          config={config}
          lang={lang}
        />
      }
      code={sheetDartCode(config, lang)}
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.title}
              value={config.title}
              hint={t.textHint}
              onChange={(title) => setConfig((old) => ({ ...old, title }))}
            />
          </ControlGroup>
          <div className="min-w-0 space-y-4">
            <ControlGroup label={t.appearance}>
              <ChoiceField
                label={t.direction}
                options={DIRECTIONS}
                value={config.direction}
                onChange={(direction) =>
                  setConfig((old) => ({ ...old, direction }))
                }
              />
            </ControlGroup>
            <ControlGroup label={t.behavior}>
              <BooleanField
                label={t.barrierDismiss}
                checked={config.barrierDismissable}
                onChange={(barrierDismissable) =>
                  setConfig((old) => ({ ...old, barrierDismissable }))
                }
              />
            </ControlGroup>
          </div>
        </>
      }
    />
  );
}
