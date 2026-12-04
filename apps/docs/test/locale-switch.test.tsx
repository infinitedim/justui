import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LocaleSwitch } from '@/components/molecules/locale-switch';
import { localizedHref } from '@/lib/i18n';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...props
  }: {
    children: ReactNode;
    href: string | { pathname: string };
    prefetch?: boolean;
  }) => (
    <a href={typeof href === 'string' ? href : href.pathname} {...props}>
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

const hrefs = {
  en: localizedHref('en', ''),
  id: localizedHref('id', ''),
};

describe('LocaleSwitch', () => {
  it('opens a menu with only English and Bahasa Indonesia options', () => {
    render(
      <LocaleSwitch
        lang="en"
        label="Language"
        triggerAriaLabel="Language: English"
        hrefs={hrefs}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Language: English' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('en');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Language' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('English');
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
    expect(items[0]).toHaveFocus();
    expect(items[1]).toHaveTextContent('Bahasa Indonesia');
    expect(items[1]).toHaveAttribute('aria-checked', 'false');
    expect(items[1]).toHaveAttribute('href', '/id');
    expect(menu).not.toHaveTextContent(/Beta|\u4e2d\u6587/);
  });

  it('supports WAI-ARIA keyboard navigation and returns focus on Escape', () => {
    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);

    const trigger = screen.getByRole('button', { name: 'Language' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });

    const menu = screen.getByRole('menu', { name: 'Language' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items[1]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'End' });
    expect(items[1]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Home' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('closes on outside pointerdown and on Tab without forcing trigger focus', () => {
    render(
      <div>
        <LocaleSwitch lang="id" label="Bahasa" hrefs={hrefs} />
        <button type="button">Outside target</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: 'Bahasa' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Outside target' })
    );
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu, { key: 'Tab' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes cleanly when selecting the already-active locale', () => {
    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);
    const trigger = screen.getByRole('button', { name: 'Language' });
    fireEvent.click(trigger);

    const english = screen.getByRole('menuitemradio', { name: 'English' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: ' ' });
    expect(english).toBeDefined();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
