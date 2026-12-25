import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PropsPanel,
  dartCode,
} from '@/components/docs/button-playground-parts';
import { CopyCode } from '@/components/docs/playground/code-panel';
import {
  ConfirmDiscard,
  OrderSummary,
  WidgetState,
} from '@/components/docs/checkout-demo-parts';
import { JustButtonPreview } from '@/components/docs/just-button-preview';
import { SegmentedToggle } from '@/components/molecules/segmented-toggle';

const snippet = "JustButton(label: 'Save')";
const editedSnippet = "JustButton(label: 'Send')";

describe('Button playground code parity', () => {
  it('escapes Dart string syntax in a custom label', () => {
    const code = dartCode({
      variant: 'primary',
      size: 'md',
      label: "O'Brien \\ $price\nNext",
      loading: false,
      disabled: false,
      fullWidth: false,
    });
    expect(code).toContain("label: 'O\\'Brien \\\\ \\$price\\nNext',");
  });

  it('keeps the name of a loading button available to assistive technology', () => {
    render(<JustButtonPreview loading>Save</JustButtonPreview>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders non-selectable line numbers without including them in copied code', async () => {
    const multiline = "JustButton(\n  label: 'Save',\n  onPressed: () {},\n)";
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboardWith(writeText);
    render(<CopyCode code={multiline} />);

    const region = screen.getByRole('region', { name: 'Dart' });
    const numbers = region.querySelectorAll('span[aria-hidden="true"]');
    expect(Array.from(numbers).map((node) => node.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    for (const node of numbers) {
      expect(node).toHaveClass('select-none', 'tabular-nums', 'text-tertiary');
    }

    await clickCopy();
    expect(writeText).toHaveBeenCalledWith(multiline);
  });
});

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
    render(<CopyCode code={snippet} initiallyExpanded={false} />);
    expect(screen.getByRole('button', { name: 'View code' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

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

describe('Docs UI Ink and Paper button classes', () => {
  it('renders JustButtonPreview variants with Ink and Paper tokens', () => {
    render(
      <div>
        <JustButtonPreview variant="primary">Primary</JustButtonPreview>
        <JustButtonPreview variant="secondary">Secondary</JustButtonPreview>
        <JustButtonPreview variant="ghost">Ghost</JustButtonPreview>
        <JustButtonPreview variant="destructive">Destructive</JustButtonPreview>
        <JustButtonPreview variant="link">Link</JustButtonPreview>
      </div>
    );
    expect(screen.getByRole('button', { name: 'Primary' })).toHaveClass(
      'bg-primary-bg',
      'text-primary-fg',
      'border-primary-border'
    );
    expect(screen.getByRole('button', { name: 'Secondary' })).toHaveClass(
      'bg-card',
      'text-foreground'
    );
    expect(screen.getByRole('button', { name: 'Ghost' })).toHaveClass(
      'text-secondary',
      'hover:bg-hover'
    );
    expect(screen.getByRole('button', { name: 'Destructive' })).toHaveClass(
      'bg-error',
      'text-on-inverse',
      'border-(--just-part-control-border)'
    );
    expect(screen.getByRole('button', { name: 'Link' })).toHaveClass(
      'text-foreground',
      'underline'
    );
  });
});

describe('Docs UI Ink and Paper font scope', () => {
  it('uses sans font and native focus ring on PropsPanel and CopyCode UI controls', () => {
    render(
      <div>
        <PropsPanel
          props={{
            variant: 'primary',
            size: 'md',
            label: 'Save',
            loading: false,
            disabled: false,
            fullWidth: false,
          }}
          onChange={() => {}}
        />
        <CopyCode code={snippet} />
      </div>
    );

    const input = screen.getByLabelText('Label');
    expect(input).not.toHaveClass('font-mono', 'outline-none', 'focus:ring-2');
    expect(screen.getByText('Variant')).not.toHaveClass('font-mono');
    expect(screen.getByRole('button', { name: 'Copy' })).not.toHaveClass(
      'font-mono'
    );
    expect(screen.getByRole('combobox', { name: 'Variant' })).toHaveTextContent(
      'primary'
    );
    expect(screen.getByRole('radio', { name: 'md' })).toHaveClass(
      'bg-inverse',
      'text-on-inverse'
    );
    expect(screen.getByRole('switch', { name: 'Loading' })).not.toHaveClass(
      'font-mono'
    );
  });

  it('renders SegmentedToggle options in sans with inverse active state', () => {
    render(
      <SegmentedToggle
        label="Preview preset"
        value="default"
        options={[
          { value: 'default', label: 'default' },
          { value: 'neobrutalism', label: 'neobrutalism' },
        ]}
        onChange={() => {}}
      />
    );
    const active = screen.getByRole('radio', { name: 'default' });
    const inactive = screen.getByRole('radio', { name: 'neobrutalism' });
    expect(active).toHaveClass('bg-inverse', 'text-on-inverse');
    expect(active).not.toHaveClass('font-mono');
    expect(inactive).toHaveClass('text-tertiary');
    expect(inactive).not.toHaveClass('font-mono');
  });
});

it('uses sans tabular-nums for CheckoutDemo prices/orders and bg-scrim for ConfirmDiscard', () => {
  const { container } = render(
    <div>
      <OrderSummary
        paying={false}
        paid={false}
        saved={false}
        onPay={() => {}}
        onSave={() => {}}
        onDiscard={() => {}}
      />
      <ConfirmDiscard onCancel={() => {}} onDiscard={() => {}} />
      <WidgetState paying={false} paid={false} onReset={() => {}} />
    </div>
  );

  expect(screen.getByText('Order #2841')).toHaveClass(
    'text-tertiary',
    'tabular-nums'
  );
  expect(screen.getByText('Order #2841')).not.toHaveClass('font-mono');
  expect(screen.getByText('49.00 USD')).toHaveClass('tabular-nums');
  expect(screen.getByText('49.00 USD')).not.toHaveClass('font-mono');
  expect(screen.getByText('widget state')).toHaveClass('text-tertiary');
  expect(screen.getByText('widget state')).not.toHaveClass('font-mono');
  expect(screen.getByRole('button', { name: 'Discard order' })).toHaveClass(
    'enabled:hover:bg-error-hover'
  );
  expect(screen.getByText(/choose Discard order/)).toBeInTheDocument();
  expect(container.querySelector('.bg-scrim')).toBeInTheDocument();
});
