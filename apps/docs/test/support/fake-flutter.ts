import { vi, type Mock } from 'vitest';

/** Options passed to `FakeFlutter.app.addView`. */
export interface AddViewOptions {
  hostElement?: HTMLElement;
  initialData: { onReady: (c: unknown) => void };
}

/** A stand-in for Flutter's loader, engine and multi-view app. */
export interface FakeFlutter {
  app: {
    addView: Mock<(options: AddViewOptions) => number>;
    removeView: Mock<(viewId: number) => unknown>;
  };
  controller: { update: ReturnType<typeof vi.fn> };
  engineConfig: Array<unknown>;
  initialData: Array<unknown>;
}

/** Options for [installFakeFlutter]. */
export interface InstallFakeFlutterOptions {
  ready?: boolean;
  reuseEngine?: boolean;
}

interface SavedIdleDescriptors {
  req: PropertyDescriptor | undefined;
  cancel: PropertyDescriptor | undefined;
}

let savedIdleDescriptors: SavedIdleDescriptors | null = null;
let sharedEngineState: FakeFlutter | null = null;
const sharedEngineConfig: Array<unknown> = [];

const sharedAppProxy = {
  addView(options: AddViewOptions): number {
    if (sharedEngineState === null) {
      throw new Error('No active FakeFlutter installed for reused engine');
    }
    return sharedEngineState.app.addView(options);
  },
  removeView(viewId: number): unknown {
    if (sharedEngineState === null) return undefined;
    return sharedEngineState.app.removeView(viewId);
  },
};

function stubIdleCallbacks(): void {
  if (typeof window === 'undefined') return;
  savedIdleDescriptors ??= {
    req: Object.getOwnPropertyDescriptor(window, 'requestIdleCallback'),
    cancel: Object.getOwnPropertyDescriptor(window, 'cancelIdleCallback'),
  };
  Object.defineProperty(window, 'requestIdleCallback', {
    configurable: true,
    writable: true,
    value: (cb: IdleRequestCallback) =>
      window.setTimeout(
        () => cb({ didTimeout: false, timeRemaining: () => 50 }),
        0
      ),
  });
  Object.defineProperty(window, 'cancelIdleCallback', {
    configurable: true,
    writable: true,
    value: (id: number) => window.clearTimeout(id),
  });
}

function restoreIdleCallbacks(): void {
  if (typeof window === 'undefined' || savedIdleDescriptors === null) return;
  const { req, cancel } = savedIdleDescriptors;
  if (req !== undefined) {
    Object.defineProperty(window, 'requestIdleCallback', req);
  } else {
    Reflect.deleteProperty(window, 'requestIdleCallback');
  }
  if (cancel !== undefined) {
    Object.defineProperty(window, 'cancelIdleCallback', cancel);
  } else {
    Reflect.deleteProperty(window, 'cancelIdleCallback');
  }
  savedIdleDescriptors = null;
}

/**
 * Installs `globalThis._flutter`, makes the bootstrap <script> "load", and
 * makes this browser look like Blink. Views report ready on the next tick
 * unless [ready] is false. When [reuseEngine] is true, installs a delegating
 * app proxy so a cached `loadEngine()` reuses one init per file while each
 * test gets fresh `nextId`, `app`, `controller` and `initialData`.
 */
export function installFakeFlutter({
  ready = true,
  reuseEngine = false,
}: InstallFakeFlutterOptions = {}): FakeFlutter {
  const fake: FakeFlutter = {
    app: {
      addView: vi.fn<(options: AddViewOptions) => number>(),
      removeView: vi.fn<(viewId: number) => unknown>(),
    },
    controller: { update: vi.fn(() => Promise.resolve()) },
    engineConfig: reuseEngine ? sharedEngineConfig : [],
    initialData: [],
  };
  let nextId = 1;
  fake.app.addView.mockImplementation((options: AddViewOptions) => {
    fake.initialData.push(options.initialData);
    if (ready) setTimeout(() => options.initialData.onReady(fake.controller));
    return nextId++;
  });
  if (reuseEngine) {
    sharedEngineState = fake;
  }
  Reflect.set(globalThis, '_flutter', {
    loader: {
      load: vi.fn(
        async (options: {
          onEntrypointLoaded: (initializer: unknown) => Promise<void>;
        }) => {
          await options.onEntrypointLoaded({
            initializeEngine: (config: unknown) => {
              fake.engineConfig.push(config);
              return Promise.resolve({
                runApp: () =>
                  Promise.resolve(reuseEngine ? sharedAppProxy : fake.app),
              });
            },
          });
        }
      ),
    },
  });
  stubIdleCallbacks();
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Google Inc.');
  vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
    for (const node of nodes) {
      if (node instanceof HTMLScriptElement) {
        setTimeout(() => node.dispatchEvent(new Event('load')));
      }
    }
  });
  return fake;
}

/** Removes what [installFakeFlutter] installed. */
export function removeFakeFlutter(): void {
  sharedEngineState = null;
  Reflect.deleteProperty(globalThis, '_flutter');
  restoreIdleCallbacks();
  vi.restoreAllMocks();
}
