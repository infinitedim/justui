import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TwoRunners } from '@/components/organisms/two-runners';
import { PresetProvider } from '@/components/providers';
import type { Locale } from '@/lib/types/i18n';

function renderRunners(lang: Locale = 'en') {
  const { container } = render(
    <PresetProvider>
      <TwoRunners lang={lang} />
    </PresetProvider>
  );
  const spineEl = container.querySelector<HTMLElement>('[data-asm-spine]');
  if (!spineEl) throw new Error('Expected assembly spine element');
  return {
    container,
    left: within(screen.getByRole('group', { name: 'Default' })),
    right: within(screen.getByRole('group', { name: 'Neobrutalism' })),
    spine: within(spineEl),
    liveRegions: container.querySelectorAll('[aria-live="polite"]'),
  };
}

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('shared runner settings', () => {
  it('shares the switch, slider, email and checkbox values in both directions', () => {
    const { left, right } = renderRunners();
    const updates = { name: 'Product updates' };
    fireEvent.click(right.getByRole('switch', updates));
    expect(left.getByRole('switch', updates)).not.toBeChecked();

    const volume = { name: 'Alert volume' };
    fireEvent.change(left.getByRole('slider', volume), {
      target: { value: '0' },
    });
    expect(right.getByRole('slider', volume)).toHaveAttribute(
      'aria-valuetext',
      '0%'
    );

    const email = { name: 'Send to' };
    fireEvent.change(right.getByRole('textbox', email), {
      target: { value: 'dev@example.com' },
    });
    expect(left.getByRole('textbox', email)).toHaveValue('dev@example.com');

    const remember = { name: 'Remember this device' };
    fireEvent.click(left.getByRole('checkbox', remember));
    expect(right.getByRole('checkbox', remember)).not.toBeChecked();
  });

  it('shows two warnings and announces the change once when digest is turned off', () => {
    const { container, left, right, liveRegions } = renderRunners();
    const digest = { name: 'Weekly digest' };
    const leftDigest = left.getByRole('switch', digest);
    const rightDigest = right.getByRole('switch', digest);
    expect(liveRegions).toHaveLength(1);
    const [notice] = liveRegions;
    expect(notice).toBeEmptyDOMElement();
    expect(notice).toHaveAttribute('aria-atomic', 'true');
    expect(leftDigest).toBeChecked();
    expect(
      within(container).queryByText('Weekly digest is off')
    ).not.toBeInTheDocument();
    fireEvent.click(leftDigest);
    expect(rightDigest).not.toBeChecked();
    expect(within(container).getAllByText('Weekly digest is off')).toHaveLength(
      2
    );
    expect(notice).toHaveTextContent('Weekly digest is off');
    fireEvent.click(rightDigest);
    expect(
      within(container).queryByText('Weekly digest is off')
    ).not.toBeInTheDocument();
  });

  it('focuses the invalid email on Save and never displays success', () => {
    const { container, left, right, liveRegions } = renderRunners();
    const field = { name: 'Send to' };
    const input = right.getByRole('textbox', field);
    fireEvent.change(input, { target: { value: 'team@example..com' } });
    expect(left.getByRole('textbox', field)).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    fireEvent.click(right.getByRole('button', { name: 'Save' }));
    expect(input).toHaveFocus();
    expect(within(container).queryByText('Saved')).not.toBeInTheDocument();
    expect(liveRegions[0]).toBeEmptyDOMElement();
  });

  it('focuses the card itself when its spine button is activated', () => {
    const { spine } = renderRunners();
    fireEvent.click(spine.getByRole('button', { name: /08 card/ }));
    expect(document.activeElement).toHaveAttribute('data-part', 'card');
  });
});

describe('saved feedback', () => {
  it('clears remembered state in both demo runners when removing a device', () => {
    vi.useFakeTimers();
    const { left, right, liveRegions } = renderRunners();
    const [notice] = liveRegions;
    fireEvent.click(right.getByRole('button', { name: 'Remove device' }));
    const remember = { name: 'Remember this device' };
    expect(left.getByRole('checkbox', remember)).not.toBeChecked();
    expect(right.getByRole('checkbox', remember)).not.toBeChecked();
    expect(notice).toHaveTextContent(
      'This demo no longer remembers the device.'
    );
    fireEvent.click(left.getByRole('button', { name: 'Remove device' }));
    expect(notice).toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(100));
    expect(notice).toHaveTextContent(
      'This demo no longer remembers the device.'
    );
  });

  it('restores the last accepted values when either runner cancels', () => {
    const { left, right } = renderRunners();
    const email = { name: 'Send to' };
    fireEvent.change(left.getByRole('textbox', email), {
      target: { value: 'saved@example.com' },
    });
    fireEvent.click(right.getByRole('button', { name: 'Save' }));
    fireEvent.change(right.getByRole('textbox', email), {
      target: { value: 'changed@example.com' },
    });
    fireEvent.click(left.getByRole('button', { name: 'Cancel' }));
    expect(right.getByRole('textbox', email)).toHaveValue('saved@example.com');
  });

  it('shows both toasts and their spine pill for four seconds from the last Save', () => {
    vi.useFakeTimers();
    const { container, left, right, spine, liveRegions } = renderRunners();
    const save = { name: 'Save' };
    const [notice] = liveRegions;
    fireEvent.click(left.getByRole('button', save));
    expect(within(container).getAllByText('Saved')).toHaveLength(2);
    expect(notice).toHaveTextContent('Saved');
    expect(spine.getByRole('button', { name: /31 toast/ })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3999));
    fireEvent.click(right.getByRole('button', save));
    expect(notice).toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(100));
    expect(notice).toHaveTextContent('Saved. Notification settings updated.');
    act(() => vi.advanceTimersByTime(3899));
    expect(within(container).getAllByText('Saved')).toHaveLength(2);
    act(() => vi.advanceTimersByTime(1));
    expect(within(container).queryByText('Saved')).not.toBeInTheDocument();
    expect(
      spine.queryByRole('button', { name: /31 toast/ })
    ).not.toBeInTheDocument();
  });
});

it('localizes both runner controls and the shared notice in Indonesian', () => {
  const { container, left, right, liveRegions } = renderRunners('id');
  fireEvent.click(left.getByRole('switch', { name: 'Ringkasan mingguan' }));
  expect(
    within(container).getAllByText('Ringkasan mingguan nonaktif')
  ).toHaveLength(2);
  expect(right.getByRole('button', { name: 'Hapus perangkat' })).toBeVisible();
  fireEvent.click(right.getByRole('button', { name: 'Simpan' }));
  expect(liveRegions[0]).toHaveTextContent(
    'Tersimpan. Pengaturan notifikasi diperbarui.'
  );
});
