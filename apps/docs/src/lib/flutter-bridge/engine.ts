import { err, ok } from '@/lib/helpers/result';
import type { Result } from '@/lib/types';
import { canRunFlutter } from './support';

/** Where `bun run flutter:build` puts the bridge bundle. */
const FLUTTER_BASE = '/flutter/';

const START_TIMEOUT_MS = 30_000;
const DEFAULT_CANVASKIT_BASE_URL = `${FLUTTER_BASE}canvaskit/`;
const MAIN_WASM_PATTERN = /^main\.dart(?:\.[0-9a-f]{8})?\.wasm$/;
const CANVASKIT_BASE_PATTERN = /^\/flutter\/canvaskit\/(?:[0-9a-f]{8}\/)?$/;

/**
 * Base loader config. Every URL is absolute so the bundle resolves the same on
 * any docs page; no Google CDN (the CSP allows only same-origin scripts and
 * fonts). `canvasKitBaseUrl` is resolved from `_flutter.buildConfig` when the
 * build emits a content-hashed `canvaskit/<hash8>/` directory. Skwasm runs
 * multi-threaded when the page is cross-origin isolated (production COOP/COEP)
 * and single-threaded otherwise.
 */
const BASE_CONFIG = {
  renderer: 'skwasm',
  assetBase: FLUTTER_BASE,
  entrypointBaseUrl: FLUTTER_BASE,
  canvasKitBaseUrl: DEFAULT_CANVASKIT_BASE_URL,
  fontFallbackBaseUrl: `${FLUTTER_BASE}fonts/`,
  suppressMultithreadingWarning: true,
} as const;

interface BuildHints {
  canvasKitBaseUrl: string;
  mainWasmPath: string | null;
}

/** The running multi-view app, as `engine.runApp()` returns it. */
export interface FlutterApp {
  addView: (options: {
    hostElement: HTMLElement;
    initialData: unknown;
  }) => number;
  removeView: (viewId: number) => unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Calls `target[name](...args)` when it is a function; else undefined. */
export function callMethod(
  target: unknown,
  name: string,
  args: unknown[]
): unknown {
  if (!isRecord(target)) return undefined;
  const method: unknown = target[name];
  return typeof method === 'function'
    ? Reflect.apply(method, target, args)
    : undefined;
}

function isFlutterApp(value: unknown): value is FlutterApp {
  return (
    isRecord(value) &&
    typeof value.addView === 'function' &&
    typeof value.removeView === 'function'
  );
}

function readBuildHints(): BuildHints {
  const flutterGlobal: unknown = Reflect.get(globalThis, '_flutter');
  const buildConfig: unknown = isRecord(flutterGlobal)
    ? flutterGlobal.buildConfig
    : undefined;
  if (!isRecord(buildConfig)) {
    return {
      canvasKitBaseUrl: DEFAULT_CANVASKIT_BASE_URL,
      mainWasmPath: null,
    };
  }
  const rawBase: unknown = buildConfig.canvasKitBaseUrl;
  const canvasKitBaseUrl =
    typeof rawBase === 'string' && CANVASKIT_BASE_PATTERN.test(rawBase)
      ? rawBase
      : DEFAULT_CANVASKIT_BASE_URL;
  let mainWasmPath: string | null = null;
  if (Array.isArray(buildConfig.builds)) {
    for (const candidate of buildConfig.builds) {
      if (!isRecord(candidate)) continue;
      if (
        candidate.compileTarget === 'dart2wasm' &&
        candidate.renderer === 'skwasm' &&
        typeof candidate.mainWasmPath === 'string' &&
        MAIN_WASM_PATTERN.test(candidate.mainWasmPath)
      ) {
        mainWasmPath = candidate.mainWasmPath;
        break;
      }
    }
  }
  return { canvasKitBaseUrl, mainWasmPath };
}

function loaderConfig(): {
  renderer: 'skwasm';
  assetBase: string;
  entrypointBaseUrl: string;
  canvasKitBaseUrl: string;
  fontFallbackBaseUrl: string;
  suppressMultithreadingWarning: true;
} {
  return {
    ...BASE_CONFIG,
    canvasKitBaseUrl: readBuildHints().canvasKitBaseUrl,
  };
}

/**
 * Matches `flutter_bootstrap.js`'s non-heavy skwasm selection so browsers that
 * fall back to `skwasm_heavy.wasm` never preload the unused `skwasm.wasm`.
 */
function canUseLightSkwasm(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof Reflect.get(globalThis, 'ImageDecoder') === 'undefined'
  ) {
    return false;
  }
  const isBlinkBrowser =
    navigator.vendor === 'Google Inc.' || navigator.userAgent.includes('Edg/');
  if (!isBlinkBrowser || typeof Intl === 'undefined') return false;
  return (
    typeof Reflect.get(Intl, 'v8BreakIterator') !== 'undefined' &&
    typeof Reflect.get(Intl, 'Segmenter') !== 'undefined'
  );
}

const preloadedHrefs = new Set<string>();

function appendWasmPreload(href: string): void {
  if (preloadedHrefs.has(href)) return;
  preloadedHrefs.add(href);
  const existing = [...document.head.querySelectorAll('link[rel="preload"]')];
  if (existing.some((el) => el.getAttribute('href') === href)) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.setAttribute('as', 'fetch');
  link.crossOrigin = 'anonymous';
  link.setAttribute('fetchpriority', 'low');
  link.href = href;
  document.head.append(link);
}

async function injectBootstrap(): Promise<Result<void>> {
  try {
    return await new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = `${FLUTTER_BASE}flutter_bootstrap.js`;
      script.async = true;
      script.addEventListener('load', () => resolve(ok(undefined)), {
        once: true,
      });
      script.addEventListener(
        'error',
        () => resolve(err('flutter_bootstrap.js failed to load')),
        { once: true }
      );
      document.head.append(script);
    });
  } catch {
    return err('flutter_bootstrap.js could not be attached');
  }
}

let bootstrap: Promise<Result<void>> | null = null;

function ensureBootstrap(): Promise<Result<void>> {
  bootstrap ??= injectBootstrap();
  return bootstrap;
}

/** Starts the engine through Flutter's loader; resolves with the app. */
function runLoader(): Promise<Result<FlutterApp>> {
  const config = loaderConfig();
  return new Promise((resolve) => {
    let settled = false;
    let initializing = false;
    const timer = window.setTimeout(
      () => settle(err('Flutter did not start in time')),
      START_TIMEOUT_MS
    );
    const settle = (result: Result<FlutterApp>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    async function onEntrypointLoaded(initializer: unknown) {
      if (settled || initializing) return;
      initializing = true;
      try {
        const engine = await callMethod(initializer, 'initializeEngine', [
          { ...config, multiViewEnabled: true },
        ]);
        if (settled) return;
        const app = await callMethod(engine, 'runApp', []);
        settle(isFlutterApp(app) ? ok(app) : err('no multi-view app'));
      } catch {
        settle(err('the Flutter engine failed to start'));
      }
    }
    try {
      // flutter_bootstrap.js defines `_flutter` (Flutter's own global).
      const flutterGlobal: unknown = Reflect.get(globalThis, '_flutter');
      const loader = isRecord(flutterGlobal) ? flutterGlobal.loader : undefined;
      const started = callMethod(loader, 'load', [
        { config, onEntrypointLoaded },
      ]);
      if (!(started instanceof Promise)) settle(err('no Flutter loader'));
      else void started.catch(() => settle(err('the Flutter loader failed')));
    } catch {
      settle(err('the Flutter loader failed'));
    }
  });
}

let preloadStarted = false;

/**
 * Loads `flutter_bootstrap.js` once and inserts low-priority preload hints for
 * the validated Wasm files when the browser can run the bridge bundle. Safe to
 * call repeatedly: shares one bootstrap promise with [loadEngine] and never
 * initializes the Flutter engine or mounts views.
 */
export function preloadEngine(): void {
  if (preloadStarted || !canRunFlutter()) return;
  preloadStarted = true;
  void (async () => {
    const script = await ensureBootstrap();
    if (!script.ok || engine !== null) return;
    try {
      const { canvasKitBaseUrl, mainWasmPath } = readBuildHints();
      if (mainWasmPath) appendWasmPreload(`${FLUTTER_BASE}${mainWasmPath}`);
      if (canUseLightSkwasm()) {
        appendWasmPreload(`${canvasKitBaseUrl}skwasm.wasm`);
      }
    } catch {
      // Preload hints are best-effort; skip safely so loadEngine still handles fallback.
    }
  })();
}

let engine: Promise<Result<FlutterApp>> | null = null;

/**
 * The bridge engine, started once per page load. A failure is kept: the
 * page stays on its React fallbacks instead of retrying.
 */
export function loadEngine(): Promise<Result<FlutterApp>> {
  engine ??= (async () => {
    if (!canRunFlutter()) return err('this browser cannot run the bundle');
    const script = await ensureBootstrap();
    return script.ok ? runLoader() : script;
  })();
  return engine;
}
