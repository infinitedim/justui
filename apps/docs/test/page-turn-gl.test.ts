import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setup, toRgb } from '@/lib/page-turn/gl-program';
import { glTurn } from '@/lib/page-turn/gl-turn';
import { pageTurn, warmPageTurn } from '@/lib/page-turn/index';
import { rasterize, type Raster } from '@/lib/page-turn/raster';
import { FRAGMENT_SHADER, VERTEX_SHADER } from '@/lib/page-turn/shader';
import {
  SWITCHING,
  detachClone,
  easeInOutCubic,
  emptyBox,
  isOffscreen,
  nextPaint,
  overlayDiv,
  turnState,
  wait,
} from '@/lib/page-turn/shared';

const mockInlinedFontCss = vi.hoisted(() => vi.fn<() => Promise<string>>());
const mockStripTurn = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock('@/lib/page-turn/fonts', () => ({
  inlinedFontCss: mockInlinedFontCss,
}));

vi.mock('@/lib/page-turn/strip-turn', () => ({
  stripTurn: mockStripTurn,
}));

interface FakeGl {
  context: WebGLRenderingContext;
  loseContext: ReturnType<typeof vi.fn>;
  uniform1f: ReturnType<typeof vi.fn>;
  drawArrays: ReturnType<typeof vi.fn>;
}

function createFakeGl(overrides?: {
  program?: object | null;
  shader?: object | null;
  compileOk?: boolean;
  linkOk?: boolean;
}): FakeGl {
  const loseContext = vi.fn();
  const uniform1f = vi.fn();
  const drawArrays = vi.fn();
  const compileOk = overrides?.compileOk ?? true;
  const linkOk = overrides?.linkOk ?? true;
  const context = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    FLOAT: 7,
    TEXTURE0: 8,
    TEXTURE1: 9,
    TEXTURE_2D: 10,
    TEXTURE_MIN_FILTER: 11,
    TEXTURE_MAG_FILTER: 12,
    TEXTURE_WRAP_S: 13,
    TEXTURE_WRAP_T: 14,
    LINEAR: 15,
    CLAMP_TO_EDGE: 16,
    RGBA: 17,
    UNSIGNED_BYTE: 18,
    TRIANGLES: 19,
    createProgram: vi.fn(() =>
      overrides && 'program' in overrides ? overrides.program : {}
    ),
    createShader: vi.fn(() =>
      overrides && 'shader' in overrides ? overrides.shader : {}
    ),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => compileOk),
    getShaderInfoLog: vi.fn(() => 'compile failed'),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => linkOk),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    activeTexture: vi.fn(),
    createTexture: vi.fn(() => ({})),
    bindTexture: vi.fn(),
    texParameteri: vi.fn(),
    texImage2D: vi.fn(),
    getUniformLocation: vi.fn((_p: unknown, name: string) => ({ name })),
    uniform1i: vi.fn(),
    uniform1f,
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    viewport: vi.fn(),
    drawArrays,
    getExtension: vi.fn(() => ({ loseContext })),
  } as unknown as WebGLRenderingContext;
  return { context, loseContext, uniform1f, drawArrays };
}

function makeRaster(width = 800, height = 600, dpr = 1): Raster {
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  return { canvas, width, height, dpr };
}

function mockCanvas2d(fillReturn = '#102030') {
  const ctx = {
    fillStyle: fillReturn,
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
  };
  return vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation((kind: string) => {
      if (kind === '2d') return ctx as unknown as CanvasRenderingContext2D;
      return null;
    });
}

function mockRafClock() {
  let time = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    time += 700;
    return window.setTimeout(() => cb(time), 0);
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    window.clearTimeout(id);
  });
}

beforeEach(() => {
  mockInlinedFontCss.mockReset().mockResolvedValue('');
  mockStripTurn.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  turnState.finish?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('page-turn shader and shared helpers', () => {
  it('defines vertex and fragment shaders with required uniforms', () => {
    expect(VERTEX_SHADER).toContain('gl_Position');
    for (const uniform of [
      'uTex',
      'uBg',
      'uRes',
      'uA',
      'uD',
      'uPaper',
      'uHasBg',
      'uDpr',
      'uSign',
      'uR',
      'uShadow',
      'uEdge',
      'uSpec',
      'uInk',
    ]) {
      expect(FRAGMENT_SHADER).toContain(uniform);
    }
  });

  it('computes easing, overlay styles, timers, and offscreen bounds', async () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(0.75)).toBeCloseTo(0.9375);
    expect(easeInOutCubic(1)).toBe(1);

    const div = overlayDiv('position:fixed;inset:0;');
    expect(div.style.position).toBe('fixed');

    await wait(1);
    mockRafClock();
    await nextPaint();

    const box = document.createElement('div');
    box.textContent = 'child';
    emptyBox(box, new DOMRect(0, 0, 120, 40));
    expect(box.children).toHaveLength(0);
    expect(box.style.width).toBe('120px');
    expect(box.style.height).toBe('40px');

    expect(isOffscreen(new DOMRect(0, 900, 100, 50), 600)).toBe(true);
    expect(isOffscreen(new DOMRect(0, -200, 100, 50), 600)).toBe(true);
    expect(isOffscreen(new DOMRect(0, 100, 100, 50), 600)).toBe(false);
    expect(isOffscreen(new DOMRect(0, 900, 0, 0), 600)).toBe(false);
  });

  it('strips names from cloned form controls only', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<input name="a" /><select name="b"></select><textarea name="c"></textarea><button name="d"></button><meta name="e" />';
    detachClone(root);
    expect(root.querySelector('input')?.hasAttribute('name')).toBe(false);
    expect(root.querySelector('select')?.hasAttribute('name')).toBe(false);
    expect(root.querySelector('textarea')?.hasAttribute('name')).toBe(false);
    expect(root.querySelector('button')?.hasAttribute('name')).toBe(false);
    expect(root.querySelector('meta')?.getAttribute('name')).toBe('e');
  });
});

describe('page-turn WebGL program and turn playback', () => {
  it('converts colors with toRgb and falls back to white when unavailable', () => {
    const spy = mockCanvas2d('#ff8000');
    expect(toRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
    spy.mockRestore();

    const nonHex = mockCanvas2d('rgb(1, 2, 3)');
    expect(toRgb('rgb(1, 2, 3)')).toEqual([1, 1, 1]);
    nonHex.mockRestore();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(toRgb('#000000')).toEqual([1, 1, 1]);
  });

  it('sets up shaders, textures, and uniform lookups and reports errors', () => {
    const fake = createFakeGl();
    const lookup = setup(fake.context, makeRaster(), makeRaster());
    expect(lookup('uTex')).toEqual({ name: 'uTex' });
    expect(lookup('uBg')).toEqual({ name: 'uBg' });

    const missingProgram = createFakeGl({ program: null });
    expect(() => setup(missingProgram.context, makeRaster(), null)).toThrow(
      'program'
    );

    const missingShader = createFakeGl({ shader: null });
    expect(() => setup(missingShader.context, makeRaster(), null)).toThrow(
      'shader'
    );

    const badCompile = createFakeGl({ compileOk: false });
    expect(() => setup(badCompile.context, makeRaster(), null)).toThrow(
      'compile failed'
    );

    const badLink = createFakeGl({ linkOk: false });
    expect(() => setup(badLink.context, makeRaster(), null)).toThrow('link');
  });

  it('throws without WebGL and runs forward and reverse turns cleanly', async () => {
    const noGl = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null);
    expect(() =>
      glTurn(
        { paper: '#fff', dark: false, underDark: true, dir: 1 },
        makeRaster(),
        vi.fn()
      )
    ).toThrow('no webgl');
    noGl.mockRestore();

    const fake = createFakeGl();
    const ctx2d = {
      fillStyle: '#112233',
      fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (kind: string) => (kind === 'webgl' ? fake.context : ctx2d)
    );
    mockRafClock();

    const commit = vi.fn();
    const onShown = vi.fn();
    await glTurn(
      {
        paper: '#112233',
        dark: true,
        underDark: false,
        dir: -1,
        duration: 100,
        onShown,
      },
      makeRaster(),
      commit,
      makeRaster()
    );
    expect(onShown).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(fake.drawArrays).toHaveBeenCalled();
    expect(fake.loseContext).toHaveBeenCalledTimes(1);
    expect(document.documentElement.hasAttribute(SWITCHING)).toBe(false);
    expect(turnState.finish).toBeNull();
  });
});

describe('page-turn rasterize', () => {
  it('rasterizes root clones and rejects on missing 2d context or timeout', async () => {
    mockRafClock();
    const decodeSpy = vi.fn(() => Promise.resolve());
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        decode = decodeSpy;
      }
    );
    const root = document.createElement('div');
    root.id = 'page-root';
    root.innerHTML =
      '<div data-raster-sticky="1">sticky</div><input value="hi" /><textarea>body</textarea><div class="off"></div><div data-live-part="1" data-state="live"><div data-live-host="1"><span>x</span></div></div>';
    const input = root.querySelector('input');
    if (input) input.checked = true;
    const off = root.querySelector('.off');
    if (off) {
      vi.spyOn(off, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 2000, 100, 100)
      );
    }
    document.body.append(root);

    const sheet = document.createElement('style');
    sheet.textContent =
      '@import url("https://example.com/a.css"); @font-face { font-family: x; } .demo { color: black; }';
    document.head.append(sheet);

    const ctxSpy = mockCanvas2d('#fafafa');
    const result = await rasterize(root, '#fafafa');
    expect(result.canvas.width).toBe(window.innerWidth);
    expect(result.canvas.height).toBe(window.innerHeight);
    expect(decodeSpy).toHaveBeenCalledTimes(1);
    ctxSpy.mockRestore();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await expect(rasterize(root, '#fafafa')).rejects.toThrow('no 2d context');

    vi.useFakeTimers();
    mockInlinedFontCss.mockReturnValue(new Promise(() => {}));
    const pendingRaster = rasterize(root, '#fafafa');
    const assertion = expect(pendingRaster).rejects.toThrow('fonts not ready');
    await vi.advanceTimersByTimeAsync(750);
    await assertion;
    vi.useRealTimers();
    sheet.remove();
  });
});

describe('page-turn orchestration', () => {
  it('handles reduced motion, forward curl, WebGL fallback, reverse turns, and warm-up', async () => {
    mockRafClock();
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        decode = () => Promise.resolve();
      }
    );
    const root = document.createElement('div');
    document.body.append(root);
    const commit = vi.fn(() => Promise.resolve());
    const base = {
      root,
      paper: '#ffffff',
      paperNext: '#111111',
      dark: false,
      dir: 1 as const,
      reverse: false,
      reduced: false,
      commit,
      duration: 100,
    };

    await pageTurn({ ...base, reduced: true });
    expect(mockStripTurn).toHaveBeenCalledTimes(1);

    // Forward curl with WebGL available
    const fake = createFakeGl();
    const ctx2d = {
      fillStyle: '#ffffff',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (kind: string) => (kind === 'webgl' ? fake.context : ctx2d)
    );
    await pageTurn(base);
    expect(commit).toHaveBeenCalledTimes(1);

    // Forward curl falls back to stripTurn when WebGL is missing
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (kind: string) => (kind === '2d' ? ctx2d : null)
    );
    await pageTurn(base);
    expect(mockStripTurn).toHaveBeenCalledTimes(2);

    // Forward curl falls back to stripTurn when rasterize fails
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await pageTurn(base);
    expect(mockStripTurn).toHaveBeenCalledTimes(3);

    // Reverse turn succeeds and ignores concurrent switch while pending
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (kind: string) => (kind === 'webgl' ? fake.context : ctx2d)
    );
    const first = pageTurn({ ...base, reverse: true, dark: true });
    const second = pageTurn({ ...base, reverse: true, dark: true });
    expect(second).toBe(first);
    await first;
    expect(commit).toHaveBeenCalledTimes(2);

    // Reverse turn before commit falls back to stripTurn
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await pageTurn({ ...base, reverse: true, dark: true });
    expect(mockStripTurn).toHaveBeenCalledTimes(4);

    // Forward turn can be finished early via turnState.finish
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (kind: string) => (kind === 'webgl' ? fake.context : ctx2d)
    );
    const active = pageTurn({ ...base, duration: 5000 });
    await Promise.resolve();
    await Promise.resolve();
    turnState.finish?.();
    await active;

    // Warm-up swallows rejections
    mockInlinedFontCss.mockRejectedValueOnce(new Error('offline'));
    warmPageTurn();
    await Promise.resolve();
  });
});
