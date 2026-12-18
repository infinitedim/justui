import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeFlutter, removeFakeFlutter } from './support/fake-flutter';

class VisibleObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element): void {
    setTimeout(() => {
      this.callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      );
    });
  }
  disconnect(): void {}
}

class WideStageObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(target: Element): void {
    Object.defineProperty(target, 'clientWidth', { value: 320 });
    this.callback([], this as unknown as ResizeObserver);
  }
  disconnect(): void {}
}

afterEach(() => {
  removeFakeFlutter();
  vi.unstubAllGlobals();
});

describe('Playground rapid configuration updates', () => {
  it('restores the live label when reverting a pending configuration update', async () => {
    vi.resetModules();
    vi.stubGlobal('IntersectionObserver', VisibleObserver);
    vi.stubGlobal('ResizeObserver', WideStageObserver);
    const fake = installFakeFlutter();
    const { ButtonPlayground } =
      await import('@/components/docs/button-playground');
    const { container } = render(<ButtonPlayground />);
    const part = container.querySelector('[data-live-part]');
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
    let finishUpdate: () => void = () => {};
    fake.controller.update.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishUpdate = resolve;
      })
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: 'Send' } });
    await waitFor(() =>
      expect(fake.controller.update).toHaveBeenCalledWith(
        expect.objectContaining({
          props: expect.objectContaining({ label: 'Send' }),
        })
      )
    );
    fireEvent.change(label, { target: { value: 'Save' } });
    await act(async () => finishUpdate());
    expect(label).toHaveValue('Save');
    expect(screen.getByText("'Save'", { exact: true })).toBeVisible();
    await waitFor(() =>
      expect(fake.controller.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          props: expect.objectContaining({ label: 'Save' }),
        })
      )
    );
    await waitFor(() => expect(part).toHaveAttribute('data-state', 'live'));
  });
});
