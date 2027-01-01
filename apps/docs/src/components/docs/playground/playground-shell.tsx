'use client';

// Client leaf: the local preview preset and reset lifecycle are independent.
import { useRef, useState, type ReactNode } from 'react';
import { ArrowUp, RotateCcw } from 'lucide-react';
import { PresetSwatch } from '@/components/atoms/preset-swatch';
import { usePreset } from '@/components/providers/preset-provider';
import type { Locale, JustUIPreset } from '@/lib/types';
import { PRESET_LABELS, PRESETS } from '@/lib/constants';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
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

interface PlaygroundHeaderProps {
  dictionary: (typeof playgroundTranslations)[Locale];
  preset: JustUIPreset;
  onPresetChange: (preset: JustUIPreset) => void;
  onReset: () => void;
}

function PlaygroundHeader({
  dictionary,
  preset,
  onPresetChange,
  onReset,
}: PlaygroundHeaderProps) {
  return (
    <div className="border-border-subtle grid items-center gap-2 rounded-t-(--just-radius-xl) border-b px-4 py-2 @xl:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{dictionary.preview}</span>
        <button
          type="button"
          onClick={onReset}
          className="hover:bg-hover flex min-h-11 items-center gap-1.5 rounded-(--just-radius-sm) px-2 text-sm font-medium"
        >
          <RotateCcw size={15} aria-hidden="true" />
          {dictionary.reset}
        </button>
      </div>
      <ChoiceField
        label={dictionary.preset}
        hideLabel
        options={PRESETS}
        optionClassName="min-w-max flex-auto"
        value={preset}
        onChange={onPresetChange}
        renderOption={(option) => (
          <>
            <PresetSwatch
              preset={option}
              size={20}
              className={
                option === 'default' ? 'rounded-(--just-radius-sm)' : undefined
              }
            />
            <span className="text-xs">{PRESET_LABELS[option]}</span>
          </>
        )}
      />
    </div>
  );
}

export function PlaygroundShell({
  scene,
  lang,
  props,
  layout = 'compact',
  containScroll = false,
  controls,
  preview,
  code,
  onReset,
}: PlaygroundShellProps) {
  const global = usePreset();
  const [local, setLocal] = useState<JustUIPreset | null>(null);
  const [epoch, setEpoch] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const dictionary = playgroundTranslations[lang];
  return (
    <div
      data-playground={scene}
      className="not-prose border-border-control bg-card text-foreground @container my-6 min-w-0 rounded-(--just-radius-xl) border-[1.5px]"
    >
      <PlaygroundHeader
        dictionary={dictionary}
        preset={local ?? global.preset}
        onPresetChange={setLocal}
        onReset={() => {
          onReset();
          setEpoch((old) => old + 1);
        }}
      />
      <div
        ref={stage}
        tabIndex={-1}
        data-playground-stage=""
        className="scroll-mt-14"
      >
        <PreviewStage
          key={epoch}
          scene={scene}
          lang={lang}
          preset={local ?? global.preset}
          props={props}
          layout={layout}
          containScroll={containScroll}
        >
          {preview}
        </PreviewStage>
      </div>
      <div
        key={`controls-${epoch}`}
        className="border-border-subtle grid min-w-0 gap-3 border-t p-4 @xl:grid-cols-2 @xl:gap-x-6"
      >
        {controls}
        <div className="@xl:hidden">
          <button
            type="button"
            className="text-secondary hover:bg-hover flex min-h-11 w-full items-center justify-center gap-2 rounded-(--just-radius-md) text-sm font-medium"
            onClick={() => {
              stage.current?.focus({ preventScroll: true });
              stage.current?.scrollIntoView({ block: 'start' });
            }}
          >
            <ArrowUp size={16} aria-hidden="true" />
            {dictionary.backToPreview}
          </button>
        </div>
      </div>
      <CopyCode code={code} dictionary={dictionary} initiallyExpanded={false} />
    </div>
  );
}
