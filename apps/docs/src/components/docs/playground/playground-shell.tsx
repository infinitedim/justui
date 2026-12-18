'use client';

// Client leaf: the local preview preset and reset lifecycle are independent.
import { useState, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { usePreset } from '@/components/providers/preset-provider';
import { cn } from '@/lib/cn';
import { PRESETS, type JustUIPreset } from '@/lib/presets';
import { playgroundTranslations } from '@/lib/playground-translations';
import { ChoiceField } from './controls';
import { CopyCode } from './code-panel';
import { PreviewStage, type PreviewStageProps } from './preview-stage';

interface PlaygroundShellProps extends Omit<
  PreviewStageProps,
  'preset' | 'children'
> {
  layout?: 'compact' | 'wide' | 'interaction';
  controls: ReactNode;
  preview: ReactNode;
  code: string;
  onReset: () => void;
}

export function PlaygroundShell({
  scene,
  lang,
  props,
  layout = 'compact',
  controls,
  preview,
  code,
  onReset,
}: PlaygroundShellProps) {
  const global = usePreset();
  const [local, setLocal] = useState<JustUIPreset | null>(null);
  const [epoch, setEpoch] = useState(0);
  const dictionary = playgroundTranslations[lang];
  return (
    <div
      data-playground={scene}
      className="not-prose border-border-subtle bg-card text-foreground @container my-6 min-w-0 rounded-(--just-radius-lg) border"
    >
      <div className="border-border-subtle flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <span className="text-sm font-semibold">{dictionary.preview}</span>
        <div className="flex flex-wrap items-center gap-2">
          <ChoiceField
            label={dictionary.preset}
            hideLabel
            options={PRESETS}
            value={local ?? global.preset}
            onChange={setLocal}
          />
          <button
            type="button"
            onClick={() => {
              onReset();
              setEpoch((old) => old + 1);
            }}
            className="hover:bg-hover flex min-h-11 items-center gap-1.5 rounded-(--just-radius-sm) px-2 text-sm font-medium"
          >
            <RotateCcw size={15} aria-hidden="true" />
            {dictionary.reset}
          </button>
        </div>
      </div>
      <div
        className={cn(
          'grid min-w-0',
          layout === 'compact' &&
            '@[42rem]:grid-cols-[minmax(320px,1fr)_minmax(272px,0.85fr)]'
        )}
      >
        <PreviewStage
          key={epoch}
          scene={scene}
          lang={lang}
          preset={local ?? global.preset}
          props={props}
          layout={layout}
        >
          {preview}
        </PreviewStage>
        <div
          key={`controls-${epoch}`}
          className={cn(
            'border-border-subtle min-w-0 space-y-5 border-t p-4',
            layout === 'compact' && '@[42rem]:border-t-0 @[42rem]:border-l',
            layout !== 'compact' &&
              '@[36rem]:grid @[36rem]:grid-cols-2 @[36rem]:gap-5 @[36rem]:space-y-0'
          )}
        >
          {controls}
        </div>
      </div>
      <CopyCode code={code} dictionary={dictionary} />
    </div>
  );
}
