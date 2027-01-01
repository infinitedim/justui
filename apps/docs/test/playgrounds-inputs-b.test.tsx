import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DatePickerPlayground } from '@/components/docs/playground/inputs/date-picker-playground';
import { DateRangePickerPlayground } from '@/components/docs/playground/inputs/date-range-picker-playground';
import { SliderPlayground } from '@/components/docs/playground/inputs/slider-playground';
import { TimePickerPlayground } from '@/components/docs/playground/inputs/time-picker-playground';
import { locales } from '@/lib/constants/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';

const PLAYGROUND_MDX_PATTERN =
  /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/;

describe('DatePickerPlayground', () => {
  it('renders inline default, updates variant and copy, rejects invalid drafts, and resets', () => {
    render(<DatePickerPlayground />);
    expect(screen.getByRole('group', { name: 'Event date' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/date-picker/just_date_picker.dart';"
    );
    expect(code).toHaveTextContent('value: DateTime(2025, 10, 17),');

    fireEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'dropdown' }
      )
    );
    const label = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(label, { target: { value: "Team's $" } });
    expect(code).toHaveTextContent('variant: .dropdown,');
    expect(code).toHaveTextContent("label: 'Team\\'s \\$'");

    fireEvent.change(label, { target: { value: '   ' } });
    expect(label).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveTextContent("label: 'Team\\'s \\$'");

    const trigger = screen.getByRole('button', { name: 'Select date' });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Label' })).toHaveValue(
      'Event date'
    );
    expect(code).not.toHaveTextContent('variant: .dropdown');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<DatePickerPlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('combobox', { name: t.variant })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.mode })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.label })).toBeVisible();
    expect(screen.getByRole('textbox', { name: t.placeholder })).toBeVisible();
  });
});

describe('DateRangePickerPlayground', () => {
  it('toggles presets, updates span and week start, and resets', () => {
    render(<DateRangePickerPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/date-range-picker/just_date_range_picker.dart';"
    );
    expect(code).toHaveTextContent('end: DateTime(2025, 10, 18),');

    fireEvent.click(screen.getByRole('switch', { name: 'Show presets' }));
    expect(code).toHaveTextContent(
      'presets: JustDateRangePicker.defaultPresets(),'
    );

    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '5' },
    });
    expect(code).toHaveTextContent('end: DateTime(2025, 10, 20),');

    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'First day' })).getByRole(
        'radio',
        { name: 'mon' }
      )
    );
    expect(code).toHaveTextContent('firstDayOfWeek: 1,');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(code).toHaveTextContent('end: DateTime(2025, 10, 18),');
    expect(code).not.toHaveTextContent('firstDayOfWeek: 1');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<DateRangePickerPlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.showPresets })).toBeVisible();
    expect(screen.getByRole('slider', { name: t.count })).toBeVisible();
  });
});

describe('SliderPlayground', () => {
  it('switches between single and range modes, updates props, and resets', () => {
    render(<SliderPlayground />);
    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveValue('60');
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/slider/just_slider.dart';"
    );
    expect(code).toHaveTextContent('JustSlider(');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Mode' })).getByRole(
        'radio',
        { name: 'range' }
      )
    );
    expect(code).toHaveTextContent('JustSlider.range(');
    expect(code).toHaveTextContent(
      'rangeValues: const JustRangeValues(20, 60),'
    );

    fireEvent.change(screen.getByRole('slider', { name: 'Value' }), {
      target: { value: '15' },
    });
    expect(code).toHaveTextContent(
      'rangeValues: const JustRangeValues(15, 15),'
    );

    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Tooltip' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    expect(code).toHaveTextContent('divisions: 5,');
    expect(code).toHaveTextContent('showTooltip: true,');
    expect(code).toHaveTextContent('onRangeChanged: null,');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(code).toHaveTextContent('JustSlider(');
    expect(code).not.toHaveTextContent('divisions:');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<SliderPlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.mode })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.size })).toBeVisible();
    expect(screen.getByRole('slider', { name: t.value })).toBeVisible();
  });
});

describe('TimePickerPlayground', () => {
  it('switches mode, variant, and format, updates Dart output, and resets', () => {
    render(<TimePickerPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      "import 'package:your_app/widgets/time-picker/just_time_picker.dart';"
    );
    expect(code).toHaveTextContent('mode: .spinner,');
    expect(code).toHaveTextContent('allowModeSwitch: false,');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Mode' })).getByRole(
        'radio',
        { name: 'dial' }
      )
    );
    expect(code).not.toHaveTextContent('mode: .spinner');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Value' })).getByRole(
        'radio',
        { name: '24h' }
      )
    );
    expect(code).toHaveTextContent('timeFormat: .twentyFourHour,');

    fireEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Variant' })).getByRole(
        'option',
        { name: 'modal' }
      )
    );
    expect(code).toHaveTextContent('variant: .modal,');
    const trigger = screen.getByRole('button', { name: 'Select time' });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(code).toHaveTextContent('mode: .spinner,');
    expect(code).not.toHaveTextContent('variant: .modal');
  });

  it.each(locales)('renders localized %s labels', (lang) => {
    const t = playgroundTranslations[lang];
    render(<TimePickerPlayground lang={lang} />);
    expect(screen.getByRole('button', { name: t.copy })).toBeVisible();
    expect(screen.getByRole('combobox', { name: t.variant })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.mode })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.value })).toBeVisible();
  });
});

describe('Inputs-b MDX playground placement', () => {
  it.each(locales)(
    'places %s playground blocks directly after installation',
    (locale) => {
      for (const slug of [
        'date-picker',
        'date-range-picker',
        'slider',
        'time-picker',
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
