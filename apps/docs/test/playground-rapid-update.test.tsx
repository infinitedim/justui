import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ButtonPlayground } from '@/components/docs/button-playground';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

class VisibleObserver {
  private readonly callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element): void {
    queueMicrotask(() => {
      this.callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      );
    });
  }
  disconnect(): void {}
}

class WideStageObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element): void {
    Object.defineProperty(target, 'clientWidth', { value: 320 });
    this.callback([], this as unknown as ResizeObserver);
  }
  disconnect(): void {}
}

afterEach(() => {
  cleanup();
  removeFakeFlutter();
  vi.unstubAllGlobals();
});

describe('Playground rapid configuration updates', () => {
  it('restores the live label when reverting a pending configuration update', async () => {
    vi.stubGlobal('IntersectionObserver', VisibleObserver);
    vi.stubGlobal('ResizeObserver', WideStageObserver);
    const fake = installFakeFlutter({ reuseEngine: true });
    const { container } = render(<ButtonPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const part = container.querySelector('[data-live-part]');
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'), {
      interval: 5,
    });
    let finishUpdate: () => void = () => {};
    fake.controller.update.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishUpdate = resolve;
      })
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: 'Send' } });
    await waitFor(
      () =>
        expect(fake.controller.update).toHaveBeenCalledWith(
          expect.objectContaining({
            props: expect.objectContaining({ label: 'Send' }),
          })
        ),
      { interval: 5 }
    );
    fireEvent.change(label, { target: { value: 'Save' } });
    await act(async () => finishUpdate());
    expect(label).toHaveValue('Save');
    expect(screen.getByText("'Save'", { exact: true })).toBeVisible();
    await waitFor(
      () =>
        expect(fake.controller.update).toHaveBeenLastCalledWith(
          expect.objectContaining({
            props: expect.objectContaining({ label: 'Save' }),
          })
        ),
      { interval: 5 }
    );
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'), {
      interval: 5,
    });
  });
});

describe('Playground rapid prop coalescing', () => {
  it('keeps the live view visible and coalesces intermediate props while dragging rapidly', async () => {
    vi.stubGlobal('IntersectionObserver', VisibleObserver);
    vi.stubGlobal('ResizeObserver', WideStageObserver);
    const fake = installFakeFlutter({ reuseEngine: true });
    const { container } = render(<ButtonPlayground />);
    const part = container.querySelector('[data-live-part]');
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'), {
      interval: 5,
    });
    let finishFirst: () => void = () => {};
    fake.controller.update.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishFirst = resolve;
      })
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: 'Step1' } });
    await waitFor(
      () => expect(fake.controller.update).toHaveBeenCalledTimes(1),
      {
        interval: 5,
      }
    );
    expect(part).toHaveAttribute('data-state', 'live');

    fireEvent.change(label, { target: { value: 'Step2' } });
    fireEvent.change(label, { target: { value: 'Step3' } });
    fireEvent.change(label, { target: { value: 'Step4' } });
    expect(part).toHaveAttribute('data-state', 'live');

    await act(async () => finishFirst());
    await waitFor(
      () => expect(fake.controller.update).toHaveBeenCalledTimes(2),
      {
        interval: 5,
      }
    );
    expect(fake.controller.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({ label: 'Step4' }),
      })
    );
    expect(part).toHaveAttribute('data-state', 'live');
  });
});
