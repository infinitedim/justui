'use client';

// Client leaf: renders paper and inverted-ink previews inside separate PresetStages.
import { PresetStage } from '@/components/organisms/preset-stage';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { cn } from '@/lib/helpers/cn';
import type { TextWipeProps } from './feature-rows.types';

function ButtonGroup({ save, saveDraft }: { save: string; saveDraft: string }) {
  return (
    <div className="flex max-w-[46%] flex-wrap justify-center gap-2">
      <KitButton>{save}</KitButton>
      <KitButton variant="secondary">{saveDraft}</KitButton>
    </div>
  );
}

/**
 * Sticky preview inside What You Get: centers the buttons on paper during
 * chapter 0, then wipes in the ink panel across the right half during chapter 1.
 */
export function TextWipe({
  onPaper,
  onInk,
  save,
  saveDraft,
  showInk,
}: TextWipeProps) {
  return (
    <div className="border-ip-border-subtle bg-ip-canvas relative h-[clamp(150px,16vw,200px)] min-w-0 overflow-hidden rounded-[12px] border">
      <PresetStage
        animated={false}
        className="absolute inset-0 flex items-center"
      >
        <span
          className={cn(
            'text-ip-text-tertiary absolute top-3 left-4 text-xs font-semibold transition-opacity duration-300 ease-out motion-reduce:transition-none',
            showInk ? 'opacity-100' : 'opacity-0'
          )}
        >
          {onPaper}
        </span>
        <div
          className={cn(
            'flex w-full justify-center transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
            showInk ? '-translate-x-1/4' : 'translate-x-0'
          )}
        >
          <ButtonGroup save={save} saveDraft={saveDraft} />
        </div>
      </PresetStage>
      <div
        inert={!showInk}
        aria-hidden={!showInk}
        style={{
          clipPath: showInk ? 'inset(0 0 0 50%)' : 'inset(0 0 0 100%)',
        }}
        className="ink-paper-invert absolute inset-0 bg-(--ip-band) transition-[clip-path] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      >
        <PresetStage animated={false} className="flex h-full items-center">
          <span
            className={cn(
              'text-ip-text-tertiary absolute top-3 right-4 text-xs font-semibold transition-opacity duration-300 ease-out motion-reduce:transition-none',
              showInk ? 'opacity-100' : 'opacity-0'
            )}
          >
            {onInk}
          </span>
          <div className="flex w-full translate-x-1/4 justify-center">
            <ButtonGroup save={save} saveDraft={saveDraft} />
          </div>
        </PresetStage>
      </div>
    </div>
  );
}
