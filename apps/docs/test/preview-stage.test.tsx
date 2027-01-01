import { cleanup, render, act, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreviewStage } from '@/components/docs/playground/preview-stage';
import { PresetProvider } from '@/components/providers';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

class RecordingResizeObserver {
  static instances: Array<RecordingResizeObserver> = [];
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    RecordingResizeObserver.instances.push(this);
  }
  observe(): void {}
  disconnect(): void {}
  trigger(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

class ImmediateIntersectionObserver {
  private readonly callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element): void {
    queueMicrotask(() => {
      this.callback(
        [
          {
            isIntersecting: true,
            target,
          } as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver
      );
    });
  }
  disconnect(): void {}
}

function setClientWidth(el: Element, width: number): void {
  Object.defineProperty(el, 'clientWidth', {
    configurable: true,
    get: () => width,
  });
}

beforeEach(() => {
  RecordingResizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', RecordingResizeObserver);
  vi.stubGlobal('IntersectionObserver', ImmediateIntersectionObserver);
});

afterEach(() => {
  cleanup();
  removeFakeFlutter();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PreviewStage width gating', () => {
  it('enables the live part synchronously in layout effect when width >= 320 and updates on resize', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    let width = 320;
    const origGetter = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'clientWidth'
    );
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get: () => width,
    });
    try {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { container } = render(
        <PresetProvider>
          <PreviewStage scene="button" lang="en" preset="default" props={{}}>
            <button type="button">Save changes</button>
          </PreviewStage>
        </PresetProvider>
      );
      const part = container.querySelector('[data-live-part]');
      expect(part).not.toBeNull();
      await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
      expect(fake.app.addView).toHaveBeenCalledTimes(1);
      expect(errorSpy).not.toHaveBeenCalled();

      const observer = RecordingResizeObserver.instances.at(0);
      expect(observer).toBeDefined();
      width = 280;
      act(() => observer?.trigger());
      expect(part).toHaveAttribute('data-state', 'fallback');
      expect(fake.app.removeView).toHaveBeenCalledTimes(1);

      width = 360;
      act(() => observer?.trigger());
      await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
      expect(fake.app.addView).toHaveBeenCalledTimes(2);
    } finally {
      if (origGetter) {
        Object.defineProperty(Element.prototype, 'clientWidth', origGetter);
      } else {
        Reflect.deleteProperty(Element.prototype, 'clientWidth');
      }
    }
  });

  it('keeps the fallback when initial clientWidth is below 320', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const origGetter = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'clientWidth'
    );
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get: () => 240,
    });
    try {
      const { container } = render(
        <PresetProvider>
          <PreviewStage scene="button" lang="en" preset="default" props={{}}>
            <button type="button">Save changes</button>
          </PreviewStage>
        </PresetProvider>
      );
      const stage = container.querySelector('.ink-paper');
      if (stage) setClientWidth(stage, 240);
      const part = container.querySelector('[data-live-part]');
      await Promise.resolve();
      expect(part).toHaveAttribute('data-state', 'fallback');
      expect(fake.app.addView).not.toHaveBeenCalled();
    } finally {
      if (origGetter) {
        Object.defineProperty(Element.prototype, 'clientWidth', origGetter);
      } else {
        Reflect.deleteProperty(Element.prototype, 'clientWidth');
      }
    }
  });
});
