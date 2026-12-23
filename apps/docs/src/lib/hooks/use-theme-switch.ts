'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';
import type { ThemeSwitch } from '@/lib/interfaces/use-theme-switch';
import { commitTheme } from '@/lib/helpers/commit-theme';

function noopSubscribe(): () => void {
  return () => {};
}

/** Reads a CSS custom property off the page root. */
function readToken(root: HTMLElement, name: string): string {
  return getComputedStyle(root).getPropertyValue(name).trim();
}

/**
 * Light/dark switch for the Ink and Paper pages: the page curl from
 * `src/lib/page-turn` (loaded on first use). Pages without a
 * `[data-page-root]` switch immediately.
 */
export function useThemeSwitch(): ThemeSwitch {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const isDark = mounted && resolvedTheme === 'dark';

  // Load the turn and inline the fonts while the page is idle.
  useEffect(() => {
    const warm = () => {
      void import('@/lib/page-turn').then((turn) => turn.warmPageTurn());
    };
    const timer = window.setTimeout(warm, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  const toggle = () => {
    const next = isDark ? 'light' : 'dark';
    const apply = () => setTheme(next);
    const root = document.querySelector<HTMLElement>('[data-page-root]');
    if (!root) {
      apply();
      return;
    }
    void import('@/lib/page-turn')
      .then(({ pageTurn }) =>
        pageTurn({
          root,
          paper: readToken(root, '--ip-canvas'),
          paperNext: readToken(root, '--ip-canvas-opposite'),
          dark: isDark,
          dir: isDark ? -1 : 1,
          reverse: isDark,
          reduced: prefersReducedMotion(),
          commit: () => commitTheme(apply, !isDark),
        })
      )
      .catch(apply);
  };

  return { isDark, toggle };
}
