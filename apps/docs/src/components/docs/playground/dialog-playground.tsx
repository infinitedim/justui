'use client';

// Client leaf: the preview opens and closes an example confirmation dialog.
import { useState } from 'react';
import type { Locale } from '@/lib/types/i18n';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { BooleanField, ChoiceField, ControlGroup, TextField } from './controls';
import { PlaygroundShell } from './playground-shell';
import { DialogFallback } from './dialog-fallback';

const POSITIONS = ['center', 'top', 'bottom'] as const;
export interface DialogConfig {
  title: string;
  position: (typeof POSITIONS)[number];
  barrierDismissable: boolean;
}
const INITIAL: DialogConfig = {
  title: 'Discard changes?',
  position: 'center',
  barrierDismissable: true,
};

/** The trigger lives under a JustDialogScope, as described in Usage. */
export function dialogDartCode(config: DialogConfig, lang: Locale): string {
  const t = getKitDictionary(lang);
  return [
    'JustButton(',
    `  label: ${dartString(t.discard)},`,
    '  variant: .destructive,',
    '  onPressed: () async {',
    '    await context.justDialog.show<void>(',
    `      position: .${config.position},`,
    `      barrierDismissable: ${config.barrierDismissable},`,
    '      content: Column(',
    '        mainAxisSize: .min,',
    '        crossAxisAlignment: .stretch,',
    '        children: <Widget>[',
    `          const Text(${dartString(config.title)}, style: TextStyle(fontWeight: .w700)),`,
    '          const SizedBox(height: 14),',
    '          Wrap(',
    '            alignment: .end,',
    '            spacing: 8,',
    '            children: <Widget>[',
    '              JustButton(',
    `                label: ${dartString(t.cancel)},`,
    '                variant: .secondary,',
    '                size: .sm,',
    '                onPressed: () => context.justDialog.dismiss(),',
    '              ),',
    '              JustButton(',
    `                label: ${dartString(t.discard)},`,
    '                variant: .destructive,',
    '                size: .sm,',
    '                onPressed: () => context.justDialog.dismiss(),',
    '              ),',
    '            ],',
    '          ),',
    '        ],',
    '      ),',
    '    );',
    '  },',
    ')',
  ].join('\n');
}

export function DialogPlayground({ lang }: { lang: Locale }) {
  const [config, setConfig] = useState(INITIAL);
  const t = playgroundTranslations[lang];
  return (
    <PlaygroundShell
      scene="dialog"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      preview={
        <DialogFallback
          key={JSON.stringify(config)}
          config={config}
          lang={lang}
        />
      }
      code={dialogDartCode(config, lang)}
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
                label={t.position}
                options={POSITIONS}
                value={config.position}
                onChange={(position) =>
                  setConfig((old) => ({ ...old, position }))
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
