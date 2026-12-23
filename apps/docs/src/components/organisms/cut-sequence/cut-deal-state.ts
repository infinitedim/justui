'use client';

import type { Dispatch, RefObject, SetStateAction } from 'react';
import { writeLastCut } from '@/lib/helpers/cut-deal';
import type { CutDeal } from '@/lib/interfaces/cut-deal';
import type { CutPartSlug } from '@/lib/types/cut-deal';
import {
  animateCodeStagger,
  flashLandedRow,
  launchCutFly,
  startTypingRaf,
} from './cut-fly-motion';
import type { CutSequenceState } from './cut-sequence.types';

export const CMD_BASE = 'justui add ';

export interface AutoplayRefs {
  stageRef: RefObject<HTMLDivElement | null>;
  cliRef: RefObject<HTMLDivElement | null>;
  codeRef: RefObject<HTMLDivElement | null>;
  moverRef: RefObject<HTMLDivElement | null>;
}

export interface CutContext {
  reduced: boolean;
  refs: AutoplayRefs;
  busyRef: RefObject<boolean>;
  playedRef: RefObject<boolean>;
  cancelRef: RefObject<(() => void) | null>;
  timersRef: RefObject<number[]>;
  setState: Dispatch<SetStateAction<CutSequenceState>>;
}

/** Builds state for an already-landed deal target (SSR and reduced motion). */
export function landedDealState(deal: CutDeal): CutSequenceState {
  return {
    deal: deal.deal,
    target: deal.target,
    dealCut: [deal.target],
    cutDone: [deal.target],
    cutCur: null,
    cutPhase: 'idle',
    cutView: deal.target,
    command: `${CMD_BASE}${deal.target}`,
    busy: false,
  };
}

/** Builds initial state for a fresh uncut deal ready to autoplay or shuffle. */
export function unlandedDealState(
  deal: CutDeal,
  busy = false
): CutSequenceState {
  return {
    deal: deal.deal,
    target: deal.target,
    dealCut: [],
    cutDone: [],
    cutCur: null,
    cutPhase: 'idle',
    cutView: null,
    command: CMD_BASE,
    busy,
  };
}

/** Returns updated state after a cut part lands in the file tree. */
export function withLandedPart(
  prev: CutSequenceState,
  name: CutPartSlug,
  command?: string
): CutSequenceState {
  return {
    ...prev,
    dealCut: prev.dealCut.includes(name)
      ? prev.dealCut
      : [...prev.dealCut, name],
    cutDone: [...prev.cutDone.filter((item) => item !== name), name].slice(-5),
    cutCur: null,
    cutPhase: 'idle',
    cutView: name,
    command: command ?? prev.command,
    busy: false,
  };
}

/** Cancels scheduled timers, active typing rAF or WAAPI flight, and clears busy. */
export function clearScheduled(
  ctx: Pick<CutContext, 'timersRef' | 'cancelRef' | 'busyRef'>
): void {
  for (const id of ctx.timersRef.current) window.clearTimeout(id);
  ctx.timersRef.current = [];
  ctx.cancelRef.current?.();
  ctx.cancelRef.current = null;
  ctx.busyRef.current = false;
}

/** Tracks a window timeout in ctx so unmount or cancel cleans it up. */
export function delayCall(
  ctx: Pick<CutContext, 'timersRef'>,
  ms: number,
  fn: () => void
): void {
  ctx.timersRef.current.push(window.setTimeout(fn, ms));
}

/** Runs the full typing -> arm -> 820ms fly -> land sequence for one part. */
export function runCutSequence(ctx: CutContext, name: CutPartSlug): void {
  clearScheduled(ctx);
  ctx.busyRef.current = true;
  ctx.setState((prev) => ({ ...prev, busy: true }));
  const onLand = () => {
    writeLastCut(name);
    ctx.cancelRef.current = null;
    ctx.busyRef.current = false;
    ctx.setState((prev) => withLandedPart(prev, name));
    if (ctx.reduced) return;
    requestAnimationFrame(() => {
      const row =
        ctx.refs.cliRef.current?.querySelector<HTMLElement>(
          `[data-cut-row="${name}"]`
        ) ?? null;
      flashLandedRow(row);
      animateCodeStagger(ctx.refs.codeRef.current);
    });
  };
  ctx.cancelRef.current = startTypingRaf(
    name,
    (command) => ctx.setState((prev) => ({ ...prev, command })),
    () => {
      delayCall(ctx, 140, () => {
        ctx.setState((prev) => ({ ...prev, cutCur: name, cutPhase: 'arm' }));
        delayCall(ctx, 320, () => {
          ctx.cancelRef.current = launchCutFly({
            stage: ctx.refs.stageRef.current,
            cli: ctx.refs.cliRef.current,
            mover: ctx.refs.moverRef.current,
            name,
            onFlyStart: () =>
              ctx.setState((prev) => ({ ...prev, cutPhase: 'fly' })),
            onLand,
          });
        });
      });
    }
  );
}
