import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';

const ITEM_STEP_PX = 46;
const PILL_DURATION_MS = 280;
const OPEN_DURATION_MS = 300;
const CLOSE_DURATION_MS = 160;
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_PILL = 'cubic-bezier(0.45, 0, 0.15, 1)';
const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';

const activeAnimations = new WeakMap<HTMLElement, Animation>();

function cancelAnimations(element: HTMLElement): void {
  const prev = activeAnimations.get(element);
  if (prev) {
    prev.cancel();
    activeAnimations.delete(element);
  }
  if (typeof element.getAnimations === 'function') {
    element.getAnimations().forEach((anim) => anim.cancel());
  }
}

function trackAnimation(element: HTMLElement, anim: Animation): Animation {
  activeAnimations.set(element, anim);
  void anim.finished
    .catch(() => undefined)
    .finally(() => {
      if (activeAnimations.get(element) === anim) {
        activeAnimations.delete(element);
      }
    });
  return anim;
}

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
  cancelAnimations(pill);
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

  const anim = pill.animate(
    [
      { transform: `translateY(${String(prevY)}px)` },
      { transform: `translateY(${String(targetY)}px)` },
    ],
    { duration: PILL_DURATION_MS, easing: EASE_PILL }
  );
  trackAnimation(pill, anim);
}

/** Runs the clip-path reveal animation when opening the language menu. */
export function animateLangOpen(menu: HTMLElement | null): void {
  if (!menu) return;
  cancelAnimations(menu);
  if (prefersReducedMotion() || typeof menu.animate !== 'function') {
    return;
  }
  const anim = menu.animate(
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
  trackAnimation(menu, anim);
}

/** Runs the close animation and invokes `onDone` if it finishes uncancelled. */
export function animateLangClose(
  menu: HTMLElement | null,
  onDone: () => void
): void {
  if (!menu) {
    onDone();
    return;
  }
  cancelAnimations(menu);
  if (prefersReducedMotion() || typeof menu.animate !== 'function') {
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
  trackAnimation(menu, anim);
  void anim.finished.then(
    () => {
      onDone();
      return undefined;
    },
    () => undefined
  );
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
