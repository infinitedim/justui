'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  canRunFlutter,
  mountView,
  type LiveView,
  type ViewConfig,
} from '@/lib/flutter-bridge';

/** Start loading a little before the part scrolls into view. */
const NEAR_MARGIN = '200px';
/** Keep a view that left the viewport this long (scrolling back is common). */
const REMOVE_DELAY_MS = 3000;

/** What a view shows; the live view is shown only when it matches. */
function configKey(config: ViewConfig): string {
  return JSON.stringify([
    config.preset,
    config.theme,
    config.locale,
    config.props ?? null,
  ]);
}

function onIdle(run: () => void): () => void {
  // Safari has no requestIdleCallback (it never loads Flutter, but keep the
  // hook safe everywhere).
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 200);
  return () => window.clearTimeout(id);
}

/** Serializes patches for each view, coalescing superseded configurations. */
function useViewUpdates(
  view: LiveView | null,
  key: string,
  shownKey: string | null,
  enabled: boolean,
  latest: RefObject<ViewConfig>,
  acknowledge: (key: string) => void
): void {
  const queue = useRef<{ view: LiveView; pending: Promise<void> } | null>(null);
  useEffect(() => {
    if (!enabled || !view || shownKey === key) return undefined;
    let stale = false;
    const { preset, theme, locale, strings, props } = latest.current;
    const previous =
      queue.current?.view === view ? queue.current.pending : Promise.resolve();
    const pending = previous.then(async () => {
      if (stale) return undefined;
      try {
        await view.update({ preset, theme, locale, strings, props });
      } catch {
        // A failed controller update keeps the matching React fallback shown.
        return undefined;
      }
      if (!stale) acknowledge(key);
      return undefined;
    });
    queue.current = { view, pending };
    return () => {
      stale = true;
    };
  }, [view, key, shownKey, enabled, latest, acknowledge]);
}

/**
 * Mounts a Flutter view into [host] while [wrapper] is near the viewport
 * and keeps it in sync with [config]. Returns true while the view is
 * mounted and shows the current config; callers show the fallback
 * otherwise. Browsers that cannot run the bundle never load it.
 */
export function useLivePart(
  wrapper: RefObject<HTMLElement | null>,
  host: RefObject<HTMLElement | null>,
  config: ViewConfig,
  enabled = true
): boolean {
  const [view, setView] = useState<LiveView | null>(null);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const latest = useRef(config);
  const key = configKey(config);
  const scene = config.scene;
  const [desiredKey, setDesiredKey] = useState(key);
  // Returning to a previous key does not acknowledge it while a patch is pending.
  if (desiredKey !== key) {
    setDesiredKey(key);
    setShownKey(null);
  }

  useEffect(() => {
    latest.current = config;
  });

  useEffect(() => {
    const box = wrapper.current;
    const target = host.current;
    if (!enabled || !box || !target || !canRunFlutter()) return undefined;
    let current: LiveView | null = null;
    let mounting = false;
    let near = false;
    let cancelIdle: (() => void) | null = null;
    const lifecycle = new AbortController();
    let removeTimer = 0;
    const mount = () => {
      cancelIdle = null;
      if (current || mounting || lifecycle.signal.aborted || !near) return;
      mounting = true;
      const mountedWith = latest.current;
      void (async () => {
        const result = await mountView(target, mountedWith, lifecycle.signal);
        mounting = false;
        if (!result.ok) return;
        if (lifecycle.signal.aborted || !near) {
          result.value.remove();
          return;
        }
        current = result.value;
        setView(current);
        setShownKey(configKey(mountedWith));
      })();
    };
    const unmount = () => {
      current?.remove();
      current = null;
      setView(null);
      setShownKey(null);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        near = entries.some((entry) => entry.isIntersecting);
        window.clearTimeout(removeTimer);
        if (!near) {
          cancelIdle?.();
          cancelIdle = null;
          if (current)
            removeTimer = window.setTimeout(unmount, REMOVE_DELAY_MS);
        } else if (!current && !mounting && !cancelIdle) {
          cancelIdle = onIdle(mount);
        }
      },
      { rootMargin: NEAR_MARGIN }
    );
    observer.observe(box);
    return () => {
      observer.disconnect();
      cancelIdle?.();
      window.clearTimeout(removeTimer);
      lifecycle.abort();
      unmount();
    };
  }, [wrapper, host, scene, enabled]);

  useViewUpdates(view, key, shownKey, enabled, latest, setShownKey);

  return enabled && view !== null && shownKey === key;
}
