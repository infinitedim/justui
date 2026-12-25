import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ResizablePlayground } from '@/components/docs/playground/layout/resizable-playground';
import { ScrollAreaPlayground } from '@/components/docs/playground/layout/scroll-area-playground';
import { SeparatorPlayground } from '@/components/docs/playground/layout/separator-playground';
import { locales } from '@/lib/constants/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';

const LAYOUT_SLUGS = ['resizable', 'scroll-area', 'separator'] as const;

describe('Layout playgrounds MDX placement', () => {
  it.each(locales)(
    'places %s layout playgrounds directly after installation',
    (locale) => {
      for (const slug of LAYOUT_SLUGS) {
        const file = resolve(
          __dirname,
          `../content/docs/${locale}/components/${slug}.mdx`
        );
        const body = readFileSync(file, 'utf-8');
        const afterInstall = body.split(`justui add ${slug}\n\`\`\``)[1];
        const match = afterInstall?.match(
          /^\n\n## [^\n]+\n(?:\n[^\n]+\n)?\n<ComponentPlayground slug="([^"]+)" lang="([^"]+)" \/>/
        );
        expect(match?.slice(1), file).toEqual([slug, locale]);
      }
    }
  );
});

describe('ResizablePlayground', () => {
  it('renders localized labels and updates Dart code when props change', () => {
    render(<ResizablePlayground lang="id" />);
    const t = playgroundTranslations.id;
    expect(screen.getByRole('radiogroup', { name: t.direction })).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: t.variant })).toBeVisible();
    expect(screen.getByRole('switch', { name: t.collapsible })).toBeVisible();

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.direction })).getByRole(
        'radio',
        { name: 'vertical' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: t.collapsible }));
    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/resizable/just_resizable.dart'
    );
    expect(code).toHaveTextContent('direction: .vertical');
    expect(code).toHaveTextContent('collapsible: true');
    expect(code).toHaveTextContent('doubleTapBehavior: .toggle');

    const separator = screen.getByRole('separator');
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal');
    fireEvent.keyDown(separator, { key: 'ArrowDown' });
    expect(separator).toHaveAttribute('aria-valuenow', '45');
    fireEvent.keyDown(separator, { key: 'Enter' });
    expect(separator).toHaveAttribute('aria-valuenow', '0');

    fireEvent.click(screen.getByRole('button', { name: t.reset }));
    expect(screen.getByRole('region', { name: 'Dart' })).not.toHaveTextContent(
      'direction: .vertical'
    );
  });

  it('localizes cn controls and matches handleVariant serialization', () => {
    render(<ResizablePlayground lang="cn" />);
    const t = playgroundTranslations.cn;
    expect(screen.getByRole('radiogroup', { name: t.variant })).toBeVisible();
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.variant })).getByRole(
        'radio',
        { name: 'line' }
      )
    );
    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    expect(screen.getByRole('region', { name: 'Dart' })).not.toHaveTextContent(
      'handleVariant:'
    );
  });
});

describe('ScrollAreaPlayground', () => {
  it('toggles scrollbar, fadeEdges, fadeMode, direction, and updates Dart', () => {
    render(<ScrollAreaPlayground lang="en" />);
    const t = playgroundTranslations.en;
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.direction })).getByRole(
        'radio',
        { name: 'horizontal' }
      )
    );
    fireEvent.change(screen.getByRole('slider', { name: t.count }), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('switch', { name: t.showScrollbars }));
    fireEvent.click(screen.getByRole('switch', { name: t.fadeEdges }));
    fireEvent.click(screen.getByText(t.advanced));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.mode })).getByRole(
        'radio',
        { name: 'mask' }
      )
    );

    const region = screen.getByRole('region', {
      name: 'Scrollable component paths',
    });
    expect(region).toBeVisible();
    expect(region).toHaveTextContent('lib/widgets/switch/');
    expect(region).toHaveClass(
      'scrollbar-none',
      '[&::-webkit-scrollbar]:hidden'
    );

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/scroll-area/just_scroll_area.dart'
    );
    expect(code).toHaveTextContent('direction: .horizontal');
    expect(code).toHaveTextContent('showScrollbar: false');
    expect(code).toHaveTextContent('fadeEdges: true');
    expect(code).toHaveTextContent('fadeMode: .mask');
    expect(code).toHaveTextContent('child: Row(');
  });

  it('supports id and cn locales', () => {
    const { unmount } = render(<ScrollAreaPlayground lang="id" />);
    expect(
      screen.getByRole('switch', {
        name: playgroundTranslations.id.showScrollbars,
      })
    ).toBeVisible();
    unmount();
    render(<ScrollAreaPlayground lang="cn" />);
    expect(
      screen.getByRole('switch', {
        name: playgroundTranslations.cn.showScrollbars,
      })
    ).toBeVisible();
  });
});

describe('SeparatorPlayground', () => {
  it('toggles direction, thickness, label, and rejects invalid drafts', () => {
    render(<SeparatorPlayground lang="en" />);
    const t = playgroundTranslations.en;
    expect(screen.getByRole('separator')).toHaveAttribute(
      'aria-orientation',
      'vertical'
    );

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.direction })).getByRole(
        'radio',
        { name: 'horizontal' }
      )
    );
    fireEvent.change(screen.getByRole('slider', { name: t.thickness }), {
      target: { value: '2.5' },
    });
    fireEvent.click(screen.getByRole('switch', { name: t.showLabel }));
    const labelInput = screen.getByRole('textbox', { name: t.label });
    fireEvent.change(labelInput, { target: { value: "A'B" } });
    fireEvent.change(labelInput, { target: { value: '   ' } });
    expect(labelInput).toHaveAttribute('aria-invalid', 'true');

    const separator = screen.getByRole('separator', { name: "A'B" });
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal');

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/separator/just_separator.dart'
    );
    expect(code).toHaveTextContent('thickness: 2.5');
    expect(code).toHaveTextContent("label: 'A\\'B'");
    expect(code).not.toHaveTextContent('direction: .vertical');

    fireEvent.click(screen.getByRole('button', { name: t.reset }));
    expect(screen.getByRole('separator')).toHaveAttribute(
      'aria-orientation',
      'vertical'
    );
  });

  it('supports id and cn locales', () => {
    const { unmount } = render(<SeparatorPlayground lang="id" />);
    expect(
      screen.getByRole('switch', {
        name: playgroundTranslations.id.showLabels,
      })
    ).toBeVisible();
    unmount();
    render(<SeparatorPlayground lang="cn" />);
    expect(
      screen.getByRole('switch', {
        name: playgroundTranslations.cn.showLabels,
      })
    ).toBeVisible();
  });
});
