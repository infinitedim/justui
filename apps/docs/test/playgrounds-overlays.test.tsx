import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SheetPlayground } from '@/components/docs/playground/overlays/sheet-playground';
import { ToastPlayground } from '@/components/docs/playground/overlays/toast-playground';
import { TooltipPlayground } from '@/components/docs/playground/overlays/tooltip-playground';
import { locales } from '@/lib/constants/i18n';

const OVERLAY_SLUGS = ['sheet', 'toast', 'tooltip'] as const;

function getStage(container: HTMLElement): HTMLElement {
  const stage = container.querySelector<HTMLElement>('[data-playground-stage]');
  if (!stage) throw new Error('Expected playground stage');
  return stage;
}

describe('SheetPlayground', () => {
  it('opens the sheet, traps focus, dismisses on Escape, and restores focus', () => {
    render(<SheetPlayground lang="en" />);
    const trigger = screen.getByRole('button', { name: 'Share project' });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Share project' });
    const close = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(dialog).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('updates title, direction, barrierDismissable, and Dart code while rejecting invalid drafts', () => {
    render(<SheetPlayground lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const title = screen.getByRole('textbox', { name: 'Title' });
    fireEvent.change(title, { target: { value: "O'Brien $" } });
    expect(screen.getByRole('region', { name: 'Dart' })).toHaveTextContent(
      "'O\\'Brien \\$'"
    );
    fireEvent.change(title, { target: { value: '   ' } });
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('region', { name: 'Dart' })).toHaveTextContent(
      "'O\\'Brien \\$'"
    );
    const dirGroup = screen.getByRole('radiogroup', { name: 'Direction' });
    fireEvent.click(within(dirGroup).getByRole('radio', { name: 'left' }));
    fireEvent.click(
      screen.getByRole('switch', { name: 'Dismiss on outside click' })
    );
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent('direction: .left,');
    expect(code).toHaveTextContent('barrierDismissable: false,');
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue(
      'Share project'
    );
    expect(code).toHaveTextContent('direction: .bottom,');
    expect(code).toHaveTextContent('barrierDismissable: true,');
  });

  it('localizes controls in id and cn', () => {
    const { unmount } = render(<SheetPlayground lang="id" />);
    expect(screen.getByRole('textbox', { name: 'Judul' })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: 'Arah' })).toBeVisible();
    unmount();
    render(<SheetPlayground lang="cn" />);
    expect(screen.getByRole('textbox', { name: '\u6807\u9898' })).toBeVisible();
    expect(
      screen.getByRole('radiogroup', { name: '\u65b9\u5411' })
    ).toBeVisible();
  });
});

describe('ToastPlayground', () => {
  it('opens a toast for every variant, dismisses on Escape, and restores focus', () => {
    const { container } = render(<ToastPlayground lang="en" />);
    const stage = within(getStage(container));
    const variants = ['info', 'success', 'warning', 'error'] as const;
    for (const variant of variants) {
      fireEvent.click(
        within(screen.getByRole('radiogroup', { name: 'Variant' })).getByRole(
          'radio',
          { name: variant }
        )
      );
      const trigger = stage.getByRole('button', { name: 'Save' });
      fireEvent.click(trigger);
      const status = stage.getByRole('status');
      expect(status).toHaveTextContent('Saved');
      expect(status).toHaveTextContent('Project settings updated.');
      const close = stage.getByRole('button', { name: 'Cancel' });
      expect(close).toHaveFocus();
      fireEvent.keyDown(close, { key: 'Escape' });
      expect(status).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    }
  });

  it('updates title, description, position, and Dart code and resets cleanly', () => {
    render(<ToastPlayground lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: 'Draft saved' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
      target: { value: "Saved 'v2'" },
    });
    const position = screen.getByRole('combobox', { name: 'Position' });
    fireEvent.click(position);
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Position' })).getByRole(
        'option',
        { name: 'topRight' }
      )
    );
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent('position: .topRight,');
    expect(code).toHaveTextContent("message: 'Draft saved',");
    expect(code).toHaveTextContent("description: 'Saved \\'v2\\'',");
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(code).toHaveTextContent('position: .bottomCenter,');
    expect(code).toHaveTextContent("message: 'Saved',");
  });

  it('localizes controls in id and cn', () => {
    const { unmount } = render(<ToastPlayground lang="id" />);
    expect(screen.getByRole('textbox', { name: 'Deskripsi' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Posisi' })).toBeVisible();
    unmount();
    render(<ToastPlayground lang="cn" />);
    expect(screen.getByRole('textbox', { name: '\u63cf\u8ff0' })).toBeVisible();
    expect(
      screen.getByRole('combobox', { name: '\u4f4d\u7f6e' })
    ).toBeVisible();
  });
});

describe('TooltipPlayground', () => {
  it('shows the tooltip on hover and focus and dismisses on Escape without losing focus', () => {
    const { container } = render(<TooltipPlayground lang="en" />);
    const stage = within(getStage(container));
    const trigger = stage.getByRole('button', { name: 'Copy' });
    fireEvent.mouseEnter(trigger.parentElement ?? trigger);
    expect(stage.getByRole('tooltip')).toHaveTextContent('Copy');
    fireEvent.mouseLeave(trigger.parentElement ?? trigger);
    expect(stage.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.focus(trigger);
    const tooltip = stage.getByRole('tooltip');
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(stage.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.blur(trigger);
  });

  it('updates message and preferredPosition in generated Dart and guards invalid drafts', () => {
    render(<TooltipPlayground lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const message = screen.getByRole('textbox', { name: 'Tooltip' });
    fireEvent.change(message, { target: { value: 'Copy $link' } });
    fireEvent.change(message, { target: { value: '' } });
    expect(message).toHaveAttribute('aria-invalid', 'true');
    const placement = screen.getByRole('combobox', { name: 'Placement' });
    fireEvent.click(placement);
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Placement' })).getByRole(
        'option',
        { name: 'left' }
      )
    );
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent("message: 'Copy \\$link',");
    expect(code).toHaveTextContent('preferredPosition: .left,');
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(code).toHaveTextContent("message: 'Copy',");
    expect(code).toHaveTextContent('preferredPosition: .top,');
  });

  it('localizes controls in id and cn', () => {
    const { unmount } = render(<TooltipPlayground lang="id" />);
    expect(screen.getByRole('textbox', { name: 'Tooltip' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Posisi' })).toBeVisible();
    unmount();
    render(<TooltipPlayground lang="cn" />);
    expect(screen.getByRole('textbox', { name: '\u63d0\u793a' })).toBeVisible();
    expect(
      screen.getByRole('combobox', { name: '\u65b9\u4f4d' })
    ).toBeVisible();
  });
});

describe('Overlay playground MDX placement', () => {
  it.each(locales)(
    'places %s overlay playgrounds directly after installation',
    (locale) => {
      for (const slug of OVERLAY_SLUGS) {
        const file = resolve(
          __dirname,
          `../content/docs/${locale}/components/${slug}.mdx`
        );
        const body = readFileSync(file, 'utf-8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const playground = afterInstall?.match(
          /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/
        );
        expect(playground?.slice(1), file).toEqual([slug, locale]);
      }
    }
  );
});
