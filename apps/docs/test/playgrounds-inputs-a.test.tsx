import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CheckboxPlayground } from '@/components/docs/playground/inputs/checkbox-playground';
import { RadioGroupPlayground } from '@/components/docs/playground/inputs/radio-group-playground';
import { RadioPlayground } from '@/components/docs/playground/inputs/radio-playground';
import { SelectPlayground } from '@/components/docs/playground/inputs/select-playground';
import { SwitchPlayground } from '@/components/docs/playground/inputs/switch-playground';
import { locales } from '@/lib/constants/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';

const PLAYGROUND_MDX_PATTERN =
  /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/;

describe('CheckboxPlayground', () => {
  it('renders defaults, updates props, handles indeterminate, and resets', () => {
    render(<CheckboxPlayground />);
    const preview = screen.getByRole('checkbox', {
      name: 'Remember this device',
    });
    expect(preview).toBeChecked();
    expect(preview).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/checkbox/just_checkbox.dart';"
    );
    expect(code).toHaveTextContent('bool? _value = true;');
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('isDisabled:');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'lg' }
      )
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Stay's $" } });
    expect(code).toHaveTextContent('size: .lg,');
    expect(code).toHaveTextContent("label: Text('Stay\\'s \\$'),");

    fireEvent.change(label, { target: { value: '   ' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: Text('Stay\\'s \\$'),");

    fireEvent.click(screen.getByRole('switch', { name: 'Indeterminate' }));
    expect(code).toHaveTextContent('bool? _value = null;');
    const mixed = screen.getByRole('checkbox', { name: "Stay's $" });
    expect(mixed).toHaveProperty('indeterminate', true);
    fireEvent.click(mixed);
    expect(mixed).toHaveProperty('indeterminate', false);
    expect(mixed).toBeChecked();

    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    expect(screen.getByRole('checkbox', { name: "Stay's $" })).toBeDisabled();
    expect(code).toHaveTextContent('isDisabled: true,');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(
      screen.getByRole('checkbox', { name: 'Remember this device' })
    ).toBeChecked();
    expect(code).toHaveTextContent('bool? _value = true;');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<CheckboxPlayground lang={lang} />);
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.checked })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.indeterminate })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('RadioPlayground', () => {
  it('renders defaults, updates props, rejects invalid drafts, and resets', () => {
    render(<RadioPlayground />);
    const preview = screen.getByRole('radio', { name: 'Weekly' });
    expect(preview).toBeChecked();
    expect(preview).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/radio/just_radio.dart';"
    );
    expect(code).toHaveTextContent('bool _selected = true;');
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('isDisabled:');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'sm' }
      )
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Plan's $" } });
    fireEvent.click(screen.getByRole('switch', { name: 'Selected' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));

    const updated = screen.getByRole('radio', { name: "Plan's $" });
    expect(updated).not.toBeChecked();
    expect(updated).toBeDisabled();
    expect(code).toHaveTextContent('size: .sm,');
    expect(code).toHaveTextContent('bool _selected = false;');
    expect(code).toHaveTextContent('isDisabled: true,');
    expect(code).toHaveTextContent("label: Text('Plan\\'s \\$'),");

    fireEvent.change(label, { target: { value: '' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: Text('Plan\\'s \\$'),");

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('radio', { name: 'Weekly' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Weekly' })).toBeEnabled();
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<RadioPlayground lang={lang} />);
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.selected })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('RadioGroupPlayground', () => {
  it('renders defaults, updates direction/value/label/disabled, and resets', () => {
    render(<RadioGroupPlayground />);
    const group = screen.getByRole('radiogroup', { name: 'Frequency' });
    expect(within(group).getByRole('radio', { name: 'Weekly' })).toBeChecked();
    expect(
      within(group).getByRole('radio', { name: 'Monthly' })
    ).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/radio-group/just_radio_group.dart';"
    );
    expect(code).not.toHaveTextContent('direction: .vertical');
    expect(code).not.toHaveTextContent('isDisabled:');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Direction' })).getByRole(
        'radio',
        { name: 'horizontal' }
      )
    );
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Value' })).getByRole(
        'radio',
        { name: 'monthly' }
      )
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Billing's $" } });
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));

    const updatedGroup = screen.getByRole('radiogroup', {
      name: "Billing's $",
    });
    expect(
      within(updatedGroup).getByRole('radio', { name: 'Monthly' })
    ).toBeChecked();
    expect(
      within(updatedGroup).getByRole('radio', { name: 'Monthly' })
    ).toBeDisabled();
    expect(code).toHaveTextContent('direction: .horizontal,');
    expect(code).toHaveTextContent("String _selected = 'monthly';");
    expect(code).toHaveTextContent("label: 'Billing\\'s \\$',");
    expect(code).toHaveTextContent('isDisabled: true,');

    fireEvent.change(label, { target: { value: '  ' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: 'Billing\\'s \\$',");

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(
      within(screen.getByRole('radiogroup', { name: 'Frequency' })).getByRole(
        'radio',
        { name: 'Weekly' }
      )
    ).toBeChecked();
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<RadioGroupPlayground lang={lang} />);
    expect(screen.getByRole('radiogroup', { name: t.direction })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.value })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('SelectPlayground', () => {
  it('renders defaults, updates props including advanced options, and resets', () => {
    render(<SelectPlayground />);
    const preview = screen.getByRole('combobox', { name: 'Frequency' });
    expect(preview).toHaveValue('Weekly');
    expect(preview).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/select/just_select.dart';"
    );
    expect(code).toHaveTextContent("String? _value = 'weekly';");
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('searchable:');
    expect(code).not.toHaveTextContent('enabled: false');
    expect(code).not.toHaveTextContent('errorText:');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'lg' }
      )
    );
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Value' })).getByRole(
        'radio',
        { name: 'none' }
      )
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Placeholder' }), {
      target: { value: "Pick's $" },
    });
    expect(screen.getByRole('combobox', { name: 'Frequency' })).toHaveValue(
      "Pick's $"
    );
    expect(code).toHaveTextContent('String? _value = null;');
    expect(code).toHaveTextContent("placeholder: 'Pick\\'s \\$',");
    expect(code).toHaveTextContent('size: .lg,');

    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.click(screen.getByRole('switch', { name: 'Searchable' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Error' }));

    expect(screen.getByRole('combobox', { name: 'Frequency' })).toBeDisabled();
    expect(screen.getByText('Select a frequency.')).toBeVisible();
    expect(code).toHaveTextContent('searchable: true,');
    expect(code).toHaveTextContent('enabled: false,');
    expect(code).toHaveTextContent("errorText: 'Select a frequency.',");

    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: '' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: 'Frequency',");

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('combobox', { name: 'Frequency' })).toHaveValue(
      'Weekly'
    );
    expect(screen.getByRole('combobox', { name: 'Frequency' })).toBeEnabled();
    expect(screen.queryByText('Select a frequency.')).not.toBeInTheDocument();
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<SelectPlayground lang={lang} />);
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.value })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.placeholder })).toBeVisible();
    expect(screen.getByText(t.advanced)).toBeVisible();
  });
});

describe('SwitchPlayground', () => {
  it('renders defaults, updates props, rejects invalid drafts, and resets', () => {
    render(<SwitchPlayground />);
    const preview = screen.getByRole('switch', { name: 'Wi-Fi' });
    expect(preview).toBeChecked();
    expect(preview).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/switch/just_switch.dart';"
    );
    expect(code).toHaveTextContent('bool _value = true;');
    expect(code).not.toHaveTextContent('size: .md');
    expect(code).not.toHaveTextContent('isDisabled:');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'sm' }
      )
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Sync's $" } });
    fireEvent.click(screen.getByRole('switch', { name: 'Checked' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));

    const updated = screen.getByRole('switch', { name: "Sync's $" });
    expect(updated).not.toBeChecked();
    expect(updated).toBeDisabled();
    expect(code).toHaveTextContent('size: .sm,');
    expect(code).toHaveTextContent('bool _value = false;');
    expect(code).toHaveTextContent('isDisabled: true,');
    expect(code).toHaveTextContent("label: Text('Sync\\'s \\$'),");

    fireEvent.change(label, { target: { value: '   ' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: Text('Sync\\'s \\$'),");

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('switch', { name: 'Wi-Fi' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Wi-Fi' })).toBeEnabled();
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<SwitchPlayground lang={lang} />);
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.checked })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.disabled })).toBeVisible();
  });
});

describe('Inputs-a MDX playground placement', () => {
  it.each(locales)(
    'places %s playground blocks directly after installation',
    (locale) => {
      for (const slug of [
        'checkbox',
        'radio',
        'radio-group',
        'select',
        'switch',
      ] as const) {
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
