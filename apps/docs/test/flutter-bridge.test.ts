import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import {
  ViewConfigSchema,
  ViewPatchSchema,
  isSafeText,
  type ViewConfig,
} from '@/lib/flutter-bridge/schema';
import { isBlink, supportsDart2Wasm } from '@/lib/flutter-bridge/support';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

const strings = Object.fromEntries(
  Object.entries(getKitDictionary('en')).map(([key, value]) => [
    key,
    typeof value === 'string' ? value : [...value],
  ])
);

const config: ViewConfig = {
  scene: 'button',
  preset: 'default',
  theme: 'light',
  locale: 'en',
  strings,
};

describe('schema', () => {
  it('accepts the kit dictionary as copy', () => {
    expect(ViewConfigSchema.safeParse(config).success).toBe(true);
    const id = { ...config, locale: 'id' };
    expect(ViewConfigSchema.safeParse(id).success).toBe(true);
    const cn = { ...config, locale: 'cn' };
    expect(ViewConfigSchema.safeParse(cn).success).toBe(true);
    for (const scene of [
      'tabs',
      'bottom-nav',
      'sidebar',
      'scroll-area',
      'time-picker',
    ]) {
      expect(ViewConfigSchema.safeParse({ ...config, scene }).success).toBe(
        true
      );
    }
  });

  it('rejects unknown scenes, presets, themes and locales', () => {
    for (const bad of [
      { scene: 'not-a-part' },
      { preset: 'material' },
      { theme: 'sepia' },
      { locale: 'fr' },
    ]) {
      expect(ViewConfigSchema.safeParse({ ...config, ...bad }).success).toBe(
        false
      );
    }
  });

  it('rejects control, bidi and zero-width characters', () => {
    for (const code of [0x0a, 0x7f, 0x200b, 0x202e, 0x2066, 0xfeff]) {
      const text = `a${String.fromCodePoint(code)}b`;
      expect(isSafeText(text)).toBe(false);
      const patch = { strings: { saveChanges: text } };
      expect(ViewPatchSchema.safeParse(patch).success).toBe(false);
    }
    expect(isSafeText('Simpan perubahan')).toBe(true);
    expect(isSafeText('\u4fdd\u5b58\u66f4\u6539')).toBe(true);
  });

  it('limits props to booleans, finite numbers and short printable ASCII', () => {
    const ok = { props: { loading: true, size: 2, label: 'Pay now' } };
    expect(ViewPatchSchema.safeParse(ok).success).toBe(true);
    for (const props of [
      { label: 'x'.repeat(41) },
      { label: `caf${String.fromCodePoint(0xe9)}` },
      { size: Number.NaN },
      { 'bad key': true },
    ]) {
      expect(ViewPatchSchema.safeParse({ props }).success).toBe(false);
    }
  });

  it('never lets a patch change the scene', () => {
    const parsed = ViewPatchSchema.safeParse({ scene: 'card', theme: 'dark' });
    expect(parsed.success && 'scene' in parsed.data).toBe(false);
  });
});

describe('support', () => {
  it('detects Blink like the Flutter loader', () => {
    expect(isBlink('Google Inc.', 'Mozilla/5.0 Chrome/140')).toBe(true);
    expect(isBlink('', 'Mozilla/5.0 Edg/140')).toBe(true);
    expect(isBlink('Apple Computer, Inc.', 'Safari')).toBe(false);
    expect(isBlink('', 'Firefox/140')).toBe(false);
  });

  it('requires all 4 Flutter 3.50 Wasm probes (gc, simd, !js-string, try_table)', () => {
    const valid = (
      bytes: Uint8Array<ArrayBuffer>,
      options?: WebAssembly.WebAssemblyCompileOptions
    ) => {
      if (options?.builtins?.includes('js-string')) return false;
      return bytes.length > 0;
    };
    expect(supportsDart2Wasm(valid)).toBe(true);

    // 1) Missing WasmGC (15 bytes)
    expect(
      supportsDart2Wasm((bytes, options) =>
        bytes.length === 15 ? false : valid(bytes, options)
      )
    ).toBe(false);

    // 2) Missing Wasm SIMD (31 bytes)
    expect(
      supportsDart2Wasm((bytes, options) =>
        bytes.length === 31 ? false : valid(bytes, options)
      )
    ).toBe(false);

    // 3) Missing JS String Builtins support (validator returns true -> legacy)
    expect(
      supportsDart2Wasm((bytes, options) =>
        options?.builtins?.includes('js-string') ? true : valid(bytes, options)
      )
    ).toBe(false);

    // 4) Missing try_table (33 bytes)
    expect(
      supportsDart2Wasm((bytes, options) =>
        bytes.length === 33 ? false : valid(bytes, options)
      )
    ).toBe(false);

    // 5) Throwing validator
    expect(
      supportsDart2Wasm(() => {
        throw new Error('no wasm');
      })
    ).toBe(false);
  });
});

function resetEngineBetweenTests() {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    removeFakeFlutter();
    vi.useRealTimers();
  });
}

describe('Flutter engine startup', () => {
  resetEngineBetweenTests();

  it('starts one multi-view skwasm engine with same-origin URLs', async () => {
    const fake = installFakeFlutter();
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    const [first, second] = await Promise.all([loadEngine(), loadEngine()]);
    expect(first.ok && second.ok).toBe(true);
    expect(fake.engineConfig).toEqual([
      expect.objectContaining({
        multiViewEnabled: true,
        renderer: 'skwasm',
        assetBase: '/flutter/',
        canvasKitBaseUrl: '/flutter/canvaskit/',
        fontFallbackBaseUrl: '/flutter/fonts/',
      }),
    ]);
  });

  it('fails without a loader and never retries', async () => {
    installFakeFlutter();
    Reflect.deleteProperty(globalThis, '_flutter');
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    const result = await loadEngine();
    expect(result.ok).toBe(false);
    expect(await loadEngine()).toBe(result);
  });

  it('skips browsers that are not Blink', async () => {
    installFakeFlutter();
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(
      'Apple Computer, Inc.'
    );
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    expect((await loadEngine()).ok).toBe(false);
    expect(document.head.append).not.toHaveBeenCalled();
  });
});

function captureHeadAppends(): Array<Element> {
  const appended: Array<Element> = [];
  vi.mocked(document.head.append).mockImplementation((...nodes) => {
    for (const node of nodes) {
      if (node instanceof Element) appended.push(node);
      if (node instanceof HTMLScriptElement) {
        setTimeout(() => node.dispatchEvent(new Event('load')));
      }
    }
  });
  return appended;
}

describe('Flutter engine preload (supported)', () => {
  resetEngineBetweenTests();

  it('preloads validated wasm hints once and shares bootstrap with loadEngine', async () => {
    const fake = installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      ...Reflect.get(globalThis, '_flutter'),
      buildConfig: {
        canvasKitBaseUrl: '/flutter/canvaskit/a1b2c3d4/',
        builds: [
          {
            compileTarget: 'dart2wasm',
            renderer: 'skwasm',
            mainWasmPath: 'main.dart.19a4ccc8.wasm',
          },
        ],
      },
    });
    vi.stubGlobal('ImageDecoder', function ImageDecoderStub() {});
    vi.stubGlobal('Intl', {
      ...Intl,
      v8BreakIterator: function BreakIteratorStub() {},
      Segmenter: function SegmenterStub() {},
    });
    const appended = captureHeadAppends();
    try {
      const { preloadEngine, loadEngine } =
        await import('@/lib/flutter-bridge/engine');
      preloadEngine();
      preloadEngine();
      await vi.waitFor(() => {
        expect(appended.filter((el) => el.tagName === 'LINK')).toHaveLength(2);
      });
      expect(appended.filter((el) => el.tagName === 'SCRIPT')).toHaveLength(1);
      const links = appended.filter((el) => el.tagName === 'LINK');
      expect(links.map((el) => el.getAttribute('href'))).toEqual([
        '/flutter/main.dart.19a4ccc8.wasm',
        '/flutter/canvaskit/a1b2c3d4/skwasm.wasm',
      ]);
      for (const link of links) {
        expect(link.getAttribute('rel')).toBe('preload');
        expect(link.getAttribute('as')).toBe('fetch');
        expect(link.getAttribute('crossorigin')).toBe('anonymous');
        expect(link.getAttribute('fetchpriority')).toBe('low');
      }
      expect((await loadEngine()).ok).toBe(true);
      expect(appended.filter((el) => el.tagName === 'SCRIPT')).toHaveLength(1);
      expect(fake.engineConfig).toEqual([
        expect.objectContaining({
          canvasKitBaseUrl: '/flutter/canvaskit/a1b2c3d4/',
        }),
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

function stubLightSkwasmGlobals(): void {
  vi.stubGlobal('ImageDecoder', function ImageDecoderStub() {});
  vi.stubGlobal('Intl', {
    ...Intl,
    v8BreakIterator: function BreakIteratorStub() {},
    Segmenter: function SegmenterStub() {},
  });
}

describe('Flutter engine preload (fallback guards)', () => {
  resetEngineBetweenTests();

  it('preloads main.dart.wasm while skipping skwasm.wasm when ImageDecoder is missing', async () => {
    installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      ...Reflect.get(globalThis, '_flutter'),
      buildConfig: {
        canvasKitBaseUrl: '/flutter/canvaskit/a1b2c3d4/',
        builds: [
          {
            compileTarget: 'dart2wasm',
            renderer: 'skwasm',
            mainWasmPath: 'main.dart.19a4ccc8.wasm',
          },
        ],
      },
    });
    vi.stubGlobal('ImageDecoder', undefined);
    const appended = captureHeadAppends();
    try {
      const { preloadEngine } = await import('@/lib/flutter-bridge/engine');
      preloadEngine();
      await vi.waitFor(() => {
        expect(appended.filter((el) => el.tagName === 'LINK')).toHaveLength(1);
      });
      expect(
        appended
          .filter((el) => el.tagName === 'LINK')
          .map((el) => el.getAttribute('href'))
      ).toEqual(['/flutter/main.dart.19a4ccc8.wasm']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects invalid buildConfig paths and defaults canvasKitBaseUrl', async () => {
    const fake = installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      ...Reflect.get(globalThis, '_flutter'),
      buildConfig: {
        canvasKitBaseUrl: 'https://evil.example/canvaskit/',
        builds: [
          {
            compileTarget: 'dart2wasm',
            renderer: 'skwasm',
            mainWasmPath: '../evil.wasm',
          },
        ],
      },
    });
    stubLightSkwasmGlobals();
    const appended = captureHeadAppends();
    try {
      const { preloadEngine, loadEngine } =
        await import('@/lib/flutter-bridge/engine');
      preloadEngine();
      // Wait for preloadEngine's bootstrap promise to settle while engine is
      // still null so invalid mainWasmPath/canvasKitBaseUrl rejection runs.
      await vi.waitFor(() => {
        expect(appended.filter((el) => el.tagName === 'LINK')).toHaveLength(1);
      });
      expect(
        appended
          .filter((el) => el.tagName === 'LINK')
          .map((el) => el.getAttribute('href'))
      ).toEqual(['/flutter/canvaskit/skwasm.wasm']);
      expect((await loadEngine()).ok).toBe(true);
      expect(appended.filter((el) => el.tagName === 'SCRIPT')).toHaveLength(1);
      expect(fake.engineConfig).toEqual([
        expect.objectContaining({
          canvasKitBaseUrl: '/flutter/canvaskit/',
        }),
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Flutter engine preload (error and dedupe)', () => {
  resetEngineBetweenTests();

  it('skips preload hints when flutter_bootstrap.js fails to load', async () => {
    installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      ...Reflect.get(globalThis, '_flutter'),
      buildConfig: {
        canvasKitBaseUrl: '/flutter/canvaskit/a1b2c3d4/',
        builds: [
          {
            compileTarget: 'dart2wasm',
            renderer: 'skwasm',
            mainWasmPath: 'main.dart.19a4ccc8.wasm',
          },
        ],
      },
    });
    stubLightSkwasmGlobals();
    const appended: Array<Element> = [];
    vi.mocked(document.head.append).mockImplementation((...nodes) => {
      for (const node of nodes) {
        if (node instanceof Element) appended.push(node);
        if (node instanceof HTMLScriptElement) {
          setTimeout(() => node.dispatchEvent(new Event('error')));
        }
      }
    });
    try {
      const { preloadEngine, loadEngine } =
        await import('@/lib/flutter-bridge/engine');
      preloadEngine();
      const result = await loadEngine();
      expect(result).toEqual({
        ok: false,
        error: 'flutter_bootstrap.js failed to load',
      });
      expect(appended.filter((el) => el.tagName === 'LINK')).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('does not append a duplicate preload link already present in document.head', async () => {
    installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      ...Reflect.get(globalThis, '_flutter'),
      buildConfig: {
        canvasKitBaseUrl: '/flutter/canvaskit/a1b2c3d4/',
        builds: [
          {
            compileTarget: 'dart2wasm',
            renderer: 'skwasm',
            mainWasmPath: 'main.dart.19a4ccc8.wasm',
          },
        ],
      },
    });
    stubLightSkwasmGlobals();
    const existing = document.createElement('link');
    existing.rel = 'preload';
    existing.setAttribute('href', '/flutter/main.dart.19a4ccc8.wasm');
    document.head.appendChild(existing);
    const appended = captureHeadAppends();
    try {
      const { preloadEngine } = await import('@/lib/flutter-bridge/engine');
      preloadEngine();
      await vi.waitFor(() => {
        expect(appended.filter((el) => el.tagName === 'LINK')).toHaveLength(1);
      });
      expect(
        appended
          .filter((el) => el.tagName === 'LINK')
          .map((el) => el.getAttribute('href'))
      ).toEqual(['/flutter/canvaskit/a1b2c3d4/skwasm.wasm']);
    } finally {
      existing.remove();
      vi.unstubAllGlobals();
    }
  });
});

describe('Flutter engine startup failures', () => {
  resetEngineBetweenTests();

  it('returns a cached failure if the bootstrap script cannot be attached', async () => {
    const fake = installFakeFlutter();
    vi.mocked(document.head.append).mockImplementation(() => {
      throw new Error('fixture: bootstrap insertion failed');
    });
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    const first = loadEngine();
    await expect(first).resolves.toMatchObject({ ok: false });
    expect(loadEngine()).toBe(first);
    expect(fake.engineConfig).toHaveLength(0);
  });

  it('clears the startup timer if the loader throws synchronously', async () => {
    vi.useFakeTimers();
    installFakeFlutter();
    Reflect.set(globalThis, '_flutter', {
      loader: {
        load() {
          throw new Error('fixture: loader failed');
        },
      },
    });
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    const first = loadEngine();
    const outcome = Promise.allSettled([first]);
    await vi.advanceTimersByTimeAsync(0);
    expect(await outcome).toMatchObject([
      { status: 'fulfilled', value: { ok: false } },
    ]);
    expect(loadEngine()).toBe(first);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores a loader callback that arrives after the startup deadline', async () => {
    vi.useFakeTimers();
    installFakeFlutter();
    let reportEntrypoint: (initializer: unknown) => Promise<void> = async () =>
      undefined;
    Reflect.set(globalThis, '_flutter', {
      loader: {
        load(options: {
          onEntrypointLoaded: (initializer: unknown) => Promise<void>;
        }) {
          reportEntrypoint = options.onEntrypointLoaded;
          return Promise.resolve();
        },
      },
    });
    const { loadEngine } = await import('@/lib/flutter-bridge/engine');
    const outcome = loadEngine();
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(outcome).resolves.toEqual({
      ok: false,
      error: 'Flutter did not start in time',
    });
    const initializeEngine = vi.fn();
    await reportEntrypoint({ initializeEngine });
    expect(initializeEngine).not.toHaveBeenCalled();
  });
});

describe('Flutter mount cancellation', () => {
  resetEngineBetweenTests();

  it('does not allocate a view after its pending engine request is cancelled', async () => {
    const fake = installFakeFlutter();
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const controller = new AbortController();
    const result = mountView(
      document.createElement('div'),
      config,
      controller.signal
    );
    controller.abort();
    await expect(result).resolves.toMatchObject({ ok: false });
    expect(fake.app.addView).not.toHaveBeenCalled();
  });
});

describe('Flutter view mount', () => {
  resetEngineBetweenTests();

  it('mounts a view and sends only validated patches', async () => {
    const fake = installFakeFlutter();
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const host = document.createElement('div');
    const result = await mountView(host, config);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(fake.initialData[0]).toMatchObject({ config });
    await result.value.update({ theme: 'dark' });
    expect(fake.controller.update).toHaveBeenCalledWith({ theme: 'dark' });
    await result.value.update({ strings: { saveChanges: 'a\nb' } });
    expect(fake.controller.update).toHaveBeenCalledTimes(1);
    result.value.remove();
    expect(fake.app.removeView).toHaveBeenCalledWith(1);
  });

  it('rejects an invalid config before loading anything', async () => {
    installFakeFlutter();
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const bad = { ...config, locale: 'fr' } as unknown as ViewConfig;
    const result = await mountView(document.createElement('div'), bad);
    expect(result.ok).toBe(false);
    expect(document.head.append).not.toHaveBeenCalled();
  });

  it('removes a view whose controller is not a controller', async () => {
    const fake = installFakeFlutter({ ready: false });
    fake.app.addView.mockImplementation(
      (options: { initialData: { onReady: (c: unknown) => void } }) => {
        setTimeout(() => options.initialData.onReady({}));
        return 7;
      }
    );
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const result = await mountView(document.createElement('div'), config);
    expect(result.ok).toBe(false);
    expect(fake.app.removeView).toHaveBeenCalledWith(7);
  });

  it('returns a failed Result for one view without delaying a sibling view', async () => {
    vi.useFakeTimers();
    const fake = installFakeFlutter();
    fake.app.addView.mockImplementationOnce(() => {
      throw new Error('fixture: addView failed');
    });
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const failed = mountView(document.createElement('div'), config);
    const sibling = mountView(document.createElement('div'), config);
    const outcomes = Promise.allSettled([failed, sibling]);
    await vi.advanceTimersByTimeAsync(1);
    expect(await outcomes).toMatchObject([
      { status: 'fulfilled', value: { ok: false } },
      { status: 'fulfilled', value: { ok: true } },
    ]);
    expect(vi.getTimerCount()).toBe(0);
    const live = await sibling;
    if (live.ok) live.value.remove();
    expect(fake.app.removeView.mock.calls).toEqual([[1]]);
  });

  it('can remove a view whose invalid controller arrived synchronously', async () => {
    const fake = installFakeFlutter({ ready: false });
    fake.app.addView.mockImplementation(
      (options: { initialData: { onReady: (c: unknown) => void } }) => {
        options.initialData.onReady({});
        return 7;
      }
    );
    const { mountView } = await import('@/lib/flutter-bridge/view');
    await expect(
      mountView(document.createElement('div'), config)
    ).resolves.toMatchObject({ ok: false });
    expect(fake.app.removeView.mock.calls).toEqual([[7]]);
  });
});

describe('Flutter view cleanup', () => {
  resetEngineBetweenTests();

  it('ignores a ready callback received after the view timed out', async () => {
    vi.useFakeTimers();
    const fake = installFakeFlutter({ ready: false });
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    let ready: (controller: unknown) => void = () => undefined;
    fake.app.addView.mockImplementation(
      (options: { initialData: { onReady: (c: unknown) => void } }) => {
        ready = options.initialData.onReady;
        return 7;
      }
    );
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const result = mountView(document.createElement('div'), config);
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toEqual({
      ok: false,
      error: 'the view did not report ready',
    });
    ready(fake.controller);
    await Promise.resolve();
    expect(observe).not.toHaveBeenCalled();
    expect(fake.app.removeView.mock.calls).toEqual([[7]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('watches a view once and reports a failed removal without retrying it', async () => {
    const fake = installFakeFlutter({ ready: false });
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fake.app.addView.mockImplementation(
      (options: { initialData: { onReady: (c: unknown) => void } }) => {
        options.initialData.onReady(fake.controller);
        options.initialData.onReady(fake.controller);
        return 7;
      }
    );
    fake.app.removeView.mockImplementation(() => {
      throw new Error('fixture: removal failed');
    });
    const { mountView } = await import('@/lib/flutter-bridge/view');
    const result = await mountView(document.createElement('div'), config);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected a live view');
    result.value.remove();
    result.value.remove();
    expect(observe).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(fake.app.removeView.mock.calls).toEqual([[7]]);
    expect(warn).toHaveBeenCalledExactlyOnceWith('Flutter view removal failed');
  });
});
