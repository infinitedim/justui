'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  canRunFlutter,
  mountView,
  preloadEngine,
  type LiveView,
  type ViewConfig,
} from '@/lib/flutter-bridge';

/** Start loading a little before the part scrolls into view. */
const NEAR_MARGIN = '200px';
/** Keep a view that left the viewport this long (scrolling back is common). */
const REMOVE_DELAY_MS = 3000;

interface ViewCallbacks {
  onMounted: (view: LiveView, mountedWith: ViewConfig) => void;
  onUnmounted: () => void;
  onApplied: (appliedKey: string, appliedAppearance: string) => void;
  onFailed: () => void;
}

function appearanceKey(config: ViewConfig): string {
  return JSON.stringify([config.preset, config.theme, config.locale]);
}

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

/** Keeps at most one patch in flight per view, coalescing rapid updates to the latest config. */
function useViewUpdates(
  view: LiveView | null,
  key: string,
  shownKey: string | null,
  enabled: boolean,
  latest: RefObject<ViewConfig>,
  callbacks: RefObject<ViewCallbacks>
): void {
  const state = useRef<{
    view: LiveView | null;
    inFlight: boolean;
    dirty: boolean;
    active: boolean;
  }>({
    view: null,
    inFlight: false,
    dirty: false,
    active: false,
  });

  useEffect(() => {
    const slot = state.current;
    slot.active = true;
    return () => {
      slot.active = false;
    };
  }, [view, enabled]);

  useEffect(() => {
    if (!enabled || !view || shownKey === key) return;
    const slot = state.current;
    if (slot.view !== view) {
      slot.view = view;
      slot.inFlight = false;
      slot.dirty = false;
    }
    slot.dirty = true;
    if (slot.inFlight) return;

    const flush = async (): Promise<void> => {
      slot.inFlight = true;
      while (slot.dirty && slot.active && slot.view === view) {
        slot.dirty = false;
        const next = latest.current;
        const nextKey = configKey(next);
        const nextAppearance = appearanceKey(next);
        try {
          await view.update({
            preset: next.preset,
            theme: next.theme,
            locale: next.locale,
            strings: next.strings,
            props: next.props,
          });
        } catch {
          // A failed controller update drops back to the matching React fallback.
          if (slot.active && slot.view === view) callbacks.current.onFailed();
          break;
        }
        if (slot.active && slot.view === view && !slot.dirty) {
          callbacks.current.onApplied(nextKey, nextAppearance);
        }
      }
      slot.inFlight = false;
    };
    void flush();
  }, [view, key, shownKey, enabled, latest, callbacks]);
}

function useViewMount(
  wrapper: RefObject<HTMLElement | null>,
  host: RefObject<HTMLElement | null>,
  scene: string,
  enabled: boolean,
  latest: RefObject<ViewConfig>,
  callbacks: RefObject<ViewCallbacks>
): void {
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
        callbacks.current.onMounted(current, mountedWith);
      })();
    };
    const unmount = () => {
      current?.remove();
      current = null;
      callbacks.current.onUnmounted();
    };
    const observer = new IntersectionObserver(
      (entries) => {
        near = entries.at(-1)?.isIntersecting ?? near;
        window.clearTimeout(removeTimer);
        if (!near) {
          cancelIdle?.();
          cancelIdle = null;
          if (current)
            removeTimer = window.setTimeout(unmount, REMOVE_DELAY_MS);
        } else if (!current && !mounting && !cancelIdle) {
          preloadEngine();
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
  }, [wrapper, host, scene, enabled, latest, callbacks]);
}

/**
 * Mounts a Flutter view into [host] while [wrapper] is near the viewport
 * and keeps it in sync with [config]. Keeps the live view visible across
 * prop edits while coalescing rapid updates, and falls back to React for
 * theme/preset/locale switches or failed updates.
 */
export function useLivePart(
  wrapper: RefObject<HTMLElement | null>,
  host: RefObject<HTMLElement | null>,
  config: ViewConfig,
  enabled = true
): boolean {
  const [view, setView] = useState<LiveView | null>(null);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [shownAppearance, setShownAppearance] = useState<string | null>(null);
  const latest = useRef(config);
  const key = configKey(config);
  const appearance = appearanceKey(config);
  const [desiredAppearance, setDesiredAppearance] = useState(appearance);
  // Fall back until Flutter paints a new preset, theme, or locale.
  if (desiredAppearance !== appearance) {
    setDesiredAppearance(appearance);
    setShownAppearance(null);
    setShownKey(null);
  }

  const callbacks = useRef<ViewCallbacks>({
    onMounted: (next, mountedWith) => {
      setView(next);
      setShownKey(configKey(mountedWith));
      setShownAppearance(appearanceKey(mountedWith));
    },
    onUnmounted: () => {
      setView(null);
      setShownKey(null);
      setShownAppearance(null);
    },
    onApplied: (nextKey, nextAppearance) => {
      setShownKey(nextKey);
      setShownAppearance(nextAppearance);
    },
    onFailed: () => {
      setShownKey(null);
      setShownAppearance(null);
    },
  });

  useEffect(() => {
    latest.current = config;
  });

  useViewMount(wrapper, host, config.scene, enabled, latest, callbacks);
  useViewUpdates(view, key, shownKey, enabled, latest, callbacks);

  return enabled && view !== null && shownAppearance === appearance;
}
