'use client';

// Client leaf: both runner previews edit the same settings.
import { useRef, useState } from 'react';
import { usePreset } from '@/components/providers';
import { isKitInputValid } from '@/components/runner-kit/kit-fields/input-validation';
import { getKitDictionary } from '@/lib/kit-translations';
import {
  getLandingDictionary,
  type LandingDictionary,
} from '@/lib/landing-translations';
import { findPart, readAssemblyPart } from './assembly-dom';
import type { AssemblyPart } from './assembly-geometry';
import { AssemblySpine } from './assembly-spine';
import { AssemblySvg } from './assembly-svg';
import { RunnerColumn } from './runner-column';
import { SettingsScreen } from './settings-screen';
import type { TwoRunnersProps } from './two-runners.types';
import { useAsmLeaders } from './use-asm-leaders';
import { useRunnerSettings } from './use-runner-settings';

function RunnerIntro({ copy }: { copy: LandingDictionary }) {
  return (
    <div className="flex max-w-[64ch] flex-col gap-4">
      <h2
        id="landing-runners"
        className="max-w-[18ch] text-[clamp(32px,4.2vw,56px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance"
      >
        {copy.runnersTitle}
      </h2>
      <p className="text-ip-text-secondary text-[17px] leading-[1.6] text-pretty">
        {copy.runnersLead}{' '}
        <span className="max-[960px]:hidden">{copy.runnersTraceHint}</span>
      </p>
    </div>
  );
}

function RunnerStatus({
  copy,
  kit,
  notice,
}: {
  copy: LandingDictionary;
  kit: ReturnType<typeof getKitDictionary>;
  notice: ReturnType<typeof useRunnerSettings>['notice'];
}) {
  const message = {
    warning: `${copy.digestOffTitle}. ${copy.digestOffBody}`,
    saved: `${kit.saved}. ${kit.notifSaved}`,
    removed: copy.deviceRemoved,
  };
  return (
    // An explicit live region lets Orca announce these updates in Chromium.
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {notice && message[notice]}
    </div>
  );
}

export function TwoRunners({ lang }: TwoRunnersProps) {
  const copy = getLandingDictionary(lang);
  const kit = getKitDictionary(lang);
  const { preset } = usePreset();
  const grid = useRef<HTMLDivElement>(null);
  const settings = useRunnerSettings(grid);
  const { draft, showSaved, notice } = settings;
  const valid = isKitInputValid('email', draft.email);
  const rows = useAsmLeaders(grid, `${draft.digest}/${showSaved}/${valid}`);
  const [hover, setHover] = useState<AssemblyPart | null>(null);
  const [focus, setFocus] = useState<AssemblyPart | null>(null);
  const highlighted = hover ?? focus;
  const active = highlighted === 'toast' && !showSaved ? null : highlighted;

  function focusPart(part: AssemblyPart) {
    const side = preset === 'default' ? 'a' : 'b';
    const column =
      grid.current?.querySelector(`[data-build="${side}"]`) ?? null;
    const anchor = findPart(column, part);
    if (part === 'card' || part === 'toast') anchor?.focus();
    else (anchor?.querySelector<HTMLElement>('input') ?? anchor)?.focus();
  }

  return (
    <section
      aria-labelledby="landing-runners"
      className="border-ip-border-subtle border-t"
    >
      <div className="mx-auto max-w-360 px-[clamp(20px,4vw,48px)] py-[clamp(72px,9vw,128px)]">
        <RunnerIntro copy={copy} />
        <RunnerStatus copy={copy} kit={kit} notice={notice} />
        <div
          ref={grid}
          data-asm-grid=""
          onPointerOver={(event) =>
            setHover(
              event.pointerType === 'touch'
                ? null
                : readAssemblyPart(event.target)
            )
          }
          onPointerLeave={() => setHover(null)}
          onFocus={(event) => {
            if (event.target.matches(':focus-visible')) setHover(null);
            setFocus(readAssemblyPart(event.target));
          }}
          onBlur={(event) => setFocus(readAssemblyPart(event.relatedTarget))}
          className="relative mt-[clamp(32px,4vw,48px)] grid max-[960px]:grid-cols-1 max-[960px]:gap-6 min-[960px]:grid-cols-[minmax(0,1fr)_148px_minmax(0,1fr)]"
        >
          <AssemblySvg rows={rows} active={active} />
          <RunnerColumn
            side="a"
            preset="default"
            inHand={copy.inHand}
            current={preset}
          >
            <SettingsScreen kit={kit} copy={copy} {...settings} />
          </RunnerColumn>
          <AssemblySpine
            label={copy.partsUsed}
            showSaved={showSaved}
            rows={rows}
            active={active}
            onPick={focusPart}
          />
          <RunnerColumn
            side="b"
            preset="neobrutalism"
            inHand={copy.inHand}
            current={preset}
          >
            <SettingsScreen kit={kit} copy={copy} {...settings} />
          </RunnerColumn>
        </div>
      </div>
    </section>
  );
}
