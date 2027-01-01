'use client';

// Client leaf: tracks configuration and panel open resets for the accordion preview.
import { useEffect, useRef, useState } from 'react';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitAccordion } from '@/components/runner-kit/kit-disclosure';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';

const VARIANTS = ['default_', 'contained'] as const;
type AccordionVariant = (typeof VARIANTS)[number];

const SECOND_TITLE = 'Theme presets';
const SECOND_BODY = 'Switch Default and Neobrutalism.';

interface AccordionConfig {
  title: string;
  description: string;
  variant: AccordionVariant;
  allowMultiple: boolean;
  disabled: boolean;
}

const INITIAL: AccordionConfig = {
  title: 'What is a runner?',
  description: 'One preset, with every part on it.',
  variant: 'default_',
  allowMultiple: false,
  disabled: false,
};

function accordionDartCode(config: AccordionConfig): string {
  const lines = ['JustAccordion('];
  if (config.variant !== 'default_')
    lines.push(`  variant: .${config.variant},`);
  if (config.allowMultiple) lines.push('  allowMultiple: true,');
  lines.push(
    '  items: const <JustAccordionItem>[',
    '    JustAccordionItem(',
    `      title: ${dartString(config.title)},`,
    `      content: Text(${dartString(config.description)}),`
  );
  if (config.disabled) lines.push('      enabled: false,');
  lines.push(
    '    ),',
    '    JustAccordionItem(',
    `      title: ${dartString(SECOND_TITLE)},`,
    `      content: Text(${dartString(SECOND_BODY)}),`
  );
  if (config.disabled) lines.push('      enabled: false,');
  lines.push('    ),', '  ],', ')');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/accordion/just_accordion.dart';",
    '',
    ...lines,
  ].join('\n');
}

function AccordionFallback({ config }: { config: AccordionConfig }) {
  const rootRef = useRef<HTMLFieldSetElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [resets, setResets] = useState<[number, number]>([0, 0]);
  const contained = config.variant === 'contained';
  const items = [
    { question: config.title, answer: config.description },
    { question: SECOND_TITLE, answer: SECOND_BODY },
  ];

  useEffect(() => {
    const root = rootRef.current;
    if (!root || config.disabled || config.allowMultiple) return undefined;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button');
      if (!button || !root.contains(button)) return;
      const index = Array.from(root.querySelectorAll('button')).indexOf(button);
      if (index < 0) return;
      if (active !== null && active !== index) {
        const other = active;
        setResets((old) =>
          other === 0 ? [old[0] + 1, old[1]] : [old[0], old[1] + 1]
        );
      }
      setActive((old) => (old === index ? null : index));
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [active, config.allowMultiple, config.disabled]);

  return (
    <fieldset
      ref={rootRef}
      disabled={config.disabled}
      className={cn(
        'w-full max-w-65 min-w-0',
        config.disabled && 'opacity-50',
        contained &&
          'bg-ip-surface neo:rounded-none overflow-hidden rounded-(--just-radius-lg) border-(length:--ip-surface-line) border-(--ip-part-container-border) shadow-(--ip-shadow-md)'
      )}
    >
      {items.map((item, index) => (
        <div key={index} className={cn(contained && 'px-3')}>
          <KitAccordion
            key={resets[index] ?? 0}
            question={item.question}
            answer={item.answer}
            className={cn(
              'max-w-full',
              contained && '[&_button]:border-t-0 [&_p]:border-b-0',
              !contained && index > 0 && '[&_button]:border-t-0'
            )}
          />
        </div>
      ))}
    </fieldset>
  );
}

export function AccordionPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<AccordionConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const update = (patch: Partial<AccordionConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  return (
    <PlaygroundShell
      scene="accordion"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={accordionDartCode(config)}
      preview={
        <AccordionFallback
          key={`${config.allowMultiple}-${config.variant}`}
          config={config}
        />
      }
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
                renderOption={(option) =>
                  option === 'default_' ? 'default' : option
                }
              />
            </ControlGroup>
            <ControlGroup label={t.behavior}>
              <BooleanField
                label={t.multiple}
                checked={config.allowMultiple}
                onChange={(allowMultiple) => update({ allowMultiple })}
              />
            </ControlGroup>
          </div>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <BooleanField
              label={t.disabled}
              checked={config.disabled}
              onChange={(disabled) => update({ disabled })}
            />
          </AdvancedControls>
        </>
      }
    />
  );
}
