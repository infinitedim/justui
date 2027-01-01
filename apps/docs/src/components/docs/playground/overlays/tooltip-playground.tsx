'use client';

// Client leaf: hover, focus, and Escape show or dismiss the tooltip preview.
import { useId, useState } from 'react';
import { Copy } from 'lucide-react';
import {
  ControlGroup,
  SelectField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitIconButton } from '@/components/runner-kit/kit-actions';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';

const POSITIONS = ['auto', 'top', 'bottom', 'left', 'right'] as const;
type TooltipPosition = (typeof POSITIONS)[number];

interface TooltipConfig {
  message: string;
  preferredPosition: TooltipPosition;
}

const INITIAL: TooltipConfig = {
  message: 'Copy',
  preferredPosition: 'top',
};

const BUBBLE_POSITION = {
  auto: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2 max-w-60',
  top: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2 max-w-60',
  bottom: 'top-full left-1/2 mt-1.5 -translate-x-1/2 max-w-60',
  left: 'right-full top-1/2 mr-1.5 -translate-y-1/2 max-w-28',
  right: 'left-full top-1/2 ml-1.5 -translate-y-1/2 max-w-28',
} as const satisfies Record<TooltipPosition, string>;

function tooltipDartCode(config: TooltipConfig): string {
  return [
    'JustTooltip(',
    `  message: ${dartString(config.message)},`,
    `  preferredPosition: .${config.preferredPosition},`,
    '  child: JustIconButton(',
    '    icon: const Icon(Icons.copy, size: 16),',
    `    tooltip: ${dartString(config.message)},`,
    '    variant: .secondary,',
    '    onPressed: () {},',
    '  ),',
    ')',
  ].join('\n');
}

function TooltipFallback({ config }: { config: TooltipConfig }) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <KitIconButton
        label={config.message}
        aria-describedby={open ? tooltipId : undefined}
        className="min-h-11 min-w-11"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
          }
        }}
      >
        <Copy size={16} aria-hidden="true" />
      </KitIconButton>
      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className={cn(
            'bg-ip-inverse text-ip-on-inverse neo:rounded-none pointer-events-none absolute z-10 w-max rounded-[6px] border-(length:--ip-surface-line) border-(--ip-part-container-border) px-2.5 py-1.5 text-center text-xs font-semibold wrap-break-word',
            BUBBLE_POSITION[config.preferredPosition]
          )}
        >
          {config.message}
        </span>
      ) : null}
    </div>
  );
}

export function TooltipPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<TooltipConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  return (
    <PlaygroundShell
      scene="tooltip"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      preview={<TooltipFallback key={JSON.stringify(config)} config={config} />}
      code={tooltipDartCode(config)}
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.tooltip}
              value={config.message}
              hint={t.textHint}
              onChange={(message) => setConfig((old) => ({ ...old, message }))}
            />
          </ControlGroup>
          <ControlGroup label={t.appearance}>
            <SelectField
              label={t.placement}
              options={POSITIONS}
              value={config.preferredPosition}
              onChange={(preferredPosition) =>
                setConfig((old) => ({ ...old, preferredPosition }))
              }
            />
          </ControlGroup>
        </>
      }
    />
  );
}
