import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyCode } from '@/components/docs/button-playground-parts';

const snippet = "JustButton(label: 'Save')";
const editedSnippet = "JustButton(label: 'Send')";

function clipboardWith(writeText: (text: string) => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } });
}

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /^(Copy|Copied)$/ }));
    await Promise.resolve();
  });
}

function advanceTime(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Button playground clipboard feedback', () => {
  it('confirms only a successful write and resets after 1400ms', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboardWith(writeText);
    render(<CopyCode code={snippet} />);

    await clickCopy();
    expect(writeText).toHaveBeenCalledWith(snippet);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
    advanceTime(1399);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
    advanceTime(1);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
  });

  it('clears previous confirmation if the next write is denied', async () => {
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    clipboardWith(writeText);
    render(<CopyCode code={snippet} />);

    await clickCopy();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
    await clickCopy();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
  });

  it('keeps the copy action and snippet visible without a Clipboard API', async () => {
    vi.stubGlobal('navigator', {});
    render(<CopyCode code={snippet} />);

    await clickCopy();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
    expect(screen.getByText('Save', { exact: false })).toBeVisible();
  });

  it('ignores an old success that finishes after the latest write fails', async () => {
    const firstWrite = Promise.withResolvers<void>();
    const writeText = vi
      .fn()
      .mockReturnValueOnce(firstWrite.promise)
      .mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    clipboardWith(writeText);
    render(<CopyCode code={snippet} />);

    await clickCopy();
    await clickCopy();
    await act(async () => {
      firstWrite.resolve();
      await firstWrite.promise;
    });

    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
  });

  it('clears the old timer when a new attempt starts', async () => {
    vi.useFakeTimers();
    clipboardWith(vi.fn().mockResolvedValue(undefined));
    render(<CopyCode code={snippet} />);

    await clickCopy();
    advanceTime(1000);
    await clickCopy();
    advanceTime(400);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
    advanceTime(1000);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
  });
});

describe('Button playground clipboard lifecycle', () => {
  it('ignores a write for a snippet that changed while the write was pending', async () => {
    const firstWrite = Promise.withResolvers<void>();
    const writeText = vi
      .fn()
      .mockReturnValueOnce(firstWrite.promise)
      .mockResolvedValueOnce(undefined);
    clipboardWith(writeText);
    const { rerender } = render(<CopyCode code={snippet} />);

    const button = screen.getByRole('button', { name: 'Copy' });
    button.focus();
    await clickCopy();
    rerender(<CopyCode code={editedSnippet} />);
    expect(button).toHaveFocus();
    await act(async () => {
      firstWrite.resolve();
      await firstWrite.promise;
    });
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
    await clickCopy();
    expect(writeText).toHaveBeenLastCalledWith(editedSnippet);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();

    rerender(<CopyCode code={snippet} />);
    rerender(<CopyCode code={editedSnippet} />);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
  });

  it('clears a confirmation timer when the playground unmounts', async () => {
    vi.useFakeTimers();
    clipboardWith(vi.fn().mockResolvedValue(undefined));
    const { unmount } = render(<CopyCode code={snippet} />);

    await clickCopy();
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not start a timer if a pending write finishes after unmount', async () => {
    vi.useFakeTimers();
    const pendingWrite = Promise.withResolvers<void>();
    clipboardWith(vi.fn().mockReturnValue(pendingWrite.promise));
    const { unmount } = render(<CopyCode code={snippet} />);

    await clickCopy();
    unmount();
    await act(async () => {
      pendingWrite.resolve();
      await pendingWrite.promise;
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});
