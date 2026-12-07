'use client';

// Client leaf: renders the 6-part runner frame, gates, and empty cut holes.
import { Scissors } from 'lucide-react';
import { GateLines } from '@/components/atoms/gate';
import { PresetStage } from '@/components/organisms/preset-stage';
import { usePreset } from '@/components/providers';
import { cn } from '@/lib/cn';
import type { CutPartSlug } from '@/lib/cut-deal';
import { formatMessage } from '@/lib/format-message';
import { partCode } from '@/lib/parts';
import { PRESET_LABELS } from '@/lib/presets';
import { CutPartPreview } from './cut-part-demos';
import type { CutPhase, CutRunnerProps } from './cut-sequence.types';

interface CutCellProps {
  slug: CutPartSlug;
  index: number;
  isCut: boolean;
  armed: boolean;
  cutPhase: CutPhase;
  ariaLabel: string;
  kit: CutRunnerProps['kit'];
  onPick: (slug: CutPartSlug) => void;
}

function CutRunnerCell({
  slug,
  index,
  isCut,
  armed,
  cutPhase,
  ariaLabel,
  kit,
  onPick,
}: CutCellProps) {
  const hidden = isCut || (armed && cutPhase === 'fly');
  const marked = isCut || armed;
  return (
    <div
      data-cut-cell={slug}
      className={cn(
        'border-ip-border-control mt-[-1.5px] min-w-0 border-t-[1.5px] px-5 pb-7',
        index >= 4 && 'max-[599px]:hidden'
      )}
    >
      <div className="flex flex-col items-start">
        <div className="flex items-start gap-2">
          <GateLines narrow={hidden} />
          <button
            type="button"
            aria-label={ariaLabel}
            aria-pressed={armed}
            onClick={() => onPick(slug)}
            className={cn(
              'mt-[3px] flex min-h-6.5 cursor-pointer items-center gap-1.5 rounded-[6px] px-2 text-xs font-bold whitespace-nowrap transition-colors duration-150',
              armed
                ? 'bg-ip-inverse text-ip-on-inverse'
                : marked
                  ? 'text-ip-text-tertiary bg-transparent'
                  : 'text-ip-text-primary bg-transparent'
            )}
          >
            {marked ? <Scissors size={13} aria-hidden="true" /> : null}
            <span>{partCode(slug)}</span>
            <span className="font-medium">{slug}</span>
          </button>
        </div>
        <div className="relative mt-2 w-full">
          <div
            data-cut-slot={slug}
            aria-hidden={hidden}
            className={cn(
              'transition-opacity duration-380 ease-[cubic-bezier(0.16,1,0.3,1)]',
              hidden
                ? 'invisible opacity-0 transition-none'
                : 'visible opacity-100'
            )}
          >
            <CutPartPreview slug={slug} kit={kit} />
          </div>
          <span
            aria-hidden="true"
            className={cn(
              'border-ip-border-control neo:rounded-none pointer-events-none absolute -inset-1.25 rounded-[10px] border-[1.5px] border-dashed',
              hidden
                ? 'opacity-100 transition-opacity delay-260 duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
                : 'opacity-0 transition-opacity duration-200 ease-out'
            )}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Six-part runner (4 on <600px) hanging inside the visitor's active preset
 * frame. Each cell supports cutting via its gate label.
 */
export function CutRunner({
  deal,
  dealCut,
  cutCur,
  cutPhase,
  kit,
  partsCount,
  cutPartTemplate,
  stageRef,
  onPick,
}: CutRunnerProps) {
  const { preset } = usePreset();
  return (
    <div ref={stageRef} className="relative min-w-0 flex-[1.25_1_500px] pb-4">
      <PresetStage className="border-ip-border-control relative overflow-hidden rounded-[20px] border-[1.5px]">
        <div className="grid grid-cols-3 max-[959px]:grid-cols-2 max-[599px]:grid-cols-1">
          {deal.map((slug, index) => (
            <CutRunnerCell
              key={slug}
              slug={slug}
              index={index}
              isCut={dealCut.includes(slug)}
              armed={cutCur === slug}
              cutPhase={cutPhase}
              ariaLabel={formatMessage(cutPartTemplate, { name: slug })}
              kit={kit}
              onPick={onPick}
            />
          ))}
        </div>
      </PresetStage>
      <div className="bg-ip-canvas absolute right-6 bottom-0.5 flex items-center gap-2.5 px-2.5">
        <span className="text-2xl/7 font-bold">{PRESET_LABELS[preset]}</span>
        <span className="text-ip-text-secondary text-sm font-semibold">
          {partsCount}
        </span>
      </div>
    </div>
  );
}
