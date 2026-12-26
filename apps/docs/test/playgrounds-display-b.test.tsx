import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CarouselPlayground } from '@/components/docs/playground/display/carousel-playground';
import { ProgressPlayground } from '@/components/docs/playground/display/progress-playground';
import { SkeletonPlayground } from '@/components/docs/playground/display/skeleton-playground';
import { TablePlayground } from '@/components/docs/playground/display/table-playground';
import { locales } from '@/lib/constants/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';

const DISPLAY_B_SLUGS = ['carousel', 'progress', 'skeleton', 'table'] as const;

describe('Display-B playgrounds MDX placement', () => {
  it.each(locales)(
    'places %s display-b playgrounds directly after installation',
    (locale) => {
      for (const slug of DISPLAY_B_SLUGS) {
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

describe('CarouselPlayground', () => {
  it('supports dots, arrows, fraction, loop, autoPlay, and Dart serialization', () => {
    render(<CarouselPlayground lang="en" />);
    const t = playgroundTranslations.en;
    expect(screen.getByText('Slide 1 of 3')).toBeVisible();

    fireEvent.change(screen.getByRole('slider', { name: t.count }), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('switch', { name: t.showArrows }));
    fireEvent.click(screen.getByRole('switch', { name: t.loop }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous value' }));
    expect(screen.getByText('Slide 4 of 4')).toBeVisible();

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.mode })).getByRole(
        'radio',
        { name: 'fraction' }
      )
    );
    expect(screen.getByText('4 / 4')).toBeVisible();

    fireEvent.click(screen.getByText(t.advanced));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.transition })).getByRole(
        'radio',
        { name: 'fade' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: t.autoPlay }));

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/carousel/just_carousel.dart'
    );
    expect(code).toHaveTextContent('indicator: .fraction');
    expect(code).toHaveTextContent('showArrows: true');
    expect(code).toHaveTextContent('transition: .fade');
    expect(code).toHaveTextContent(
      'autoScroll: const JustCarouselAutoScroll()'
    );
    expect(code).not.toHaveTextContent('loop: false');

    fireEvent.click(screen.getByRole('button', { name: t.reset }));
    expect(screen.getByText('Slide 1 of 3')).toBeVisible();
  });

  it('localizes id and cn controls', () => {
    const { unmount } = render(<CarouselPlayground lang="id" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.id.showArrows })
    ).toBeVisible();
    unmount();
    render(<CarouselPlayground lang="cn" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.cn.showArrows })
    ).toBeVisible();
  });
});

describe('ProgressPlayground', () => {
  it('updates linear, circular, indeterminate, label validation, and Dart code', () => {
    render(<ProgressPlayground lang="en" />);
    const t = playgroundTranslations.en;
    const bar = screen.getByRole('progressbar', { name: 'Uploading' });
    expect(bar).toHaveAttribute('aria-valuenow', '65');

    const valueSlider = screen.getByRole('slider', { name: t.value });
    expect(valueSlider).toHaveAttribute('step', '1');
    fireEvent.change(valueSlider, {
      target: { value: '37' },
    });
    expect(bar).toHaveAttribute('aria-valuenow', '37');

    fireEvent.change(valueSlider, {
      target: { value: '80' },
    });
    const labelInput = screen.getByRole('textbox', { name: t.label });
    fireEvent.change(labelInput, { target: { value: "Sync'd" } });
    fireEvent.change(labelInput, { target: { value: '   ' } });
    expect(labelInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.variant })).getByRole(
        'radio',
        { name: 'circular' }
      )
    );
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.size })).getByRole(
        'radio',
        { name: 'lg' }
      )
    );
    expect(screen.getByRole('progressbar', { name: "Sync'd" })).toHaveAttribute(
      'aria-valuenow',
      '80'
    );

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/progress/just_progress.dart'
    );
    expect(code).toHaveTextContent('JustProgress.circular(');
    expect(code).toHaveTextContent('value: 0.8');
    expect(code).toHaveTextContent('size: .lg');
    expect(code).toHaveTextContent("Text('Sync\\'d')");

    fireEvent.click(screen.getByRole('switch', { name: t.loading }));
    expect(
      screen.getByRole('progressbar', { name: "Sync'd" })
    ).not.toHaveAttribute('aria-valuenow');
  });

  it('localizes id and cn controls', () => {
    const { unmount } = render(<ProgressPlayground lang="id" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.id.showLabels })
    ).toBeVisible();
    unmount();
    render(<ProgressPlayground lang="cn" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.cn.showLabels })
    ).toBeVisible();
  });
});

describe('SkeletonPlayground', () => {
  it('switches shape, loading, animated, count, and Dart imports', () => {
    render(<SkeletonPlayground lang="en" />);
    const t = playgroundTranslations.en;

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/skeleton/just_skeleton.dart'
    );
    expect(code).toHaveTextContent(
      'package:your_app/widgets/skeleton/just_skeleton_style.dart'
    );

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.shape })).getByRole(
        'radio',
        { name: 'circle' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: t.animated }));
    expect(code).toHaveTextContent('JustSkeleton.circle(size: 40)');
    expect(code).not.toHaveTextContent('just_skeleton_style.dart');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.shape })).getByRole(
        'radio',
        { name: 'composite' }
      )
    );
    fireEvent.click(screen.getByRole('switch', { name: t.loading }));
    expect(screen.getByText('Files')).toBeVisible();
    expect(code).toHaveTextContent('loading: false');
  });

  it('localizes id and cn controls', () => {
    const { unmount } = render(<SkeletonPlayground lang="id" />);
    expect(
      screen.getByRole('radiogroup', { name: playgroundTranslations.id.shape })
    ).toBeVisible();
    unmount();
    render(<SkeletonPlayground lang="cn" />);
    expect(
      screen.getByRole('radiogroup', { name: playgroundTranslations.cn.shape })
    ).toBeVisible();
  });
});

describe('TablePlayground', () => {
  it('supports variants, sorting, row selection, stickyHeader, and Dart output', () => {
    render(<TablePlayground lang="en" />);
    const t = playgroundTranslations.en;
    expect(screen.getByRole('table')).toBeVisible();

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.variant })).getByRole(
        'radio',
        { name: 'striped' }
      )
    );
    fireEvent.change(screen.getByRole('slider', { name: t.count }), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('switch', { name: t.selectable }));
    fireEvent.click(screen.getByRole('switch', { name: t.sortable }));
    fireEvent.click(screen.getByRole('switch', { name: t.stickyHeader }));

    const checkbox = screen.getByRole('checkbox', { name: 'button' });
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    const sortButton = screen.getByRole('button', { name: 'Part' });
    fireEvent.click(sortButton);
    fireEvent.click(sortButton);
    expect(sortButton.closest('th')).toHaveAttribute('aria-sort', 'descending');

    fireEvent.click(screen.getByRole('button', { name: t.viewCode }));
    const code = screen.getByRole('region', { name: 'Dart' });
    expect(code).toHaveTextContent(
      'package:your_app/widgets/table/just_table.dart'
    );
    expect(code).toHaveTextContent(
      'package:your_app/widgets/table/just_table_variants.dart'
    );
    expect(code).toHaveTextContent('variant: .striped');
    expect(code).toHaveTextContent('selectable: true');
    expect(code).toHaveTextContent('sortable: true');
    expect(code).not.toHaveTextContent('stickyHeader: false');

    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: t.variant })).getByRole(
        'radio',
        { name: 'default' }
      )
    );
    expect(code).not.toHaveTextContent('just_table_variants.dart');
  });

  it('localizes id and cn controls', () => {
    const { unmount } = render(<TablePlayground lang="id" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.id.selectable })
    ).toBeVisible();
    unmount();
    render(<TablePlayground lang="cn" />);
    expect(
      screen.getByRole('switch', { name: playgroundTranslations.cn.selectable })
    ).toBeVisible();
  });
});

describe('TablePlayground scroll isolation', () => {
  it('isolates scroll only when stickyHeader is enabled', () => {
    const { container } = render(<TablePlayground lang="en" />);
    const t = playgroundTranslations.en;
    const host = container.querySelector('[data-live-host]');
    expect(host).not.toBeNull();
    expect(container.querySelector('[data-scroll-lock]')).toBeNull();

    fireEvent.click(screen.getByRole('switch', { name: t.stickyHeader }));
    const stage = container.querySelector('[data-scroll-lock]');
    expect(stage).not.toBeNull();
    expect(screen.getByRole('table').parentElement).toHaveClass(
      'overscroll-contain'
    );

    const fallbackWheel = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    });
    screen.getByRole('table').dispatchEvent(fallbackWheel);
    expect(fallbackWheel.defaultPrevented).toBe(false);

    const hiddenHostWheel = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    });
    host?.setAttribute('aria-hidden', 'true');
    host?.dispatchEvent(hiddenHostWheel);
    expect(hiddenHostWheel.defaultPrevented).toBe(false);

    const liveHostWheel = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    });
    host?.removeAttribute('aria-hidden');
    host?.dispatchEvent(liveHostWheel);
    expect(liveHostWheel.defaultPrevented).toBe(true);

    const stageWheel = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    });
    stage?.dispatchEvent(stageWheel);
    expect(stageWheel.defaultPrevented).toBe(false);
  });
});
