import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IconButtonPlayground } from '@/components/docs/playground/actions/icon-button-playground';
import { TogglePlayground } from '@/components/docs/playground/actions/toggle-playground';
import { locales } from '@/lib/constants/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';

const PLAYGROUND_MDX_PATTERN =
  /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/;

describe('IconButtonPlayground', () => {
  it('renders the default icon button and omits JustIconButton defaults in Dart', () => {
    render(<IconButtonPlayground />);
    const previewButton = screen.getByRole('button', { name: 'Add' });
    expect(previewButton).toBeVisible();
    expect(previewButton).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Variant' })).toHaveTextContent(
      'secondary'
    );
    expect(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'md' }
      )
    ).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/icon-button/just_icon_button.dart';"
    );
    expect(code).toHaveTextContent('variant: .secondary,');
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('isLoading:');
    expect(code).not.toHaveTextContent('isDisabled:');
  });

  it('updates preview and Dart code on prop edits, rejects invalid drafts, and resets', () => {
    render(<IconButtonPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'destructive' }
      )
    );
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'xl' }
      )
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Icon' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Icon' })).getByRole(
        'option',
        { name: 'delete' }
      )
    );

    const tooltip = screen.getByRole('textbox', { name: 'Tooltip' });
    fireEvent.change(tooltip, { target: { value: "Delete's $" } });
    const previewButton = screen.getByRole('button', { name: "Delete's $" });
    expect(previewButton).toBeVisible();

    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent('Icons.delete_outline');
    expect(code).toHaveTextContent("tooltip: 'Delete\\'s \\$'");
    expect(code).toHaveTextContent('variant: .destructive,');
    expect(code).toHaveTextContent('size: .xl,');

    fireEvent.change(tooltip, { target: { value: '   ' } });
    expect(tooltip).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: "Delete's $" })).toBeVisible();
    expect(code).toHaveTextContent("tooltip: 'Delete\\'s \\$'");

    fireEvent.click(screen.getByRole('switch', { name: 'Loading' }));
    const busyButton = screen.getByRole('button', { name: "Delete's $" });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toHaveAttribute('aria-busy', 'true');
    expect(code).toHaveTextContent('isLoading: true,');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Tooltip' })).toHaveValue('Add');
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled();
    expect(code).toHaveTextContent('Icons.add');
    expect(code).not.toHaveTextContent('isLoading:');
  });
});

describe('IconButtonPlayground localization', () => {
  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<IconButtonPlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('combobox', { name: t.variant })).toBeVisible();
    expect(screen.getByRole('combobox', { name: t.icon })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.tooltip })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.loading })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('TogglePlayground', () => {
  it('renders the default toggle and omits JustToggle defaults in Dart', () => {
    render(<TogglePlayground />);
    const toggle = screen.getByRole('button', { name: 'Bold' });
    expect(toggle).toBeVisible();
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/toggle/just_toggle.dart';"
    );
    expect(code).toHaveTextContent('selected: true,');
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('enabled: false');
  });

  it('updates preview and Dart code on prop edits, rejects invalid drafts, and resets', () => {
    render(<TogglePlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'lg' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Selected' }));
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Bold's $" } });

    const toggle = screen.getByRole('button', { name: "Bold's $" });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent('selected: false,');
    expect(code).toHaveTextContent('size: .lg,');
    expect(code).toHaveTextContent("semanticLabel: 'Bold\\'s \\$'");

    fireEvent.change(label, { target: { value: '' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: "Bold's $" })).toBeVisible();
    expect(code).toHaveTextContent("semanticLabel: 'Bold\\'s \\$'");

    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    expect(screen.getByRole('button', { name: "Bold's $" })).toBeDisabled();
    expect(code).toHaveTextContent('enabled: false,');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Label' })).toHaveValue('Bold');
    const resetToggle = screen.getByRole('button', { name: 'Bold' });
    expect(resetToggle).toBeEnabled();
    expect(resetToggle).toHaveAttribute('aria-pressed', 'true');
    expect(code).toHaveTextContent('selected: true,');
    expect(code).not.toHaveTextContent('enabled: false');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<TogglePlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.selected })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('Actions MDX playground placement', () => {
  it.each(locales)(
    'places %s playground blocks directly after installation',
    (locale) => {
      for (const slug of ['icon-button', 'toggle'] as const) {
        const file = resolve(
          __dirname,
          `../content/docs/${locale}/components/${slug}.mdx`
        );
        const body = readFileSync(file, 'utf-8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const match = afterInstall?.match(PLAYGROUND_MDX_PATTERN);
        expect(match?.slice(1), file).toEqual([slug, locale]);
      }
    }
  );
});
