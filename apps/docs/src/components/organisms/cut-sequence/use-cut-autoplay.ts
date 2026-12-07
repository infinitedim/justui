'use client';

// Client hook: manages CutSequence deal state, IntersectionObserver autoplay,
// and imperative WAAPI cut sequences.
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import {
  initialCutDeal,
  nextCutDeal,
  readLastCut,
  writeLastCut,
  type CutDeal,
  type CutPartSlug,
} from '@/lib/cut-deal';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import {
  animateCodeStagger,
  animateRedealCells,
  CMD_BASE,
  flashLandedRow,
  launchCutFly,
  startTypingRaf,
} from './cut-fly-motion';
import type { CutSequenceState } from './cut-sequence.types';

function landedDealState(deal: CutDeal): CutSequenceState {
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

function unlandedDealState(deal: CutDeal, busy = false): CutSequenceState {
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

function withLandedPart(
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

interface AutoplayRefs {
  sectionRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  cliRef: RefObject<HTMLDivElement | null>;
  codeRef: RefObject<HTMLDivElement | null>;
  moverRef: RefObject<HTMLDivElement | null>;
}

interface CutContext {
  reduced: boolean;
  refs: AutoplayRefs;
  busyRef: RefObject<boolean>;
  playedRef: RefObject<boolean>;
  cancelRef: RefObject<(() => void) | null>;
  timersRef: RefObject<number[]>;
  setState: Dispatch<SetStateAction<CutSequenceState>>;
}

function clearTimers(ctx: Pick<CutContext, 'timersRef' | 'cancelRef'>): void {
  for (const id of ctx.timersRef.current) window.clearTimeout(id);
  ctx.timersRef.current = [];
  ctx.cancelRef.current?.();
  ctx.cancelRef.current = null;
}

function delayCall(
  ctx: Pick<CutContext, 'timersRef'>,
  ms: number,
  fn: () => void
): void {
  ctx.timersRef.current.push(window.setTimeout(fn, ms));
}

function runCutSequence(ctx: CutContext, name: CutPartSlug): void {
  clearTimers(ctx);
  ctx.busyRef.current = true;
  ctx.setState((prev) => ({ ...prev, busy: true }));
  const onLand = () => {
    writeLastCut(name);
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
        delayCall(ctx, 320, () =>
          launchCutFly({
            stage: ctx.refs.stageRef.current,
            cli: ctx.refs.cliRef.current,
            mover: ctx.refs.moverRef.current,
            name,
            onFlyStart: () =>
              ctx.setState((prev) => ({ ...prev, cutPhase: 'fly' })),
            onLand,
          })
        );
      });
    }
  );
}

function handlePickPart(
  ctx: CutContext,
  state: CutSequenceState,
  name: CutPartSlug
): void {
  if (ctx.busyRef.current) return;
  ctx.playedRef.current = true;
  clearTimers(ctx);
  if (state.dealCut.includes(name)) {
    if (state.cutDone.includes(name)) {
      ctx.setState((prev) => ({ ...prev, cutView: name }));
      if (!ctx.reduced)
        requestAnimationFrame(() =>
          animateCodeStagger(ctx.refs.codeRef.current)
        );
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
  clearTimers(ctx);
  const fresh = nextCutDeal(cutView);
  if (ctx.reduced) {
    writeLastCut(fresh.target);
    ctx.setState(landedDealState(fresh));
    return;
  }
  ctx.busyRef.current = true;
  animateRedealCells(ctx.refs.stageRef.current, () => {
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
      const syncTimer = window.setTimeout(() => {
        setState((prev) =>
          prev.cutDone.length === 0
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
    const el = refs.sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return () => window.clearTimeout(initTimer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((e) => e.isIntersecting) &&
          !playedRef.current &&
          !busyRef.current
        ) {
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
      clearTimers(ctxRef.current);
    };
  }, [reduced, refs.sectionRef]);

  return {
    state,
    pick: (name: CutPartSlug) => handlePickPart(ctx, state, name),
    redeal: () => handleRedeal(ctx, state.cutView),
  };
}
