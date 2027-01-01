'use client';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Exits current runner cells before swapping in a fresh deal; returns cleanup. */
export function animateRedealCells(
  stage: HTMLElement | null,
  onReady: () => void
): () => void {
  let cancelled = false;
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
    if (cancelled) return;
    for (const anim of out) anim.cancel();
    onReady();
    requestAnimationFrame(() => {
      if (cancelled) return;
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
  return () => {
    cancelled = true;
    for (const anim of out) {
      anim.onfinish = null;
      anim.cancel();
    }
  };
}
