'use client';

// Client leaf: deals 6 parts, autoplays cut on 40% visibility, supports redeal.
import { useId, useRef } from 'react';
import { usePreset } from '@/components/providers';
import { cn } from '@/lib/helpers/cn';
import { formatMessage } from '@/lib/helpers/format-message';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { getLandingDictionary } from '@/lib/helpers/landing-translations';
import { PART_COUNT } from '@/lib/constants/parts';
import { presetScopeClass } from '@/lib/helpers/presets';
import { CutCliPanel } from './cut-cli-panel';
import { CutRunner } from './cut-runner';
import { useCutAutoplay } from './use-cut-autoplay';
import type { CutSequenceProps } from './cut-sequence.types';

/**
 * "Cut one part. One file lands.": interactive 6-part runner and CLI panel
 * showing live fly-to-tree cuts, re-dealing, and Dart usage snippets.
 */
export function CutSequence({ lang }: CutSequenceProps) {
  const t = getLandingDictionary(lang);
  const kit = getKitDictionary(lang);
  const { preset } = usePreset();
  const headingId = useId();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cliRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const moverRef = useRef<HTMLDivElement | null>(null);

  const { state, pick, redeal } = useCutAutoplay({
    stageRef,
    cliRef,
    codeRef,
    moverRef,
  });

  const rows = state.cutDone.filter((slug) => slug !== state.cutCur);
  if (state.cutCur) rows.push(state.cutCur);

  return (
    <section
      aria-labelledby={headingId}
      className="border-ip-border-subtle border-t"
    >
      <div className="mx-auto flex max-w-360 flex-col gap-[clamp(32px,4vw,48px)] px-[clamp(20px,4vw,48px)] py-[clamp(72px,9vw,128px)]">
        <div className="flex max-w-[64ch] flex-col gap-4">
          <h2
            id={headingId}
            className="m-0 max-w-[18ch] text-[clamp(32px,4.2vw,56px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance"
          >
            {t.cutTitle}
          </h2>
          <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.6] text-pretty">
            {t.cutLead}
          </p>
        </div>
        <div className="relative flex flex-wrap items-start gap-x-[clamp(24px,3vw,48px)] gap-y-8">
          <CutRunner
            deal={state.deal}
            dealCut={state.dealCut}
            cutDone={state.cutDone}
            cutCur={state.cutCur}
            cutPhase={state.cutPhase}
            kit={kit}
            partsCount={formatMessage(t.partsCount, { count: PART_COUNT })}
            cutPartTemplate={t.cutPart}
            cutInspectTemplate={t.cutInspect}
            stageRef={stageRef}
            onPick={pick}
          />
          <CutCliPanel
            cliRef={cliRef}
            codeRef={codeRef}
            command={state.command}
            busy={state.busy}
            dealLabel={t.cutDeal}
            codeEmpty={t.cutCodeEmpty}
            cutViewA={t.cutViewA}
            rows={rows}
            cutCur={state.cutCur}
            cutView={state.cutView}
            onRedeal={redeal}
            onPick={pick}
          />
          <div
            ref={moverRef}
            aria-hidden="true"
            className={cn(
              presetScopeClass(preset),
              'pointer-events-none absolute top-0 left-0 z-10 size-0'
            )}
          />
        </div>
      </div>
    </section>
  );
}
