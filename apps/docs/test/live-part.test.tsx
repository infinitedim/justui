import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

let theme = 'light';
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: theme }),
}));

/** IntersectionObserver that reports every target as visible at once. */
class VisibleObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element): void {
    setTimeout(() =>
      this.callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      )
    );
  }
  disconnect(): void {}
}

async function renderPart() {
  const { LivePart } = await import('@/components/molecules/live-part');
  const { PresetProvider } = await import('@/components/providers');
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
  vi.resetModules();
  theme = 'light';
  vi.stubGlobal('IntersectionObserver', VisibleObserver);
});

afterEach(() => {
  removeFakeFlutter();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('data-theme-switching');
});

describe('LivePart', () => {
  it('keeps the fallback where Flutter cannot run', async () => {
    const { part } = await renderPart();
    expect(part.dataset.state).toBe('fallback');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeVisible();
    expect(part.querySelector('[data-live-host]')).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });

  it('swaps to the live view once Flutter painted it', async () => {
    const fake = installFakeFlutter();
    const { part } = await renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'));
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
    const fake = installFakeFlutter();
    const observe = vi.spyOn(VisibleObserver.prototype, 'observe');
    fake.app.addView.mockImplementationOnce(() => {
      throw new Error('fixture: view unavailable');
    });
    const failed = await renderPart();
    await waitFor(() => expect(fake.app.addView).toHaveBeenCalledTimes(1));

    const neighbor = await renderPart();
    await waitFor(() => expect(neighbor.part.dataset.state).toBe('live'));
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
    await waitFor(() => expect(failed.part.dataset.state).toBe('live'));
    expect(neighbor.part.dataset.state).toBe('live');
    expect(fake.engineConfig).toHaveLength(1);
  });

  it('mounts every view at one fixed size, clipped to the part box', async () => {
    const fake = installFakeFlutter();
    const { part } = await renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'));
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

  it('stretches the fallback wrapper to full width so max-width children do not shrink', async () => {
    const { part } = await renderPart();
    const fallback =
      part.querySelector('[data-live-host]')?.previousElementSibling;
    expect(fallback).toHaveClass('w-full');
  });
});

describe('LivePart and the theme', () => {
  it('shows the fallback until Flutter applied a new theme', async () => {
    const fake = installFakeFlutter();
    let resolveUpdate: () => void = () => {};
    const { part, rerender } = await renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'));
    fake.controller.update.mockReturnValueOnce(
      new Promise<void>((resolve) => (resolveUpdate = resolve))
    );
    theme = 'dark';
    const { LivePart } = await import('@/components/molecules/live-part');
    const { PresetProvider } = await import('@/components/providers');
    rerender(
      <PresetProvider>
        <LivePart scene="button" lang="en">
          <button type="button">Save changes</button>
        </LivePart>
      </PresetProvider>
    );
    await waitFor(() =>
      expect(fake.controller.update).toHaveBeenCalledWith(
        expect.objectContaining({ theme: 'dark' })
      )
    );
    expect(part.dataset.state).toBe('fallback');
    await act(async () => resolveUpdate());
    await waitFor(() => expect(part.dataset.state).toBe('live'));
  });

  it('falls back while the theme switch runs', async () => {
    installFakeFlutter();
    const { part } = await renderPart();
    await waitFor(() => expect(part.dataset.state).toBe('live'));
    act(() =>
      document.documentElement.setAttribute('data-theme-switching', '')
    );
    await waitFor(() => expect(part.dataset.state).toBe('fallback'));
    act(() => document.documentElement.removeAttribute('data-theme-switching'));
    await waitFor(() => expect(part.dataset.state).toBe('live'));
  });
});

describe('LivePart playground lifecycle', () => {
  it('preserves the fallback when enabling and removes a view when disabling', async () => {
    const fake = installFakeFlutter();
    const { LivePart } = await import('@/components/molecules/live-part');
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
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
    rerender(view(false));
    expect(part).toHaveAttribute('data-state', 'fallback');
    expect(screen.getByRole('textbox', { name: 'Project' })).toBe(input);
    expect(fake.app.removeView).toHaveBeenCalledWith(1);
    rerender(view(true));
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
    expect(fake.app.addView).toHaveBeenCalledTimes(2);
  });

  it('does not replace an already focused fallback while a view is pending', async () => {
    const fake = installFakeFlutter({ ready: false });
    const { LivePart } = await import('@/components/molecules/live-part');
    const { container } = render(
      <LivePart scene="input" lang="en" preserveFallbackOnFocus>
        <input aria-label="Project" defaultValue="just_ui" />
      </LivePart>
    );
    await waitFor(() => expect(fake.app.addView).toHaveBeenCalledTimes(1));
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
    await waitFor(() => expect(fake.app.removeView).toHaveBeenCalledWith(1));
    expect(container.querySelector('[data-live-part]')).toHaveAttribute(
      'data-state',
      'fallback'
    );
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Updated');
  });
});
