import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ButtonPlayground } from '@/components/docs/button-playground';
import {
  ComponentPlayground,
  PLAYGROUND_ADAPTERS,
} from '@/components/docs/playground/component-playground';
import { GENERATED_COMPONENTS } from '@/lib/components.generated';
import { locales } from '@/lib/constants/i18n';
import { dartString, isPlaygroundText } from '@/lib/helpers/playground-code';

const radioGroup = (scope: HTMLElement, name: string) =>
  within(within(scope).getByRole('radiogroup', { name }));

const focusInAct = (el: HTMLElement) =>
  act(() => {
    el.focus();
  });

describe('Reusable playground adapters', () => {
  it('retains a named button when its label draft contains only spaces', () => {
    render(<ButtonPlayground />);
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: '   ' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();
  });
  it('installs every public registry component playground in all locales', () => {
    expect(Object.keys(PLAYGROUND_ADAPTERS).sort()).toEqual(
      GENERATED_COMPONENTS.map((entry) => entry.slug).sort()
    );
    for (const slug of Object.keys(PLAYGROUND_ADAPTERS)) {
      expect(GENERATED_COMPONENTS.some((entry) => entry.slug === slug)).toBe(
        true
      );
      for (const lang of locales) {
        const mdx = readFileSync(
          resolve(__dirname, `../content/docs/${lang}/components/${slug}.mdx`),
          'utf8'
        );
        expect(mdx).toContain(
          `<ComponentPlayground slug="${slug}" lang="${lang}" />`
        );
      }
    }
  });

  it('keeps invalid drafts out of both the preview and generated Dart', () => {
    render(<ButtonPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "O'Brien $" } });
    expect(screen.getByRole('button', { name: "O'Brien $" })).toBeVisible();
    expect(screen.getByText("'O\\'Brien \\$'", { exact: true })).toBeVisible();
    fireEvent.change(label, { target: { value: '' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: "O'Brien $" })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Label' })).toHaveValue('Save');
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();
  });
});

describe('Playground control alignment, combobox, and sliding pill', () => {
  it('uses equal 44px outer height classes on Size, Variant, and Label controls', () => {
    render(<ButtonPlayground />);
    const sizeGroup = screen.getByRole('radiogroup', { name: 'Size' });
    const sizeButton = within(sizeGroup).getByRole('radio', { name: 'md' });
    const variant = screen.getByRole('combobox', { name: 'Variant' });
    const label = screen.getByRole('textbox', { name: 'Label' });
    expect(sizeGroup).toHaveClass('min-h-11');
    expect(sizeButton).toHaveClass('min-h-9.5');
    expect(sizeButton).not.toHaveClass('min-h-11');
    expect(variant).toHaveClass('min-h-11');
    expect(label).toHaveClass('min-h-11');
  });

  it('renders a custom listbox combobox instead of a native select element', () => {
    const { container } = render(<ButtonPlayground />);
    expect(container.querySelector('select')).toBeNull();
    const variant = screen.getByRole('combobox', { name: 'Variant' });
    expect(variant.tagName).toBe('BUTTON');
    expect(variant).toHaveAttribute('aria-haspopup', 'listbox');
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    expect(variant).not.toHaveAttribute('aria-controls');
    fireEvent.click(variant);
    const listbox = screen.getByRole('listbox', { name: 'Variant' });
    expect(variant).toHaveAttribute('aria-expanded', 'true');
    expect(variant).toHaveAttribute('aria-controls', listbox.id);
    const options = within(listbox).getAllByRole('option');
    expect(
      options.filter((item) => item.getAttribute('aria-selected') === 'true')
    ).toHaveLength(1);
    const primary = within(listbox).getByRole('option', { name: 'primary' });
    const secondary = within(listbox).getByRole('option', {
      name: 'secondary',
    });
    expect(primary).toHaveAttribute('aria-selected', 'true');
    expect(primary.querySelector('svg')).not.toBeNull();
    expect(secondary).toHaveAttribute('aria-selected', 'false');
    expect(secondary.querySelector('svg')).toBeNull();
    fireEvent.keyDown(variant, { key: 'ArrowDown' });
    fireEvent.keyDown(variant, { key: 'Enter' });
    expect(variant).toHaveTextContent('secondary');
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    expect(variant).not.toHaveAttribute('aria-controls');
    expect(screen.queryByRole('listbox', { name: 'Variant' })).toBeNull();
    expect(variant).toHaveFocus();
  });
});

describe('Playground sliding pill and combobox keyboard', () => {
  it('slides the ChoiceField pill after first paint and skips motion when reduced', async () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animate,
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
    try {
      render(<ButtonPlayground />);
      const group = screen.getByRole('radiogroup', { name: 'Size' });
      expect(group).toHaveAttribute('data-ready', 'true');
      expect(group.querySelector('span[aria-hidden="true"]')).not.toBeNull();
      const lg = within(group).getByRole('radio', { name: 'lg' });
      Object.defineProperty(lg, 'offsetLeft', {
        configurable: true,
        value: 120,
      });
      await act(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      );
      fireEvent.click(lg);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0]?.[1]).toEqual(
        expect.objectContaining({ duration: 200 })
      );
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
      vi.unstubAllGlobals();
    }
  });

  it('skips sliding pill animation when prefers-reduced-motion is active', async () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animate,
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
    try {
      render(<ButtonPlayground />);
      const group = screen.getByRole('radiogroup', { name: 'Size' });
      const lg = within(group).getByRole('radio', { name: 'lg' });
      Object.defineProperty(lg, 'offsetLeft', {
        configurable: true,
        value: 120,
      });
      await act(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      );
      fireEvent.click(lg);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
      vi.unstubAllGlobals();
    }
  });
});

describe('SelectField keyboard and dismissal', () => {
  it('handles keyboard, typeahead, Tab, Escape, modifier keys, and outside click in SelectField', () => {
    render(<ButtonPlayground />);
    const variant = screen.getByRole('combobox', { name: 'Variant' });
    fireEvent.keyDown(variant, { key: 'r', ctrlKey: true });
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(variant, { key: 'd' });
    expect(variant).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox', { name: 'Variant' });
    const destructive = within(listbox).getByRole('option', {
      name: 'destructive',
    });
    expect(variant).toHaveAttribute('aria-activedescendant', destructive.id);
    fireEvent.keyDown(variant, { key: 'Escape' });
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    expect(variant).toHaveTextContent('primary');
    fireEvent.keyDown(variant, { key: 'End' });
    const endListbox = screen.getByRole('listbox', { name: 'Variant' });
    const linkOption = within(endListbox).getByRole('option', { name: 'link' });
    expect(variant).toHaveAttribute('aria-activedescendant', linkOption.id);
    fireEvent.keyDown(variant, { key: 'Home' });
    const primaryOption = within(endListbox).getByRole('option', {
      name: 'primary',
    });
    expect(variant).toHaveAttribute('aria-activedescendant', primaryOption.id);
    fireEvent.keyDown(variant, { key: 'ArrowUp' });
    expect(variant).toHaveAttribute('aria-activedescendant', linkOption.id);
    fireEvent.keyDown(variant, { key: 'g' });
    const ghostOption = within(endListbox).getByRole('option', {
      name: 'ghost',
    });
    expect(variant).toHaveAttribute('aria-activedescendant', ghostOption.id);
    fireEvent.keyDown(variant, { key: ' ' });
    expect(variant).toHaveTextContent('ghost');
    expect(variant).toHaveFocus();
    fireEvent.keyDown(variant, { key: 'Enter' });
    expect(variant).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(variant, { key: 'Escape' });
    fireEvent.keyDown(variant, { key: ' ' });
    expect(variant).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(variant, { key: 'Escape' });
    fireEvent.keyDown(variant, { key: 'Home' });
    expect(variant).toHaveAttribute(
      'aria-activedescendant',
      within(screen.getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'primary' }
      ).id
    );
    fireEvent.pointerDown(document.body);
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(variant);
    fireEvent.keyDown(variant, { key: 'Tab' });
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(variant);
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'link' }
      )
    );
    expect(variant).toHaveTextContent('link');
    expect(variant).toHaveAttribute('aria-expanded', 'false');
    expect(variant).toHaveFocus();
  });
});

describe('SelectField open motion preference', () => {
  it('animates listbox reveal under 200ms and skips motion when reduced', () => {
    const animate = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animate,
    });
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
    try {
      const { unmount } = render(<ButtonPlayground />);
      fireEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0]?.[1]).toEqual(
        expect.objectContaining({ duration: 150 })
      );
      unmount();
      animate.mockClear();
      vi.stubGlobal(
        'matchMedia',
        vi.fn().mockReturnValue({
          matches: true,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })
      );
      render(<ButtonPlayground />);
      fireEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
      expect(animate).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
      vi.unstubAllGlobals();
    }
  });
});

describe('Playground configuration controls', () => {
  it('supports radio keyboard selection and isolates multiple instances', () => {
    const { container } = render(
      <>
        <ButtonPlayground />
        <ButtonPlayground />
      </>
    );
    const [first, second] = Array.from(
      container.querySelectorAll<HTMLElement>('[data-playground]')
    );
    if (!first || !second) throw new Error('Expected two playgrounds');
    const firstVariant = within(first).getByRole('combobox', {
      name: 'Variant',
    });
    const secondVariant = within(second).getByRole('combobox', {
      name: 'Variant',
    });
    const firstSize = radioGroup(first, 'Size');
    const secondSize = radioGroup(second, 'Size');
    const firstPreset = radioGroup(first, 'Preview preset');
    const secondPreset = radioGroup(second, 'Preview preset');
    fireEvent.click(firstVariant);
    fireEvent.click(
      within(within(first).getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'secondary' }
      )
    );
    expect(firstVariant).toHaveTextContent('secondary');
    expect(secondVariant).toHaveTextContent('primary');
    const medium = firstSize.getByRole('radio', { name: 'md' });
    act(() => {
      medium.focus();
    });
    fireEvent.keyDown(medium, { key: 'ArrowRight' });
    const large = firstSize.getByRole('radio', { name: 'lg' });
    expect(large).toHaveFocus();
    expect(large).toHaveAttribute('aria-checked', 'true');
    expect(secondSize.getByRole('radio', { name: 'md' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    fireEvent.click(firstPreset.getByRole('radio', { name: 'Neobrutalism' }));
    expect(
      secondPreset.getByRole('radio', { name: 'Default' })
    ).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(first).getByRole('button', { name: 'Reset props' }));
    expect(
      firstPreset.getByRole('radio', { name: 'Neobrutalism' })
    ).toHaveAttribute('aria-checked', 'true');
  });

  it('shows loading and disabled as primary controls and discloses optional icons', () => {
    render(<ButtonPlayground />);
    expect(screen.getByRole('switch', { name: 'Loading' })).toBeVisible();
    expect(screen.getByRole('switch', { name: 'Disabled' })).toBeVisible();
    const advanced = screen.getByText('Advanced options');
    expect(advanced.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(advanced);
    expect(
      screen.getByRole('combobox', { name: 'Leading icon' })
    ).toBeVisible();
  });
});

describe('AdvancedControls disclosure animation', () => {
  it('animates open, close, mid-close reversal, and respects reduced motion', () => {
    const animations: Array<{
      keyframes: Array<Keyframe>;
      options: KeyframeAnimationOptions | undefined;
      cancel: ReturnType<typeof vi.fn>;
      onfinish: ((ev: AnimationPlaybackEvent) => unknown) | null;
    }> = [];
    const animateSpy = vi.fn(
      (keyframes: Array<Keyframe>, options?: KeyframeAnimationOptions) => {
        const entry = {
          keyframes,
          options,
          cancel: vi.fn(),
          onfinish: null as ((ev: AnimationPlaybackEvent) => unknown) | null,
        };
        animations.push(entry);
        return entry as unknown as Animation;
      }
    );
    const originalAnimate = HTMLElement.prototype.animate;
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animateSpy,
    });
    const originalMatchMedia = window.matchMedia;
    let reduced = false;
    window.matchMedia = vi.fn(
      () =>
        ({
          matches: reduced,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
    try {
      render(<ButtonPlayground />);
      const summary = screen.getByText('Advanced options');
      const details = summary.closest('details');
      expect(details).toHaveAttribute('data-expanded', 'false');

      fireEvent.click(summary);
      expect(details).toHaveAttribute('open');
      expect(details).toHaveAttribute('data-expanded', 'true');
      expect(animations).toHaveLength(1);
      expect(animations[0]?.options?.duration).toBe(200);
      animations[0]?.onfinish?.({} as AnimationPlaybackEvent);

      fireEvent.click(summary);
      expect(details).toHaveAttribute('data-expanded', 'false');
      expect(details).toHaveAttribute('open');
      expect(animations).toHaveLength(2);

      // Re-opening mid-close cancels the close animation and keeps details open.
      fireEvent.click(summary);
      expect(animations[1]?.cancel).toHaveBeenCalledTimes(1);
      expect(details).toHaveAttribute('data-expanded', 'true');
      expect(details).toHaveAttribute('open');
      animations[2]?.onfinish?.({} as AnimationPlaybackEvent);

      fireEvent.click(summary);
      animations[3]?.onfinish?.({} as AnimationPlaybackEvent);
      expect(details).not.toHaveAttribute('open');

      reduced = true;
      fireEvent.click(summary);
      expect(animations).toHaveLength(4);
      expect(details).toHaveAttribute('open');
    } finally {
      window.matchMedia = originalMatchMedia;
      if (originalAnimate) {
        Object.defineProperty(HTMLElement.prototype, 'animate', {
          configurable: true,
          value: originalAnimate,
        });
      } else {
        delete (HTMLElement.prototype as { animate?: unknown }).animate;
      }
    }
  });
});

describe('CopyCode disclosure animation', () => {
  it('animates View code open, close, and respects reduced motion', () => {
    const animations: Array<{
      options: KeyframeAnimationOptions | undefined;
      cancel: ReturnType<typeof vi.fn>;
      onfinish: ((ev: AnimationPlaybackEvent) => unknown) | null;
    }> = [];
    const animateSpy = vi.fn(
      (_keyframes: Array<Keyframe>, options?: KeyframeAnimationOptions) => {
        const entry = {
          options,
          cancel: vi.fn(),
          onfinish: null as ((ev: AnimationPlaybackEvent) => unknown) | null,
        };
        animations.push(entry);
        return entry as unknown as Animation;
      }
    );
    const originalAnimate = HTMLElement.prototype.animate;
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animateSpy,
    });
    const originalMatchMedia = window.matchMedia;
    let reduced = false;
    window.matchMedia = vi.fn(
      () =>
        ({
          matches: reduced,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
    try {
      render(<ButtonPlayground />);
      const toggle = screen.getByRole('button', { name: 'View code' });
      const panelId = toggle.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      expect(panel).toHaveAttribute('hidden');

      fireEvent.click(toggle);
      expect(panel).not.toHaveAttribute('hidden');
      expect(animations).toHaveLength(1);
      expect(animations[0]?.options?.duration).toBe(200);
      act(() => {
        animations[0]?.onfinish?.({} as AnimationPlaybackEvent);
      });

      fireEvent.click(screen.getByRole('button', { name: 'Hide code' }));
      expect(panel).not.toHaveAttribute('hidden');
      expect(animations).toHaveLength(2);
      act(() => {
        animations[1]?.onfinish?.({} as AnimationPlaybackEvent);
      });
      expect(panel).toHaveAttribute('hidden');

      reduced = true;
      fireEvent.click(screen.getByRole('button', { name: 'View code' }));
      expect(animations).toHaveLength(2);
      expect(panel).not.toHaveAttribute('hidden');
    } finally {
      window.matchMedia = originalMatchMedia;
      if (originalAnimate) {
        Object.defineProperty(HTMLElement.prototype, 'animate', {
          configurable: true,
          value: originalAnimate,
        });
      } else {
        delete (HTMLElement.prototype as { animate?: unknown }).animate;
      }
    }
  });
});

describe('Interactive and localized playgrounds', () => {
  it('exposes only the dialog actions while the example is open', async () => {
    render(<ComponentPlayground slug="dialog" lang="en" />);
    const trigger = await screen.findByRole('button', { name: 'Discard' });
    fireEvent.click(trigger);
    expect(screen.getAllByRole('button', { name: 'Discard' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);
  });
  it('preserves fallback input and focus when the stage first fits the live host', async () => {
    let resize: (() => void) | undefined;
    class ResizeObserverStub {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    try {
      const { container } = render(
        <ComponentPlayground slug="input" lang="en" />
      );
      const input = await screen.findByRole('textbox', {
        name: 'Project name',
      });
      focusInAct(input);
      fireEvent.change(input, { target: { value: 'Bad name' } });
      const stage = container.querySelector<HTMLDivElement>('.ink-paper');
      if (!stage) throw new Error('Missing preview stage');
      Object.defineProperty(stage, 'clientWidth', {
        value: 320,
        configurable: true,
      });
      act(() => resize?.());
      expect(screen.getByRole('textbox', { name: 'Project name' })).toBe(input);
      expect(input).toHaveValue('Bad name');
      expect(input).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('resets the interactive Input independently of its configuration', async () => {
    render(<ComponentPlayground slug="input" lang="en" />);
    const preview = await screen.findByRole('textbox', {
      name: 'Project name',
    });
    fireEvent.change(preview, { target: { value: 'Bad name' } });
    expect(preview).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('textbox', { name: 'Initial value' })).toHaveValue(
      'just_ui'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveValue(
      'just_ui'
    );
  });

  it('opens the Dialog, traps preview focus and restores its trigger', async () => {
    render(<ComponentPlayground slug="dialog" lang="en" />);
    const trigger = await screen.findByRole('button', { name: 'Discard' });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Discard changes?' });
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(cancel, { key: 'Tab' });
    const confirm = within(dialog).getByRole('button', { name: 'Discard' });
    expect(confirm).toHaveFocus();
    fireEvent.keyDown(confirm, { key: 'Escape' });
    expect(dialog).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('Playground localization and generated code', () => {
  it('localizes shared labels', async () => {
    render(<ComponentPlayground slug="button" lang="id" />);
    expect(await screen.findByRole('button', { name: 'Salin' })).toBeVisible();
    expect(
      screen.getByRole('radiogroup', { name: 'Preset pratinjau' })
    ).toBeVisible();
  });

  it('keeps long Dart snippets collapsed with copy available and reveals the current code', async () => {
    render(<ComponentPlayground slug="input" lang="en" />);
    const reveal = await screen.findByRole('button', { name: 'View code' });
    expect(reveal).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Dart' })
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Initial value' }), {
      target: { value: 'project_two' },
    });
    fireEvent.click(reveal);
    expect(screen.getByRole('region', { name: 'Dart' })).toHaveTextContent(
      'project_two'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide code' }));
    expect(
      screen.queryByRole('region', { name: 'Dart' })
    ).not.toBeInTheDocument();
  });

  it('rejects invalid bridge text and escapes Dart controls', () => {
    expect(isPlaygroundText('a'.repeat(40))).toBe(true);
    for (const value of ['', 'a'.repeat(41), 'test\n', '\u4e2d', '\u0000'])
      expect(isPlaygroundText(value)).toBe(false);
    expect(dartString('a\u0000\r\t')).toBe("'a\\u{0}\\r\\t'");
  });
});
