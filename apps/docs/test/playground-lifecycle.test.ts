import { act, cleanup, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}));

class VisibleObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element): void {
    setTimeout(() =>
      this.callback(
        [{ target, isIntersecting: true } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      )
    );
  }
  disconnect(): void {}
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('IntersectionObserver', VisibleObserver);
});

afterEach(() => {
  cleanup();
  removeFakeFlutter();
  vi.unstubAllGlobals();
});

describe('Playground bridge lifecycle', () => {
  it('releases a pending view when the stage becomes disabled before readiness', async () => {
    const fake = installFakeFlutter({ ready: false });
    const { LivePart } = await import('@/components/molecules/live-part');
    const part = (enabled: boolean) =>
      createElement(LivePart, {
        scene: 'button',
        lang: 'en',
        enabled,
        children: 'Save',
      });
    const { rerender } = render(part(true));
    await waitFor(() => expect(fake.app.addView).toHaveBeenCalledTimes(1));
    rerender(part(false));
    const removedWhileDisabled = fake.app.removeView.mock.calls.length;
    const data = fake.initialData[0];
    if (typeof data !== 'object' || data === null)
      throw new Error('Missing initial data');
    const ready: unknown = Reflect.get(data, 'onReady');
    if (typeof ready !== 'function') throw new Error('Missing ready callback');
    await act(async () => {
      Reflect.apply(ready, undefined, [fake.controller]);
    });
    expect(fake.app.removeView).toHaveBeenCalledWith(1);
    expect(removedWhileDisabled).toBe(1);
  });

  it('restores the last selected props when reverting during an in-flight update', async () => {
    const fake = installFakeFlutter();
    const { LivePart } = await import('@/components/molecules/live-part');
    const part = (label: string) =>
      createElement(LivePart, {
        scene: 'button',
        lang: 'en',
        props: { label },
        children: label,
      });
    const { container, rerender } = render(part('Save'));
    const live = container.querySelector('[data-live-part]');
    await waitFor(() => expect(live).toHaveAttribute('data-state', 'live'));
    const pending = Promise.withResolvers<void>();
    fake.controller.update.mockReturnValueOnce(pending.promise);
    rerender(part('Send'));
    await waitFor(() =>
      expect(fake.controller.update).toHaveBeenCalledWith(
        expect.objectContaining({ props: { label: 'Send' } })
      )
    );
    rerender(part('Save'));
    await act(async () => {
      pending.resolve();
      await pending.promise;
    });
    await waitFor(() => expect(live).toHaveAttribute('data-state', 'live'));
    expect(fake.controller.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ props: { label: 'Save' } })
    );
  });
});
