import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { metadata } from '@/app/not-found';
import { NotFoundRunner } from '@/components/organisms/not-found-runner';
import { PresetProvider } from '@/components/providers';
import { localeFromPath } from '@/lib/helpers/i18n';

vi.mock('next/font/google', () => ({
  IBM_Plex_Mono: () => ({ variable: 'font-mono' }),
  Plus_Jakarta_Sans: () => ({ variable: 'font-sans' }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...props
  }: {
    children: ReactNode;
    href: string | { pathname: string; hash?: string };
    prefetch?: boolean;
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}${href.hash ? `#${href.hash}` : ''}`
      }
      {...props}
    >
      {children}
    </a>
  ),
}));

beforeAll(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

function renderAt(path: string) {
  window.history.replaceState(null, '', path);
  return render(
    <PresetProvider>
      <NotFoundRunner />
    </PresetProvider>
  );
}

describe('localeFromPath', () => {
  it('reads the locale prefix and falls back to English', () => {
    expect(localeFromPath('/id/buton')).toBe('id');
    expect(localeFromPath('/id')).toBe('id');
    expect(localeFromPath('/cn/buton')).toBe('cn');
    expect(localeFromPath('/cn')).toBe('cn');
    expect(localeFromPath('/en/docs/nope')).toBe('en');
    expect(localeFromPath('/fr/xyz')).toBe('en');
    expect(localeFromPath('/identity')).toBe('en');
    expect(localeFromPath('')).toBe('en');
  });
});

describe('404 page', () => {
  it('speaks the locale of the path and names the path', () => {
    renderAt('/id/buton');
    const main = within(screen.getByRole('main'));
    expect(
      main.getByRole('heading', {
        level: 1,
        name: 'Part 404 tidak ada di runner ini.',
      })
    ).toBeInTheDocument();
    expect(main.getByText('/id/buton')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('id');
    expect(
      main.getByRole('link', { name: /Kembali ke beranda/ })
    ).toHaveAttribute('href', '/id');
    expect(
      main.getByRole('link', { name: 'Baca dokumentasi' })
    ).toHaveAttribute('href', '/id/docs/introduction');
  });

  it('sets zh-Hans on documentElement and localized title for /cn paths', () => {
    document.title = 'Part not found | JustUI';
    renderAt('/cn/buton');
    const main = within(screen.getByRole('main'));
    expect(
      main.getByRole('heading', {
        level: 1,
        name: '\u6b64\u8fd0\u884c\u5668\u4e0a\u6ca1\u6709 Part 404\u3002',
      })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hans');
    expect(document.title).toBe('\u672a\u627e\u5230\u7ec4\u4ef6 | JustUI');
    expect(
      main.getByRole('link', { name: /\u8fd4\u56de\u9996\u9875/ })
    ).toHaveAttribute('href', '/cn');
  });

  it('hangs the nearest real parts, live, with their add commands', () => {
    renderAt('/en/buton');
    const main = within(screen.getByRole('main'));
    expect(main.getByText('justui add button')).toBeInTheDocument();
    expect(
      main.getByRole('button', { name: 'Copy justui add button' })
    ).toBeInTheDocument();
    expect(main.getByRole('button', { name: 'Save changes' })).toBeVisible();
    expect(main.getByRole('status')).toHaveTextContent(
      'No part named buton. Did you mean button?'
    );
  });

  it('re-ranks as the visitor types and only flags a miss as invalid', () => {
    renderAt('/en/buton');
    const main = within(screen.getByRole('main'));
    const field = main.getByRole('textbox', { name: 'Look up a part' });
    const status = main.getByRole('status');
    expect(field).toHaveValue('buton');
    expect(field).toHaveAttribute('aria-invalid', 'false');

    fireEvent.change(field, { target: { value: 'card' } });
    expect(status).toHaveTextContent('card is 08 on this runner.');
    expect(main.getByText('justui add card')).toBeInTheDocument();

    fireEvent.change(field, { target: { value: 'zzzzzzzz' } });
    expect(status).toHaveTextContent('No part named zzzzzzzz.');
    expect(field).toHaveAttribute('aria-invalid', 'true');
  });

  it('gives roomy 260px flex slots to slider and other 240px parts', () => {
    const first = renderAt('/en/switch');
    const sliderSlot = document
      .querySelector('[data-live-part="slider"]')
      ?.closest('[class*="1_1_"]');
    const switchSlot = document
      .querySelector('[data-live-part="switch"]')
      ?.closest('[class*="1_1_"]');
    expect(sliderSlot).toHaveClass('flex-[1_1_260px]');
    expect(switchSlot).toHaveClass('flex-[1_1_220px]');
    first.unmount();

    renderAt('/en/table');
    const tableSlot = document
      .querySelector('[data-live-part="table"]')
      ?.closest('[class*="1_1_"]');
    expect(tableSlot).toHaveClass('flex-[1_1_320px]');
  });
});

describe('404 page (paths and titles)', () => {
  it('switches locale to the same path', () => {
    renderAt('/en/date_picker');
    fireEvent.click(screen.getByRole('button', { name: /Language/ }));
    const menu = screen.getByRole('menu', { name: 'Language' });
    expect(
      within(menu).getByRole('menuitemradio', { name: 'Bahasa Indonesia' })
    ).toHaveAttribute('href', '/id/date_picker');
    expect(screen.getByRole('textbox')).toHaveValue('date-picker');
  });

  it('decodes a percent-encoded path before the lookup', () => {
    renderAt('/en/date%20picker');
    const main = within(screen.getByRole('main'));
    const field = main.getByRole('textbox');
    expect(field).toHaveValue('date-picker');
    expect(field).toHaveAttribute('aria-invalid', 'false');
    expect(main.getByRole('status')).toHaveTextContent(
      'date-picker is 11 on this runner.'
    );
  });

  it('survives a malformed escape in the path', () => {
    renderAt('/en/%E0%A4%A');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('titles the page in the locale of the path', () => {
    document.title = 'Part not found | JustUI';
    renderAt('/id/buton');
    expect(document.title).toBe('Part tidak ditemukan | JustUI');
  });

  it('re-applies the localized title if metadata resets the head title after mount', async () => {
    for (const [path, expected] of [
      ['/id/buton', 'Part tidak ditemukan | JustUI'],
      ['/cn/buton', '\u672a\u627e\u5230\u7ec4\u4ef6 | JustUI'],
    ] as const) {
      document.title = 'Part not found | JustUI';
      const { unmount } = renderAt(path);
      expect(document.title).toBe(expected);

      const titleEl = document.querySelector('title');
      if (titleEl) {
        titleEl.textContent = 'Part not found | JustUI';
      } else {
        const created = document.createElement('title');
        created.textContent = 'Part not found | JustUI';
        document.head.appendChild(created);
      }
      await Promise.resolve();
      expect(document.title).toBe(expected);
      unmount();
    }
  });

  it('has an English title for the prerendered page', () => {
    expect(metadata.title).toBe('Part not found');
  });
});
