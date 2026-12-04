import { prefersReducedMotion } from '@/lib/use-reduced-motion';

const ITEM_STEP_PX = 42;
const PILL_DURATION_MS = 240;
const OPEN_DURATION_MS = 220;
const CLOSE_DURATION_MS = 140;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';

function resolveOffset(
  items: readonly (HTMLElement | null)[],
  index: number
): number {
  const safeIndex = Math.max(0, index);
  const item = items[safeIndex];
  if (item && item.offsetTop > 0) {
    return item.offsetTop;
  }
  return safeIndex * ITEM_STEP_PX;
}

/**
 * Positions or slides the inverse ink pill inside the language menu list.
 * Falls back cleanly when reduced motion is active or WAAPI is unavailable.
 */
export function placeLangPill(
  pill: HTMLElement | null,
  items: readonly (HTMLElement | null)[],
  index: number,
  animate: boolean
): void {
  if (!pill) return;
  const targetY = resolveOffset(items, index);
  const prevY = Number(pill.dataset.pillY ?? targetY);
  pill.dataset.pillY = String(targetY);
  pill.style.transform = `translateY(${String(targetY)}px)`;

  if (
    !animate ||
    prefersReducedMotion() ||
    typeof pill.animate !== 'function' ||
    prevY === targetY
  ) {
    return;
  }

  pill.animate(
    [
      { transform: `translateY(${String(prevY)}px)` },
      { transform: `translateY(${String(targetY)}px)` },
    ],
    { duration: PILL_DURATION_MS, easing: EASE_OUT }
  );
}

/** Runs the clip-path reveal animation when opening the language menu. */
export function animateLangOpen(menu: HTMLElement | null): void {
  if (!menu || prefersReducedMotion() || typeof menu.animate !== 'function') {
    return;
  }
  menu.animate(
    [
      {
        opacity: 0,
        transform: 'translateY(-6px) scale(0.98)',
        clipPath: 'inset(0 0 100% 0 round 12px)',
      },
      {
        opacity: 1,
        transform: 'translateY(0) scale(1)',
        clipPath: 'inset(0 0 0 0 round 12px)',
      },
    ],
    { duration: OPEN_DURATION_MS, easing: EASE_OUT }
  );
}

/** Runs the close animation and invokes `onDone` once hidden. */
export function animateLangClose(
  menu: HTMLElement | null,
  onDone: () => void
): void {
  if (!menu || prefersReducedMotion() || typeof menu.animate !== 'function') {
    onDone();
    return;
  }
  const anim = menu.animate(
    [
      { opacity: 1, transform: 'translateY(0) scale(1)' },
      { opacity: 0, transform: 'translateY(-4px) scale(0.98)' },
    ],
    { duration: CLOSE_DURATION_MS, easing: EASE_IN, fill: 'forwards' }
  );
  void anim.finished.then(onDone, onDone);
}

/** Maps a menu arrow/home/end key to the next focusable item index. */
export function resolveMenuFocusIndex(
  key: string,
  currentIndex: number,
  length: number
): number | null {
  if (length <= 0) return null;
  if (key === 'ArrowDown') {
    return currentIndex < 0 ? 0 : (currentIndex + 1) % length;
  }
  if (key === 'ArrowUp') {
    return currentIndex < 0 ? length - 1 : (currentIndex - 1 + length) % length;
  }
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return null;
}
