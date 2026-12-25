import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AccordionPlayground } from '@/components/docs/playground/display/accordion-playground';
import { AvatarGroupPlayground } from '@/components/docs/playground/display/avatar-group-playground';
import { AvatarPlayground } from '@/components/docs/playground/display/avatar-playground';
import { BadgePlayground } from '@/components/docs/playground/display/badge-playground';
import { CardPlayground } from '@/components/docs/playground/display/card-playground';
import { locales } from '@/lib/constants/i18n';

const SLUGS = ['accordion', 'avatar', 'avatar-group', 'badge', 'card'] as const;

describe('Display-A MDX placement', () => {
  it('places each playground directly after justui add across en, id, and cn', () => {
    for (const lang of locales) {
      for (const slug of SLUGS) {
        const file = resolve(
          __dirname,
          `../content/docs/${lang}/components/${slug}.mdx`
        );
        const body = readFileSync(file, 'utf8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const match = afterInstall?.match(
          /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/
        );
        expect(match?.slice(1), file).toEqual([slug, lang]);
      }
    }
  });
});

describe('AccordionPlayground', () => {
  it('toggles single vs multiple expansion, variant, disabled, and escapes Dart strings', () => {
    render(<AccordionPlayground lang="en" />);
    const first = screen.getByRole('button', { name: 'What is a runner?' });
    const second = screen.getByRole('button', { name: 'Theme presets' });
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(second);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('button', { name: 'What is a runner?' })
    ).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(screen.getByRole('switch', { name: 'Multiple' }));
    const firstMulti = screen.getByRole('button', {
      name: 'What is a runner?',
    });
    const secondMulti = screen.getByRole('button', { name: 'Theme presets' });
    fireEvent.click(firstMulti);
    fireEvent.click(secondMulti);
    expect(firstMulti).toHaveAttribute('aria-expanded', 'true');
    expect(secondMulti).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Variant' })).getByRole(
        'radio',
        { name: 'contained' }
      )
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: "FAQ's $" },
    });
    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    expect(screen.getByRole('button', { name: "FAQ's $" })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/accordion/just_accordion.dart'
    );
    expect(code).toHaveTextContent('variant: .contained,');
    expect(code).toHaveTextContent('allowMultiple: true,');
    expect(code).toHaveTextContent("title: 'FAQ\\'s \\$',");
    expect(code).toHaveTextContent('enabled: false,');
  });

  it('keeps invalid title drafts out of preview and resets cleanly', () => {
    render(<AccordionPlayground lang="en" />);
    const titleInput = screen.getByRole('textbox', { name: 'Title' });
    fireEvent.change(titleInput, { target: { value: '   ' } });
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByRole('button', { name: 'What is a runner?' })
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue(
      'What is a runner?'
    );
  });
});

describe('AvatarPlayground and AvatarGroupPlayground', () => {
  it('updates avatar initials, shape, size, and presence dot with localized chrome', () => {
    render(<AvatarPlayground lang="id" />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Inisial' }), {
      target: { value: 'Ada Lovelace' },
    });
    expect(screen.getByText('AL')).toBeVisible();
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Bentuk' })).getByRole(
        'radio',
        { name: 'rounded' }
      )
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Ukuran' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Ukuran' })).getByRole(
        'option',
        { name: 'lg' }
      )
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Status' })).getByRole(
        'option',
        { name: 'online' }
      )
    );
    expect(screen.getByRole('img', { name: 'online' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat kode' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/avatar/just_avatar.dart'
    );
    expect(code).toHaveTextContent("name: 'Ada Lovelace',");
    expect(code).toHaveTextContent('size: .lg,');
    expect(code).toHaveTextContent('shape: .rounded,');
    expect(code).toHaveTextContent('statusDot: .online,');
  });

  it('updates avatar group count, max visible overflow, and size', () => {
    render(<AvatarGroupPlayground lang="en" />);
    expect(screen.getByText('+1')).toBeVisible();
    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '6' },
    });
    fireEvent.change(screen.getByRole('slider', { name: 'Max visible' }), {
      target: { value: '2' },
    });
    expect(screen.getByText('+4')).toBeVisible();
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Size' })).getByRole(
        'radio',
        { name: 'lg' }
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/avatar-group/just_avatar_group.dart'
    );
    expect(code).toHaveTextContent('maxDisplay: 2,');
    expect(code).toHaveTextContent('size: .lg,');
  });
});

describe('BadgePlayground and CardPlayground', () => {
  it('supports badge variants, dismiss flow, dot pulse, and valid Dart output', () => {
    render(<BadgePlayground lang="en" />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Label' }), {
      target: { value: 'Beta' },
    });
    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.click(screen.getByRole('switch', { name: 'Icon' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Dismissible' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismissible' }));
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();
    const restore = screen
      .getAllByRole('button', { name: 'Reset props' })
      .find((btn) => !btn.closest('.border-b'));
    if (!restore) throw new Error('Expected restore button');
    fireEvent.click(restore);
    expect(screen.getByText('Beta')).toBeVisible();

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Variant' })).getByRole(
        'radio',
        { name: 'dot' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Animated' }));
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/badge/just_badge.dart'
    );
    expect(code).toHaveTextContent('variant: .dot,');
    expect(code).toHaveTextContent('pulse: true,');
    expect(code).not.toHaveTextContent('label:');
  });

  it('updates card variant, header, footer, interactive action, and cn labels', () => {
    render(<CardPlayground lang="cn" />);
    fireEvent.click(
      within(
        screen.getByRole('radiogroup', { name: '\u6837\u5f0f' })
      ).getByRole('radio', { name: 'outlined' })
    );
    fireEvent.click(screen.getByRole('switch', { name: '\u64cd\u4f5c' }));
    fireEvent.click(screen.getByText('\u9ad8\u7ea7\u9009\u9879'));
    fireEvent.click(screen.getByRole('switch', { name: '\u9875\u5934' }));
    fireEvent.click(screen.getByRole('switch', { name: '\u9875\u811a' }));
    expect(screen.getByText('\u4fdd\u5b58')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '\u67e5\u770b\u4ee3\u7801' })
    );
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/card/just_card.dart'
    );
    expect(code).toHaveTextContent('variant: .outlined,');
    expect(code).toHaveTextContent('header: const JustCardTitle');
    expect(code).toHaveTextContent('footer: const Text');
    expect(code).toHaveTextContent('onTap: () {},');
  });
});
