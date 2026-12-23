'use client';

// Client leaf: activates chapter 0 or 1 when it crosses 50% of viewport height.
import { useEffect, useRef, useState } from 'react';
import { Check, FileText } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import type { StageCopy, WhatYouGetStageProps } from './feature-rows.types';
import { SourceCommandList, SurfaceMappingTable } from './stage-details';
import { TextWipe } from './text-wipe';

function StickyStageCard({
  filePath,
  copy,
  showInk,
}: {
  filePath: string;
  copy: StageCopy;
  showInk: boolean;
}) {
  return (
    <div className="bg-ip-canvas sticky top-16 z-2 py-3 min-[960px]:top-[max(88px,calc(50vh-280px))] min-[960px]:col-start-2 min-[960px]:row-start-1 min-[960px]:bg-transparent min-[960px]:py-0">
      <div className="bg-ip-sunken flex flex-col gap-4 rounded-[16px] p-[clamp(16px,2vw,24px)]">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <code className="text-ip-text-primary flex min-w-0 items-center gap-2 font-mono text-xs wrap-anywhere min-[420px]:text-[13px]">
            <FileText size={14} aria-hidden="true" className="shrink-0" />
            <span>{filePath}</span>
          </code>
          {!showInk ? (
            <span className="border-ip-border-control flex h-7 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-semibold whitespace-nowrap">
              <Check size={14} aria-hidden="true" className="shrink-0" />
              {copy.checksumVerified}
            </span>
          ) : null}
        </div>
        <TextWipe
          onPaper={copy.onPaper}
          onInk={copy.onInk}
          save={copy.save}
          saveDraft={copy.saveDraft}
          showInk={showInk}
        />
        <div className="min-h-32.5 max-[959px]:hidden min-[960px]:block">
          {showInk ? (
            <SurfaceMappingTable
              surfaceColumn={copy.surfaceColumn}
              textColumn={copy.textColumn}
            />
          ) : (
            <SourceCommandList
              dryRunNote={copy.dryRunNote}
              diffNote={copy.diffNote}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** 2-chapter scrollytelling stage tracking `just_button.dart`. */
export function WhatYouGetStage({ filePath, copy }: WhatYouGetStageProps) {
  const [activeChapter, setActiveChapter] = useState<0 | 1>(0);
  const ch1Ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let frameId = 0;

    const updateChapter = () => {
      frameId = 0;
      const vh = window.innerHeight || 800;
      const ch1Rect = ch1Ref.current?.getBoundingClientRect();
      const next: 0 | 1 =
        ch1Rect && ch1Rect.height > 0 && ch1Rect.top < vh * 0.5 ? 1 : 0;
      setActiveChapter((prev) => (prev === next ? prev : next));
    };

    const schedule = () => {
      if (frameId !== 0) return;
      frameId = requestAnimationFrame(updateChapter);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const showInk = activeChapter === 1;

  return (
    <div className="mt-[clamp(32px,4vw,48px)] max-[959px]:flex max-[959px]:flex-col min-[960px]:mt-[clamp(40px,5vw,64px)] min-[960px]:grid min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] min-[960px]:items-start min-[960px]:gap-x-[clamp(32px,5vw,80px)]">
      <StickyStageCard filePath={filePath} copy={copy} showInk={showInk} />
      <div className="flex flex-col min-[960px]:col-start-1 min-[960px]:row-start-1">
        <article className="flex min-h-[62vh] max-w-[52ch] flex-col justify-center gap-4 py-8 min-[960px]:min-h-[78vh]">
          <h3
            className={cn(
              'm-0 text-[clamp(24px,2.4vw,32px)] leading-[1.15] font-bold tracking-[-0.02em] text-balance transition-colors duration-300 ease-out motion-reduce:transition-none',
              !showInk
                ? 'text-ip-text-primary'
                : 'text-ip-text-tertiary max-[959px]:text-ip-text-primary'
            )}
          >
            {copy.sourceTitle}
          </h3>
          <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.65] text-pretty">
            {copy.sourceBody}
          </p>
          <div className="min-[960px]:hidden">
            <SourceCommandList
              dryRunNote={copy.dryRunNote}
              diffNote={copy.diffNote}
            />
          </div>
        </article>
        <article
          ref={ch1Ref}
          className="flex min-h-[62vh] max-w-[52ch] flex-col justify-center gap-4 py-8 min-[960px]:min-h-[78vh]"
        >
          <h3
            className={cn(
              'm-0 text-[clamp(24px,2.4vw,32px)] leading-[1.15] font-bold tracking-[-0.02em] text-balance transition-colors duration-300 ease-out motion-reduce:transition-none',
              showInk
                ? 'text-ip-text-primary'
                : 'text-ip-text-tertiary max-[959px]:text-ip-text-primary'
            )}
          >
            {copy.textTitle}
          </h3>
          <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.65] text-pretty">
            {copy.textBody}
          </p>
          <div className="min-[960px]:hidden">
            <SurfaceMappingTable
              surfaceColumn={copy.surfaceColumn}
              textColumn={copy.textColumn}
            />
          </div>
        </article>
      </div>
    </div>
  );
}
