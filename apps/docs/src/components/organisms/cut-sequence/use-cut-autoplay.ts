'use client';

// Client hook: manages CutSequence deal state, IntersectionObserver autoplay,
// and cancellable WAAPI cut sequences.
import { useEffect, useRef, useState } from 'react';
import {
  initialCutDeal,
  nextCutDeal,
  readLastCut,
  writeLastCut,
} from '@/lib/helpers/cut-deal';
import type { CutDeal } from '@/lib/interfaces/cut-deal';
import type { CutPartSlug } from '@/lib/types/cut-deal';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import {
  clearScheduled,
  CMD_BASE,
  delayCall,
  landedDealState,
  runCutSequence,
  unlandedDealState,
  withLandedPart,
  type AutoplayRefs,
  type CutContext,
} from './cut-deal-state';
import { animateCodeStagger } from './cut-fly-motion';
import { animateRedealCells } from './cut-redeal-motion';
import type { CutSequenceState } from './cut-sequence.types';

function handlePickPart(
  ctx: CutContext,
  state: CutSequenceState,
  name: CutPartSlug
): void {
  if (ctx.busyRef.current) return;
  ctx.playedRef.current = true;
  clearScheduled(ctx);
  if (state.dealCut.includes(name)) {
    if (state.cutDone.includes(name)) {
      ctx.setState((prev) => ({ ...prev, cutView: name }));
      if (!ctx.reduced) {
        requestAnimationFrame(() =>
          animateCodeStagger(ctx.refs.codeRef.current)
        );
      }
    }
    return;
  }
  if (ctx.reduced) {
    writeLastCut(name);
    ctx.setState((prev) => withLandedPart(prev, name, `${CMD_BASE}${name}`));
    return;
  }
  runCutSequence(ctx, name);
}

function handleRedeal(ctx: CutContext, cutView: CutPartSlug | null): void {
  if (ctx.busyRef.current) return;
  ctx.playedRef.current = true;
  clearScheduled(ctx);
  const fresh = nextCutDeal(cutView);
  if (ctx.reduced) {
    writeLastCut(fresh.target);
    ctx.setState(landedDealState(fresh));
    return;
  }
  ctx.busyRef.current = true;
  ctx.cancelRef.current = animateRedealCells(ctx.refs.stageRef.current, () => {
    ctx.setState(unlandedDealState(fresh, true));
    delayCall(ctx, 560, () => runCutSequence(ctx, fresh.target));
  });
}

/** Coordinates CutSequence deals, animations, and user-triggered cuts. */
export function useCutAutoplay(refs: AutoplayRefs) {
  const reduced = useReducedMotion();
  const [state, setState] = useState<CutSequenceState>(() =>
    landedDealState(initialCutDeal())
  );
  const busyRef = useRef(false);
  const playedRef = useRef(false);
  const cancelRef = useRef<(() => void) | null>(null);
  const timersRef = useRef<number[]>([]);
  const ctx: CutContext = {
    reduced,
    refs,
    busyRef,
    playedRef,
    cancelRef,
    timersRef,
    setState,
  };
  const ctxRef = useRef(ctx);
  useEffect(() => {
    ctxRef.current = ctx;
  });

  useEffect(() => {
    if (reduced) {
      clearScheduled(ctxRef.current);
      const syncTimer = window.setTimeout(() => {
        setState((prev) =>
          prev.cutDone.length === 0 || prev.busy
            ? landedDealState({ deal: prev.deal, target: prev.target })
            : prev
        );
      }, 0);
      return () => window.clearTimeout(syncTimer);
    }
    if (playedRef.current) return;
    let freshDeal: CutDeal | null = null;
    const ensureFresh = (): CutDeal => {
      if (!freshDeal) {
        freshDeal = nextCutDeal(readLastCut());
        setState(unlandedDealState(freshDeal));
      }
      return freshDeal;
    };
    const initTimer = window.setTimeout(() => {
      if (!playedRef.current && !busyRef.current) ensureFresh();
    }, 0);
    const el = refs.stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return () => window.clearTimeout(initTimer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (e) => e.isIntersecting && e.intersectionRatio >= 0.4
        );
        if (visible && !playedRef.current && !busyRef.current) {
          const deal = ensureFresh();
          playedRef.current = true;
          observer.disconnect();
          delayCall(ctxRef.current, 350, () =>
            runCutSequence(ctxRef.current, deal.target)
          );
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => {
      window.clearTimeout(initTimer);
      observer.disconnect();
      clearScheduled(ctxRef.current);
    };
  }, [reduced, refs.stageRef]);

  return {
    state,
    pick: (name: CutPartSlug) => handlePickPart(ctx, state, name),
    redeal: () => handleRedeal(ctx, state.cutView),
  };
}
