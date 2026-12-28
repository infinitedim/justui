import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as flutterBridge from '@/lib/flutter-bridge';
import { LivePart } from '@/components/molecules/live-part';
import { PresetProvider } from '@/components/providers';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

const WAIT = { interval: 5 };

let theme = 'light';
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: theme }),
}));

/** IntersectionObserver that reports every target as visible at once. */
class VisibleObserver {
  private readonly callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element): void {
    queueMicrotask(() => this.setVisible(target, true));
  }
  setVisible(target: Element, ...visibility: Array<boolean>): void {
    this.callback(
      visibility.map(
        (visible) =>
          ({ isIntersecting: visible, target }) as IntersectionObserverEntry
      ),
      this as unknown as IntersectionObserver
    );
  }
  disconnect(): void {}
}

function renderPart() {
  const view = render(
    <PresetProvider>
      <LivePart scene="button" lang="en">
        <button type="button">Save changes</button>
      </LivePart>
    </PresetProvider>
  );
  const part = view.container.querySelector('[data-live-part]');
  if (!(part instanceof HTMLElement)) throw new Error('no live part');
  return { ...view, part };
}

beforeEach(() => {
  theme = 'light';
  vi.stubGlobal('IntersectionObserver', VisibleObserver);
});

afterEach(() => {
  cleanup();
  removeFakeFlutter();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('data-theme-switching');
});

describe('LivePart', () => {
  it('keeps the fallback where Flutter cannot run', () => {
    const { part } = renderPart();
    expect(part.dataset.state).toBe('fallback');
    expect(
      within(part).getByRole('button', { name: 'Save changes' })
    ).toBeVisible();
    expect(part.querySelector('[data-live-host]')).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });

  it('swaps to the live view once Flutter painted it', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const { part } = renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
    expect(fake.initialData[0]).toMatchObject({
      config: {
        scene: 'button',
        preset: 'default',
        theme: 'light',
        locale: 'en',
      },
    });
    const host = part.querySelector('[data-live-host]');
    expect(host).not.toHaveAttribute('aria-hidden');
    expect(host?.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps a failed view on its fallback while a neighbor mounts, then retries on re-entry', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const observe = vi.spyOn(VisibleObserver.prototype, 'observe');
    fake.app.addView.mockImplementationOnce(() => {
      throw new Error('fixture: view unavailable');
    });
    const failed = renderPart();
    await waitFor(
      () => expect(fake.app.addView).toHaveBeenCalledTimes(1),
      WAIT
    );

    const neighbor = renderPart();
    await waitFor(() => expect(neighbor.part.dataset.state).toBe('live'), WAIT);
    expect(failed.part.dataset.state).toBe('fallback');
    expect(failed.part.querySelector('[data-live-host]')).toHaveAttribute(
      'aria-hidden',
      'true'
    );

    const observer = observe.mock.instances[0];
    if (!(observer instanceof VisibleObserver)) {
      throw new Error('expected the first view to be observed');
    }
    observer.observe(failed.part);
    await waitFor(() => expect(failed.part.dataset.state).toBe('live'), WAIT);
    expect(neighbor.part.dataset.state).toBe('live');
    expect(fake.engineConfig).toHaveLength(1);
  });

  it('mounts every view at one fixed size, clipped to the part box', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const { part } = renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
    const options: unknown = fake.app.addView.mock.calls[0]?.[0];
    const hostElement: unknown =
      typeof options === 'object' && options !== null
        ? Reflect.get(options, 'hostElement')
        : undefined;
    const clip = part.querySelector('[data-live-host]');
    expect(hostElement).toBeInstanceOf(HTMLElement);
    expect(
      clip?.contains(hostElement instanceof Node ? hostElement : null)
    ).toBe(true);
    expect(hostElement).not.toBe(clip);
    expect(clip).toHaveClass('overflow-hidden');
    expect(hostElement).toHaveClass('w-[320px]', 'h-86');
  });

  it('stretches the fallback wrapper to full width so max-width children do not shrink', () => {
    const { part } = renderPart();
    const fallback =
      part.querySelector('[data-live-host]')?.previousElementSibling;
    expect(fallback).toHaveClass('w-full');
  });
});

describe('LivePart viewport scheduling', () => {
  it('does not mount a view that leaves the near viewport before idle work runs', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const observe = vi.spyOn(VisibleObserver.prototype, 'observe');
    const idle = vi.spyOn(window, 'requestIdleCallback').mockReturnValue(1);
    const { part } = renderPart();
    await waitFor(() => expect(idle).toHaveBeenCalledTimes(1), WAIT);
    const observer = observe.mock.instances[0];
    if (!(observer instanceof VisibleObserver)) throw new Error('no observer');

    observer.setVisible(part, true, false);
    const callback = idle.mock.calls[0]?.[0];
    await act(async () => {
      callback?.({ didTimeout: true, timeRemaining: () => 0 });
    });
    expect(fake.app.addView).not.toHaveBeenCalled();

    observer.setVisible(part, true);
    observer.setVisible(part, true);
    expect(idle).toHaveBeenCalledTimes(2);
    await act(async () => {
      idle.mock.calls[1]?.[0]({ didTimeout: true, timeRemaining: () => 0 });
    });
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
    expect(fake.app.addView).toHaveBeenCalledTimes(1);
  });

  it('releases a view that finishes mounting after it leaves the near viewport', async () => {
    const fake = installFakeFlutter({ ready: false, reuseEngine: true });
    const observe = vi.spyOn(VisibleObserver.prototype, 'observe');
    const { part } = renderPart();
    await waitFor(
      () => expect(fake.app.addView).toHaveBeenCalledTimes(1),
      WAIT
    );
    const observer = observe.mock.instances[0];
    if (!(observer instanceof VisibleObserver)) throw new Error('no observer');

    observer.setVisible(part, false);
    const options = fake.app.addView.mock.calls[0]?.[0];
    await act(async () => options?.initialData.onReady(fake.controller));
    expect(fake.app.removeView).toHaveBeenCalledTimes(1);
    expect(part.dataset.state).toBe('fallback');

    observer.setVisible(part, true);
    await waitFor(
      () => expect(fake.app.addView).toHaveBeenCalledTimes(2),
      WAIT
    );
    await act(async () => {
      fake.app.addView.mock.calls[1]?.[0].initialData.onReady(fake.controller);
    });
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
  });

  it('starts engine preload when near viewport while keeping mount on idle', async () => {
    const preloadSpy = vi.spyOn(flutterBridge, 'preloadEngine');
    const fake = installFakeFlutter({ reuseEngine: true });
    const idle = vi.spyOn(window, 'requestIdleCallback').mockReturnValue(1);
    renderPart();
    await waitFor(() => expect(idle).toHaveBeenCalledTimes(1), WAIT);
    expect(preloadSpy).toHaveBeenCalledTimes(1);
    expect(fake.app.addView).not.toHaveBeenCalled();
    await act(async () => {
      idle.mock.calls[0]?.[0]({ didTimeout: false, timeRemaining: () => 50 });
    });
    await waitFor(
      () => expect(fake.app.addView).toHaveBeenCalledTimes(1),
      WAIT
    );
  });
});

describe('LivePart and the theme', () => {
  it('shows the fallback until Flutter applied a new theme', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    let resolveUpdate: () => void = () => {};
    const { part, rerender } = renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
    fake.controller.update.mockReturnValueOnce(
      new Promise<void>((resolve) => (resolveUpdate = resolve))
    );
    theme = 'dark';
    rerender(
      <PresetProvider>
        <LivePart scene="button" lang="en">
          <button type="button">Save changes</button>
        </LivePart>
      </PresetProvider>
    );
    await waitFor(
      () =>
        expect(fake.controller.update).toHaveBeenCalledWith(
          expect.objectContaining({ theme: 'dark' })
        ),
      WAIT
    );
    expect(part.dataset.state).toBe('fallback');
    await act(async () => resolveUpdate());
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
  });

  it('falls back while the theme switch runs', async () => {
    installFakeFlutter({ reuseEngine: true });
    const { part } = renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
    act(() =>
      document.documentElement.setAttribute('data-theme-switching', '')
    );
    await waitFor(() => expect(part.dataset.state).toBe('fallback'), WAIT);
    act(() => document.documentElement.removeAttribute('data-theme-switching'));
    await waitFor(() => expect(part.dataset.state).toBe('live'), WAIT);
  });
});

describe('LivePart playground lifecycle', () => {
  it('preserves the fallback when enabling and removes a view when disabling', async () => {
    const fake = installFakeFlutter({ reuseEngine: true });
    const view = (enabled: boolean) => (
      <LivePart scene="input" lang="en" enabled={enabled}>
        <input aria-label="Project" defaultValue="just_ui" />
      </LivePart>
    );
    const { container, rerender } = render(view(false));
    const part = container.querySelector('[data-live-part]');
    const input = screen.getByRole('textbox', { name: 'Project' });
    expect(fake.app.addView).not.toHaveBeenCalled();
    rerender(view(true));
    await waitFor(
      () => expect(part).toHaveAttribute('data-state', 'live'),
      WAIT
    );
    rerender(view(false));
    expect(part).toHaveAttribute('data-state', 'fallback');
    expect(screen.getByRole('textbox', { name: 'Project' })).toBe(input);
    expect(fake.app.removeView).toHaveBeenCalledWith(1);
    rerender(view(true));
    await waitFor(
      () => expect(part).toHaveAttribute('data-state', 'live'),
      WAIT
    );
    expect(fake.app.addView).toHaveBeenCalledTimes(2);
  });

  it('does not replace an already focused fallback while a view is pending', async () => {
    const fake = installFakeFlutter({ ready: false, reuseEngine: true });
    const { container } = render(
      <LivePart scene="input" lang="en" preserveFallbackOnFocus>
        <input aria-label="Project" defaultValue="just_ui" />
      </LivePart>
    );
    await waitFor(
      () => expect(fake.app.addView).toHaveBeenCalledTimes(1),
      WAIT
    );
    const input = screen.getByRole('textbox', { name: 'Project' });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: 'Updated' } });
    const initial = fake.initialData[0];
    if (typeof initial !== 'object' || initial === null)
      throw new Error('Missing initial data');
    const ready: unknown = Reflect.get(initial, 'onReady');
    if (typeof ready !== 'function') throw new Error('Missing ready callback');
    act(() => {
      Reflect.apply(ready, undefined, [fake.controller]);
    });
    await waitFor(
      () => expect(fake.app.removeView).toHaveBeenCalledWith(1),
      WAIT
    );
    expect(container.querySelector('[data-live-part]')).toHaveAttribute(
      'data-state',
      'fallback'
    );
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Updated');
  });
});
