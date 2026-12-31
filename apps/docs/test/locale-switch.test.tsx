import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocaleSwitch } from '@/components/molecules/locale-switch';
import { localizedHref } from '@/lib/helpers/i18n';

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

const originalAnimate = HTMLElement.prototype.animate;

function mockReducedMotion(matches: boolean): void {
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

beforeEach(() => {
  mockReducedMotion(true);
});

afterEach(() => {
  HTMLElement.prototype.animate = originalAnimate;
  vi.restoreAllMocks();
});

const resolvedAnimation = () =>
  ({
    finished: Promise.resolve(),
    cancel: vi.fn(),
  }) as unknown as Animation;

const flushMicrotask = () =>
  act(async () => {
    await Promise.resolve();
  });

const hrefs = {
  en: localizedHref('en', ''),
  id: localizedHref('id', ''),
  cn: localizedHref('cn', ''),
};

describe('LocaleSwitch interactions', () => {
  it('opens a menu with English, Bahasa Indonesia, and Simplified Chinese options', () => {
    render(
      <LocaleSwitch
        lang="en"
        label="Language"
        triggerAriaLabel="Language: English"
        hrefs={hrefs}
      />
    );

    const trigger = screen.getByRole('button', {
      name: 'EN - Language: English',
    });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('en');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Language' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('English');
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
    expect(items[0]).toHaveFocus();
    expect(items[1]).toHaveTextContent('Bahasa Indonesia');
    expect(items[1]).toHaveAttribute('aria-checked', 'false');
    expect(items[1]).toHaveAttribute('href', '/id');
    expect(items[2]).toHaveTextContent('\u7b80\u4f53\u4e2d\u6587');
    expect(items[2]).toHaveAttribute('aria-checked', 'false');
    expect(items[2]).toHaveAttribute('href', '/cn');
    expect(items[2]).toHaveAttribute('lang', 'zh-Hans');
    expect(menu).not.toHaveTextContent(/Beta/);
  });

  it('supports WAI-ARIA keyboard navigation and returns focus on Escape', () => {
    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);

    const trigger = screen.getByRole('button', { name: 'EN - Language' });
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });

    const menu = screen.getByRole('menu', { name: 'Language' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items[2]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'End' });
    expect(items[2]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Home' });
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it.each(['id', 'cn'] as const)(
    'focuses the first item on non-pointer activation in %s',
    (lang) => {
      render(<LocaleSwitch lang={lang} label="Language" hrefs={hrefs} />);
      const trigger = screen.getByRole('button', {
        name: `${lang.toUpperCase()} - Language`,
      });

      // Native button activation with Enter or Space produces a click with detail 0.
      fireEvent.click(trigger, { detail: 0 });

      const menu = screen.getByRole('menu', { name: 'Language' });
      expect(
        within(menu).getByRole('menuitemradio', { name: 'English' })
      ).toHaveFocus();
      expect(
        within(menu).getByRole('menuitemradio', { checked: true })
      ).not.toHaveFocus();
    }
  );

  it('focuses the current language on pointer activation', () => {
    render(<LocaleSwitch lang="id" label="Language" hrefs={hrefs} />);

    fireEvent.click(screen.getByRole('button', { name: 'ID - Language' }), {
      detail: 1,
    });

    expect(
      screen.getByRole('menuitemradio', { name: 'Bahasa Indonesia' })
    ).toHaveFocus();
  });
});

describe('LocaleSwitch query and hash preservation', () => {
  it('preserves the current query string and hash fragment when opened', () => {
    window.history.replaceState(null, '', '/en?ref=nav#parts');
    try {
      render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);

      fireEvent.click(screen.getByRole('button', { name: 'EN - Language' }));

      const menu = screen.getByRole('menu', { name: 'Language' });
      const idItem = within(menu).getByRole('menuitemradio', {
        name: 'Bahasa Indonesia',
      });
      const cnItem = within(menu).getByRole('menuitemradio', {
        name: '\u7b80\u4f53\u4e2d\u6587',
      });
      expect(idItem).toHaveAttribute('href', '/id?ref=nav#parts');
      expect(cnItem).toHaveAttribute('href', '/cn?ref=nav#parts');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('LocaleSwitch dismissal and WAAPI lifecycle', () => {
  it('closes on outside pointerdown and on Tab without forcing trigger focus', () => {
    render(
      <div>
        <LocaleSwitch lang="id" label="Bahasa" hrefs={hrefs} />
        <button type="button">Outside target</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: 'ID - Bahasa' });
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
    const trigger = screen.getByRole('button', { name: 'EN - Language' });
    fireEvent.click(trigger);

    const english = screen.getByRole('menuitemradio', { name: 'English' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: ' ' });
    expect(english).toBeDefined();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('cancels forwards-filling close animation when reopened rapidly', () => {
    mockReducedMotion(false);
    const animations: Array<{
      fill: FillMode | undefined;
      cancel: ReturnType<typeof vi.fn>;
    }> = [];
    HTMLElement.prototype.animate = vi.fn(
      (_keyframes, options?: KeyframeAnimationOptions) => {
        const record = { fill: options?.fill, cancel: vi.fn() };
        animations.push(record);
        return {
          finished: new Promise(() => {}),
          cancel: record.cancel,
        } as unknown as Animation;
      }
    );

    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);
    const trigger = screen.getByRole('button', { name: 'EN - Language' });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    const closeAnim = animations.find((anim) => anim.fill === 'forwards');
    expect(closeAnim).toBeDefined();
    expect(closeAnim?.cancel).toHaveBeenCalled();
  });

  it('keeps the ink pill mounted while sliding on locale switch', async () => {
    mockReducedMotion(false);
    const pillTargets: Array<HTMLElement> = [];
    HTMLElement.prototype.animate = vi.fn(function (this: HTMLElement) {
      pillTargets.push(this);
      return resolvedAnimation();
    });

    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);
    fireEvent.click(screen.getByRole('button', { name: 'EN - Language' }));

    const idItem = screen.getByRole('menuitemradio', {
      name: 'Bahasa Indonesia',
    });
    idItem.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(idItem);

    const pillTarget = pillTargets.find(
      (target) => target.getAttribute('aria-hidden') === 'true'
    );
    expect(pillTarget).toBeDefined();
    expect(pillTarget?.isConnected).toBe(true);
    await flushMicrotask();
  });
});

describe('LocaleSwitch handoff spec parity', () => {
  it('matches the handoff menu styling and open/pill/close timings', async () => {
    mockReducedMotion(false);
    const calls: Array<{
      target: HTMLElement;
      duration: string | number | CSSNumericValue | undefined;
      easing: string | undefined;
    }> = [];
    HTMLElement.prototype.animate = vi.fn(function (
      this: HTMLElement,
      _keyframes: Array<Keyframe> | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions
    ) {
      const opts = typeof options === 'object' ? options : undefined;
      calls.push({
        target: this,
        duration: opts?.duration,
        easing: opts?.easing,
      });
      return resolvedAnimation();
    });

    render(<LocaleSwitch lang="en" label="Language" hrefs={hrefs} />);
    fireEvent.click(screen.getByRole('button', { name: 'EN - Language' }));

    const menu = screen.getByRole('menu');
    expect(menu).toHaveClass('top-[calc(100%+8px)]');
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toHaveClass(
      'font-semibold'
    );
    expect(
      screen.getByRole('menuitemradio', { name: 'Bahasa Indonesia' })
    ).toHaveClass('font-medium');

    const idItem = screen.getByRole('menuitemradio', {
      name: 'Bahasa Indonesia',
    });
    idItem.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(idItem);

    expect(calls).toContainEqual({
      target: menu,
      duration: 300,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
    expect(calls).toContainEqual({
      target: expect.objectContaining({ tagName: 'SPAN' }),
      duration: 280,
      easing: 'cubic-bezier(0.45, 0, 0.15, 1)',
    });
    expect(calls).toContainEqual({
      target: menu,
      duration: 160,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
    });
    await flushMicrotask();
  });
});
