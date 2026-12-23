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
  it('installs each pilot in the public registry and in all locales', () => {
    expect(Object.keys(PLAYGROUND_ADAPTERS).sort()).toEqual([
      'button',
      'dialog',
      'input',
    ]);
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
    fireEvent.change(firstVariant, { target: { value: 'secondary' } });
    expect(firstVariant).toHaveValue('secondary');
    expect(secondVariant).toHaveValue('primary');
    const medium = firstSize.getByRole('radio', { name: 'md' });
    medium.focus();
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

describe('Interactive and localized playgrounds', () => {
  it('exposes only the dialog actions while the example is open', () => {
    render(<ComponentPlayground slug="dialog" lang="en" />);
    const trigger = screen.getByRole('button', { name: 'Discard' });
    fireEvent.click(trigger);
    expect(screen.getAllByRole('button', { name: 'Discard' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);
  });
  it('preserves fallback input and focus when the stage first fits the live host', () => {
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
      const input = screen.getByRole('textbox', { name: 'Project name' });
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

  it('resets the interactive Input independently of its configuration', () => {
    render(<ComponentPlayground slug="input" lang="en" />);
    const preview = screen.getByRole('textbox', { name: 'Project name' });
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

  it('opens the Dialog, traps preview focus and restores its trigger', () => {
    render(<ComponentPlayground slug="dialog" lang="en" />);
    const trigger = screen.getByRole('button', { name: 'Discard' });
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
  it('localizes shared labels', () => {
    render(<ComponentPlayground slug="button" lang="id" />);
    expect(screen.getByRole('button', { name: 'Salin' })).toBeVisible();
    expect(
      screen.getByRole('radiogroup', { name: 'Preset pratinjau' })
    ).toBeVisible();
  });

  it('keeps long Dart snippets collapsed with copy available and reveals the current code', () => {
    render(<ComponentPlayground slug="input" lang="en" />);
    const reveal = screen.getByRole('button', { name: 'View code' });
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
