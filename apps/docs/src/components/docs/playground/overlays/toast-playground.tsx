'use client';

// Client leaf: the preview triggers and dismisses an example toast notification.
import { useState } from 'react';
import {
  ChoiceField,
  ControlGroup,
  SelectField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import { ToastFallback, type ToastConfig } from './toast-fallback';

const VARIANTS = ['info', 'success', 'warning', 'error'] as const;
const POSITIONS = [
  'topLeft',
  'topCenter',
  'topRight',
  'bottomLeft',
  'bottomCenter',
  'bottomRight',
] as const;

const INITIAL: ToastConfig = {
  title: 'Saved',
  description: 'Project settings updated.',
  variant: 'success',
  position: 'bottomCenter',
};

/** Wraps the trigger in JustToastScope so the configured position applies. */
function toastDartCode(config: ToastConfig, lang: Locale): string {
  const t = getKitDictionary(lang);
  return [
    'JustToastScope(',
    `  position: .${config.position},`,
    '  child: Builder(',
    '    builder: (BuildContext context) => JustButton(',
    `      label: ${dartString(t.save)},`,
    '      variant: .secondary,',
    '      onPressed: () {',
    '        context.justToast.show(',
    `          message: ${dartString(config.title)},`,
    `          description: ${dartString(config.description)},`,
    `          variant: .${config.variant},`,
    '        );',
    '      },',
    '    ),',
    '  ),',
    ')',
  ].join('\n');
}

export function ToastPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<ToastConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  return (
    <PlaygroundShell
      scene="toast"
      lang={lang}
      layout="interaction"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      preview={
        <ToastFallback
          key={JSON.stringify(config)}
          config={config}
          lang={lang}
        />
      }
      code={toastDartCode(config, lang)}
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.title}
              value={config.title}
              hint={t.textHint}
              onChange={(title) => setConfig((old) => ({ ...old, title }))}
            />
            <TextField
              label={t.description}
              value={config.description}
              hint={t.textHint}
              onChange={(description) =>
                setConfig((old) => ({ ...old, description }))
              }
            />
          </ControlGroup>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={VARIANTS}
              value={config.variant}
              onChange={(variant) => setConfig((old) => ({ ...old, variant }))}
            />
            <SelectField
              label={t.position}
              options={POSITIONS}
              value={config.position}
              onChange={(position) =>
                setConfig((old) => ({ ...old, position }))
              }
            />
          </ControlGroup>
        </>
      }
    />
  );
}
