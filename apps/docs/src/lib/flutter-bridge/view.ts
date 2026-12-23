import { err, ok } from '@/lib/helpers/result';
import type { Result } from '@/lib/types/result';
import { callMethod, loadEngine, type FlutterApp } from './engine';
import { keepEmptyViewOutOfTabOrder } from './tab-stop';
import {
  ViewConfigSchema,
  ViewPatchSchema,
  type ViewConfig,
  type ViewPatch,
} from './schema';

const READY_TIMEOUT_MS = 15_000;

/** One mounted Flutter view. */
export interface LiveView {
  /** Sends a validated patch; resolves once Flutter painted it. */
  update: (patch: ViewPatch) => Promise<void>;
  /** Removes the view from its host element. */
  remove: () => void;
}

function hasUpdate(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'update') === 'function'
  );
}

/** Wraps the Dart controller (`@JSExport` with one `update` method). */
function liveView(controller: unknown, remove: () => void): LiveView {
  return {
    update: async (patch) => {
      const parsed = ViewPatchSchema.safeParse(patch);
      if (!parsed.success) return;
      await callMethod(controller, 'update', [parsed.data]);
    },
    remove,
  };
}

function mountReadyView(
  app: FlutterApp,
  host: HTMLElement,
  config: ViewConfig,
  signal?: AbortSignal
): Promise<Result<LiveView>> {
  return new Promise((resolve) => {
    let settled = false;
    let viewId: number | null = null;
    let unwatch: (() => void) | undefined;
    const remove = () => {
      const id = viewId;
      viewId = null;
      unwatch?.();
      unwatch = undefined;
      if (id === null) return;
      try {
        app.removeView(id);
      } catch {
        console.warn('Flutter view removal failed');
      }
    };
    const timer = window.setTimeout(
      () => settle(err('the view did not report ready')),
      READY_TIMEOUT_MS
    );
    const settle = (result: Result<LiveView>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (!result.ok) remove();
      resolve(result);
    };
    const abort = () => settle(err('the view mount was cancelled'));
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener('abort', abort, { once: true });
    const onReady = (controller: unknown) => {
      // Store the ID before handling a callback made inside addView().
      queueMicrotask(() => {
        if (settled) return;
        try {
          if (!hasUpdate(controller)) {
            settle(err('the view sent no controller'));
            return;
          }
          unwatch = keepEmptyViewOutOfTabOrder(host);
          settle(ok(liveView(controller, remove)));
        } catch {
          settle(err('the Flutter view could not become ready'));
        }
      });
    };
    try {
      viewId = app.addView({
        hostElement: host,
        initialData: { config, onReady },
      });
      if (settled) remove();
    } catch {
      settle(err('the Flutter view could not be added'));
    }
  });
}

/**
 * Adds a Flutter view to [host] for [config]. Resolves once Dart has
 * painted the first frame and handed over its controller, so the caller
 * can swap the fallback for the live view without a blank frame.
 */
export async function mountView(
  host: HTMLElement,
  config: ViewConfig,
  signal?: AbortSignal
): Promise<Result<LiveView>> {
  const parsed = ViewConfigSchema.safeParse(config);
  if (!parsed.success) return err('invalid view config');
  if (signal?.aborted) return err('the view mount was cancelled');
  const engine = await loadEngine();
  if (!engine.ok) return engine;
  if (signal?.aborted) return err('the view mount was cancelled');
  return mountReadyView(engine.value, host, parsed.data, signal);
}
