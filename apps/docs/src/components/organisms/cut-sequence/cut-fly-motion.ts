'use client';

import type { CutPartSlug } from '@/lib/cut-deal';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FLY_EASE = 'cubic-bezier(0.45, 0, 0.2, 1)';
export const CMD_BASE = 'justui add ';

function clampRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function cloneSlotElement(slot: HTMLElement): HTMLElement | null {
  const ghost = slot.cloneNode(true);
  if (!(ghost instanceof HTMLElement)) return null;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  const origInputs = slot.querySelectorAll('input');
  const cloneInputs = ghost.querySelectorAll('input');
  origInputs.forEach((inp, index) => {
    const copy = cloneInputs.item(index);
    if (copy instanceof HTMLInputElement) {
      copy.value = inp.value;
      copy.checked = inp.checked;
    }
  });
  return ghost;
}

/** Flashes a newly landed tree row from inverse to selection colors. */
export function flashLandedRow(row: HTMLElement | null): void {
  if (!row || typeof row.animate !== 'function') return;
  const cs = getComputedStyle(row);
  const inv = cs.getPropertyValue('--ip-inverse').trim();
  const onInv = cs.getPropertyValue('--ip-on-inverse').trim();
  const sel = cs.getPropertyValue('--ip-selection').trim();
  const fg = cs.getPropertyValue('--ip-text-primary').trim();
  if (!inv || !sel) return;
  row.animate(
    [
      { backgroundColor: inv, color: onInv || fg },
      { backgroundColor: sel, color: fg },
    ],
    { duration: 800, easing: EASE }
  );
}

/** Staggers landed Dart usage lines up 6px over 380ms. */
export function animateCodeStagger(codeEl: HTMLElement | null): void {
  if (!codeEl) return;
  Array.from(codeEl.children).forEach((child, index) => {
    if (typeof child.animate !== 'function') return;
    child.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 380, delay: index * 40, easing: EASE, fill: 'backwards' }
    );
  });
}

/** Animates typing `justui add <name>` at 55ms/char via requestAnimationFrame. */
export function startTypingRaf(
  name: CutPartSlug,
  onCommand: (command: string) => void,
  onComplete: () => void
): () => void {
  const duration = 55 * name.length;
  const t0 = performance.now();
  let lastCount = -1;
  let rafId = 0;
  onCommand(CMD_BASE);
  const step = (now: number) => {
    const k = clampRange((now - t0) / duration, 0, 1);
    const count = Math.round(name.length * k);
    if (count !== lastCount) {
      lastCount = count;
      onCommand(`${CMD_BASE}${name.slice(0, count)}`);
    }
    if (k < 1) {
      rafId = requestAnimationFrame(step);
      return;
    }
    onComplete();
  };
  rafId = requestAnimationFrame(step);
  return () => cancelAnimationFrame(rafId);
}

interface FlyArgs {
  stage: HTMLElement | null;
  cli: HTMLElement | null;
  mover: HTMLElement | null;
  name: CutPartSlug;
  onFlyStart: () => void;
  onLand: () => void;
}

/** Flies a ghost clone of the cut part slot along a 64px arc to its row. */
export function launchCutFly({
  stage,
  cli,
  mover,
  name,
  onFlyStart,
  onLand,
}: FlyArgs): void {
  const slot = stage?.querySelector<HTMLElement>(`[data-cut-slot="${name}"]`);
  const row = cli?.querySelector<HTMLElement>(`[data-cut-row="${name}"]`);
  const ghost = slot ? cloneSlotElement(slot) : null;
  if (
    !stage ||
    !slot ||
    !row ||
    !mover ||
    !ghost ||
    typeof slot.animate !== 'function'
  ) {
    onLand();
    return;
  }
  const s = stage.getBoundingClientRect();
  const a = slot.getBoundingClientRect();
  const b = row.getBoundingClientRect();
  Object.assign(ghost.style, {
    position: 'absolute',
    left: `${a.left - s.left}px`,
    top: `${a.top - s.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
    margin: '0',
    opacity: '1',
    visibility: 'visible',
    transition: 'none',
    transformOrigin: '0 0',
    pointerEvents: 'none',
    filter:
      'drop-shadow(0 10px 14px color-mix(in srgb, var(--ip-text-primary) 18%, transparent))',
  });
  mover.appendChild(ghost);
  onFlyStart();
  const sc = clampRange(
    Math.min(28 / Math.max(1, a.height), 220 / Math.max(1, a.width)),
    0.35,
    1
  );
  const dx = b.left + 30 - a.left;
  const dy = b.top + b.height / 2 - a.top - (a.height * sc) / 2;
  const anim = ghost.animate(
    [
      { transform: 'translate(0px,0px) scale(1) rotate(0deg)', opacity: 1 },
      {
        transform: 'translate(0px,-8px) scale(1.04) rotate(0deg)',
        opacity: 1,
        offset: 0.16,
      },
      {
        transform: `translate(${dx * 0.55}px,${dy * 0.55 - 64}px) scale(${(1 + sc) / 2}) rotate(-3deg)`,
        opacity: 1,
        offset: 0.6,
      },
      {
        transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(0deg)`,
        opacity: 0,
      },
    ],
    { duration: 820, easing: FLY_EASE, fill: 'forwards' }
  );
  anim.onfinish = () => {
    ghost.remove();
    onLand();
  };
}

/** Exits current runner cells before swapping in a fresh deal. */
export function animateRedealCells(
  stage: HTMLElement | null,
  onReady: () => void
): void {
  const cells = stage
    ? Array.from(stage.querySelectorAll('[data-cut-cell]'))
    : [];
  const out = cells
    .map((cell) =>
      typeof cell.animate === 'function'
        ? cell.animate(
            [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: 'translateY(-6px)' },
            ],
            { duration: 160, easing: 'ease-in', fill: 'forwards' }
          )
        : null
    )
    .filter((anim): anim is Animation => anim !== null);
  const enter = () => {
    for (const anim of out) anim.cancel();
    onReady();
    requestAnimationFrame(() => {
      const fresh = stage
        ? Array.from(stage.querySelectorAll('[data-cut-cell]'))
        : [];
      fresh.forEach((cell, index) => {
        if (typeof cell.animate === 'function') {
          cell.animate(
            [
              { opacity: 0, transform: 'translateY(10px)' },
              { opacity: 1, transform: 'none' },
            ],
            {
              duration: 380,
              delay: index * 50,
              easing: EASE,
              fill: 'backwards',
            }
          );
        }
      });
    });
  };
  const last = out.at(-1);
  if (last) last.onfinish = enter;
  else enter();
}
