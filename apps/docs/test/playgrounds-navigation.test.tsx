import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BottomNavPlayground } from '@/components/docs/playground/navigation/bottom-nav-playground';
import { BreadcrumbPlayground } from '@/components/docs/playground/navigation/breadcrumb-playground';
import { SidebarPlayground } from '@/components/docs/playground/navigation/sidebar-playground';
import { TabsPlayground } from '@/components/docs/playground/navigation/tabs-playground';
import { locales } from '@/lib/constants/i18n';

const radioGroup = (name: string) =>
  within(screen.getByRole('radiogroup', { name }));

describe('BottomNavPlayground and BreadcrumbPlayground', () => {
  it('configures BottomNavPlayground, clamps selected index, and resets', () => {
    render(<BottomNavPlayground lang="en" />);
    expect(screen.getByRole('button', { name: 'Home' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Search' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeVisible();

    fireEvent.click(
      radioGroup('Variant').getByRole('radio', { name: 'floating' })
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '5' },
    });
    expect(screen.getByRole('button', { name: 'Files' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeVisible();

    fireEvent.change(screen.getByRole('slider', { name: 'Selected' }), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Show labels' }));
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/bottom-nav/just_bottom_nav.dart'
    );
    expect(code).toHaveTextContent('variant: .floating,');
    expect(code).toHaveTextContent('showLabels: false,');
    expect(code).toHaveTextContent('int _selectedIndex = 4;');

    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '3' },
    });
    expect(code).toHaveTextContent('int _selectedIndex = 2;');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.queryByRole('button', { name: 'Files' })).toBeNull();
  });

  it('configures BreadcrumbPlayground, collapses trail, and guards invalid text', () => {
    render(<BreadcrumbPlayground lang="en" />);
    expect(screen.getByText('lib')).toBeVisible();
    expect(screen.getByText('widgets')).toBeVisible();
    expect(screen.getByText('button')).toBeVisible();
    // Full 344px Flutter view height keeps the collapsed portal dropdown unclipped.
    expect(document.querySelector('[data-live-part="breadcrumb"]')).toHaveClass(
      'min-h-86'
    );

    fireEvent.change(screen.getByRole('slider', { name: 'Count' }), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByRole('slider', { name: 'Max visible' }), {
      target: { value: '3' },
    });
    expect(screen.getByText('...')).toBeVisible();

    const labelInput = screen.getByRole('textbox', { name: 'Label' });
    fireEvent.change(labelInput, { target: { value: "item's $" } });
    expect(screen.getByText("item's $")).toBeVisible();
    fireEvent.change(labelInput, { target: { value: '   ' } });
    expect(labelInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText("item's $")).toBeVisible();

    fireEvent.click(
      radioGroup('Variant').getByRole('radio', { name: 'slash' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/breadcrumb/just_breadcrumb.dart'
    );
    expect(code).toHaveTextContent('maxItems: 3,');
    expect(code).toHaveTextContent("'item\\'s \\$'");
    expect(code).not.toHaveTextContent('separator:');

    fireEvent.click(screen.getByRole('switch', { name: 'Icon' }));
    expect(code).toHaveTextContent('Icons.folder_outlined');
    expect(code).toHaveTextContent('Icons.code');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByText('button')).toBeVisible();
    expect(screen.queryByText('...')).toBeNull();
  });
});

describe('SidebarPlayground and TabsPlayground', () => {
  it('configures SidebarPlayground variants, collapse, header, footer, and width', () => {
    render(<SidebarPlayground lang="en" />);
    expect(screen.getByRole('button', { name: 'Overview' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Components' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    fireEvent.click(
      radioGroup('Variant').getByRole('radio', { name: 'default' })
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Header' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Footer' }));
    expect(screen.getByText('JustUI')).toBeVisible();
    expect(screen.getByText('v0.1.0')).toBeVisible();

    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.change(screen.getByRole('slider', { name: 'Size' }), {
      target: { value: '260' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Collapsed' }));
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/sidebar/just_sidebar.dart'
    );
    expect(code).not.toHaveTextContent('variant:');
    expect(code).toHaveTextContent('isCollapsed: true,');
    expect(code).toHaveTextContent("header: const Text('JustUI'),");
    expect(code).toHaveTextContent("footer: const Text('v0.1.0'),");

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('button', { name: 'Components' })).toBeVisible();
    expect(screen.queryByText('JustUI')).toBeNull();
  });

  it('configures TabsPlayground variants, content, icons, and disabled state', () => {
    render(<TabsPlayground lang="en" />);
    expect(screen.getByRole('tab', { name: 'Account' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Billing' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Team' })).toBeVisible();

    fireEvent.click(radioGroup('Variant').getByRole('radio', { name: 'pill' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show content' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Icon' }));
    fireEvent.click(screen.getByText('Advanced options'));
    fireEvent.change(screen.getByRole('slider', { name: 'Selected' }), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Disabled' }));
    fireEvent.click(screen.getByRole('button', { name: 'View code' }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/tabs/just_tabs.dart'
    );
    expect(code).toHaveTextContent('variant: .pill,');
    expect(code).not.toHaveTextContent('showContent: false,');
    expect(code).toHaveTextContent('enabled: false,');
    expect(code).toHaveTextContent('initialIndex: 1,');
    expect(code).toHaveTextContent('Icons.person_outline');

    fireEvent.click(screen.getByRole('button', { name: 'Reset props' }));
    expect(screen.getByRole('tab', { name: 'Account' })).toBeVisible();
  });
});

describe('Navigation playground localization and MDX', () => {
  it('renders localized playground controls and installs all MDX pages', () => {
    render(<BottomNavPlayground lang="id" />);
    expect(screen.getByRole('button', { name: 'Salin' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Beranda' })).toBeVisible();

    const slugs = ['bottom-nav', 'breadcrumb', 'sidebar', 'tabs'] as const;
    for (const locale of locales) {
      for (const slug of slugs) {
        const file = resolve(
          __dirname,
          `../content/docs/${locale}/components/${slug}.mdx`
        );
        const body = readFileSync(file, 'utf8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const playground = afterInstall?.match(
          /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/
        );
        expect(playground?.slice(1), file).toEqual([slug, locale]);
      }
    }
  });
});
