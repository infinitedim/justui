import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import HomePage, { generateMetadata } from '@/app/[lang]/page';
import { CutSequence } from '@/components/organisms/cut-sequence';
import { FeatureRows } from '@/components/organisms/feature-rows';
import { InstallSteps } from '@/components/organisms/install-steps';
import { LandingHero } from '@/components/organisms/landing-hero';
import { TwoRunners } from '@/components/organisms/two-runners';
import { PresetProvider } from '@/components/providers';
import { InstallOsProvider } from '@/components/providers/install-os-provider';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string | { pathname: string; hash?: string };
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}${href.hash ? `#${href.hash}` : ''}`
      }
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock('fumadocs-ui/contexts/search', () => ({
  useSearchContext: () => ({ setOpenSearch: vi.fn() }),
}));

afterEach(() => {
  // The preset provider persists the visitor's choice; start each test clean.
  window.localStorage.clear();
});

beforeAll(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});

/** The hero, where the runner box and its cut bar live. */
function heroSection(): HTMLElement {
  const hero = screen.getByRole('heading', { level: 1 }).closest('section');
  if (!hero) throw new Error('hero section missing');
  return hero;
}

async function renderLanding(lang: string) {
  const page = await HomePage({ params: Promise.resolve({ lang }) });
  return render(<PresetProvider>{page}</PresetProvider>);
}

describe('landing page', () => {
  it('opens with the headline, the description and a working install command', async () => {
    await renderLanding('en');
    const title = screen.getByRole('heading', {
      level: 1,
      name: 'One command. One file. Yours.',
    });
    expect(title).toBeInTheDocument();
    const hero = title.closest('section');
    if (!hero) throw new Error('hero section missing');
    const panel = within(hero).getByRole('tabpanel', { name: 'macOS / Linux' });
    expect(panel).toHaveTextContent(
      'curl -fsSL https://justui-dev.vercel.app/install.sh | sh'
    );
    fireEvent.click(within(hero).getByRole('tab', { name: 'Windows' }));
    expect(
      within(hero).getByRole('tabpanel', { name: 'Windows' })
    ).toHaveTextContent('irm https://justui-dev.vercel.app/install.ps1 | iex');
    expect(
      within(hero).getByRole('button', { name: 'Copy install command' })
    ).toBeInTheDocument();
    const band = screen.getByRole('region', {
      name: 'From an empty project to your first part.',
    });
    expect(
      within(band).getByRole('tabpanel', { name: 'Windows' })
    ).toBeInTheDocument();
  });

  it('switches only the stage when the visitor picks another runner', async () => {
    const { container } = await renderLanding('en');
    const hero = heroSection();
    const shelf = within(hero).getByRole('radiogroup', { name: 'Preset' });
    const neo = within(shelf).getByRole('radio', { name: /Neobrutalism/ });
    fireEvent.click(neo);
    expect(neo).toHaveAttribute('aria-checked', 'true');
    expect(container.querySelector('[data-pbox]')).toHaveClass(
      'theme-neobrutalism'
    );
    expect(container.querySelector('header')?.className).not.toMatch(
      /theme-neobrutalism|preset-default/
    );
  });

  it('cuts the part whose gate label is pressed', () => {
    render(
      <PresetProvider>
        <InstallOsProvider>
          <LandingHero lang="en" />
        </InstallOsProvider>
      </PresetProvider>
    );
    const hero = heroSection();
    expect(within(hero).getByText('justui add button')).toBeInTheDocument();
    fireEvent.click(
      within(hero).getByRole('button', { name: /^27\s*switch$/ })
    );
    expect(within(hero).getByText('justui add switch')).toBeInTheDocument();
    expect(
      within(hero).getByText('lib/widgets/switch/just_switch.dart')
    ).toBeInTheDocument();
  });
});

describe('landing page CutSequence', () => {
  it('deals 6 non-hero parts and lands the initial snippet deterministically', () => {
    render(
      <PresetProvider>
        <CutSequence lang="en" />
      </PresetProvider>
    );
    const cut = screen.getByRole('region', {
      name: 'Cut one part. One file lands.',
    });
    expect(cut).not.toHaveClass('h-[280vh]');
    expect(cut.querySelector('[data-raster-sticky]')).not.toBeInTheDocument();
    expect(
      within(cut).getAllByRole('button', { name: /^Cut part / })
    ).toHaveLength(5);
    expect(
      within(cut).getAllByRole('button', { name: /^Inspect cut part / })
    ).toHaveLength(1);
    expect(
      within(cut).getByText('lib/widgets/radio-group/just_radio_group.dart')
    ).toBeInTheDocument();
    expect(
      within(cut).getByText(
        /package:my_app\/widgets\/radio-group\/just_radio_group\.dart/
      )
    ).toBeInTheDocument();
    expect(
      within(cut).getByRole('button', {
        name: 'Show usage of just_radio_group.dart',
      })
    ).toHaveAttribute('aria-current', 'true');
  });
});

describe('landing page cut sequence interactive controls', () => {
  it('cuts another part on gate click, switches tree rows, and supports redeal', () => {
    render(
      <PresetProvider>
        <CutSequence lang="en" />
      </PresetProvider>
    );
    const cut = screen.getByRole('region', {
      name: 'Cut one part. One file lands.',
    });
    fireEvent.click(
      within(cut).getByRole('button', { name: 'Cut part select' })
    );
    expect(within(cut).getByText('justui add select')).toBeInTheDocument();
    expect(
      within(cut).getByRole('button', {
        name: 'Show usage of just_select.dart',
      })
    ).toBeInTheDocument();

    fireEvent.click(
      within(cut).getByRole('button', {
        name: 'Show usage of just_radio_group.dart',
      })
    );
    expect(
      within(cut).getByText('lib/widgets/radio-group/just_radio_group.dart')
    ).toBeInTheDocument();
    expect(
      within(cut).getByText(
        /package:my_app\/widgets\/radio-group\/just_radio_group\.dart/
      )
    ).toBeInTheDocument();

    fireEvent.click(
      within(cut).getByRole('button', { name: 'Cut another part' })
    );
    expect(
      within(cut).getAllByRole('button', { name: /^Cut part / })
    ).toHaveLength(5);
    expect(
      within(cut).getAllByRole('button', { name: /^Inspect cut part / })
    ).toHaveLength(1);
  });

  it('renders Indonesian CutSequence copy and controls on /id', () => {
    render(
      <PresetProvider>
        <CutSequence lang="id" />
      </PresetProvider>
    );
    const cut = screen.getByRole('region', {
      name: 'Potong satu part. Satu file mendarat.',
    });
    expect(
      within(cut).getByRole('button', { name: 'Potong part lain' })
    ).toBeInTheDocument();
  });
});

describe('landing page sections', () => {
  it('shows the same numbered parts in both presets', () => {
    const { container } = render(
      <PresetProvider>
        <InstallOsProvider>
          <LandingHero lang="en" />
          <TwoRunners lang="en" />
        </InstallOsProvider>
      </PresetProvider>
    );
    const runners = screen.getByRole('region', {
      name: 'Same parts, two runners.',
    });
    expect(within(runners).getAllByText('Notifications')).toHaveLength(2);
    const stages = runners.querySelectorAll('[data-preset]');
    expect(stages[0]).toHaveClass('preset-default');
    expect(stages[1]).toHaveClass('theme-neobrutalism');
    expect(runners).toHaveTextContent(
      'One settings screen, assembled twice from the same numbered parts.'
    );
    expect(within(runners).queryByText('In your hand')).not.toBeInTheDocument();
    const shelf = screen.getByRole('radiogroup', { name: 'Preset' });
    fireEvent.click(within(shelf).getByRole('radio', { name: /Neobrutalism/ }));
    expect(within(runners).queryByText('In your hand')).not.toBeInTheDocument();
    expect(stages[0]).toHaveClass('preset-default');
    expect(stages[1]).toHaveClass('theme-neobrutalism');
    expect(container.querySelectorAll('[data-pbox]').length).toBeGreaterThan(0);
  });

  it('lists the three install steps and closing beat in vertical timeline order', () => {
    render(
      <InstallOsProvider>
        <InstallSteps lang="en" />
      </InstallOsProvider>
    );
    const band = screen.getByRole('region', {
      name: 'From an empty project to your first part.',
    });
    expect(band).toHaveClass('ink-paper-invert');
    expect(
      within(band).getByText(
        'Three commands, in this order. Each one leaves something behind in your project.'
      )
    ).toBeInTheDocument();
    expect(within(band).getByText('Adds')).toBeInTheDocument();
    expect(within(band).getByText('justui on your PATH')).toBeInTheDocument();
    expect(within(band).getByText('justui init')).toBeInTheDocument();
    expect(within(band).getByText('justui.config.yaml')).toBeInTheDocument();
    expect(
      within(band).getByText('lib/core/theme/just_theme.dart')
    ).toBeInTheDocument();
    expect(within(band).getByText('justui add button')).toBeInTheDocument();
    expect(
      within(band).getByText('lib/widgets/button/just_button.dart')
    ).toBeInTheDocument();
    expect(within(band).getByText('4 more files')).toBeInTheDocument();
    expect(
      within(band).getByText(/is now plain Dart in your repo\./)
    ).toBeInTheDocument();
  });

  it('keeps the trailing install pipe attached to the script segment', () => {
    render(
      <InstallOsProvider>
        <InstallSteps lang="en" />
      </InstallOsProvider>
    );
    const panel = screen.getByRole('tabpanel', { name: 'macOS / Linux' });
    const pipeSegment = within(panel).getByText('install.sh | sh');
    expect(pipeSegment).toHaveClass('whitespace-pre');
  });
});

describe('landing page What You Get and Parts Index', () => {
  it('shows 2 chapters with Checksum verified stage and no token comparison table', () => {
    render(<FeatureRows lang="en" />);
    const features = screen.getByRole('region', {
      name: 'After the cut, the file is yours.',
    });
    expect(
      within(features).getByText('lib/widgets/button/just_button.dart')
    ).toBeInTheDocument();
    expect(within(features).getByText('Checksum verified')).toBeInTheDocument();
    expect(
      within(features).getAllByText('justui add button --dry-run').length
    ).toBeGreaterThan(0);
    expect(
      within(features).getAllByText('justui diff button').length
    ).toBeGreaterThan(0);
    expect(
      within(features).queryByText('Presets swap tokens, not components.')
    ).not.toBeInTheDocument();
    expect(
      within(features).queryByRole('rowheader', { name: 'shadow.sm' })
    ).not.toBeInTheDocument();
    expect(within(features).getAllByRole('article')).toHaveLength(2);
    expect(features.querySelectorAll('[inert]')).toHaveLength(1);
  });
});

describe('landing page Parts Index', () => {
  it('mounts the parts index (#parts) on landing while preserving the components route link', async () => {
    const { container } = await renderLanding('en');
    const parts = container.querySelector('#parts');
    if (!(parts instanceof HTMLElement)) {
      throw new Error('#parts section missing');
    }
    const partsScope = within(parts);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      partsScope.getByRole('heading', {
        level: 2,
        name: 'Every part on the runner',
      })
    ).toBeInTheDocument();
    expect(
      partsScope.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    ).toEqual([
      'Actions',
      'Inputs',
      'Navigation',
      'Overlays',
      'Display',
      'Layout',
    ]);
    const copyButtons = partsScope.getAllByRole('listitem').map((cell) => {
      const header = cell.firstElementChild;
      if (!(header instanceof HTMLElement)) {
        throw new Error('Part cell header missing');
      }
      return within(header).getByRole('button', {
        name: / - Copy justui add /,
      });
    });
    expect(copyButtons).toHaveLength(33);
    const header = container.querySelector('header');
    if (!header) throw new Error('header missing');
    expect(
      within(
        within(header).getByRole('navigation', { name: 'Main navigation' })
      ).getByRole('link', { name: 'Components' })
    ).toHaveAttribute('href', '/en/docs/components');
  });
});

describe('landing page What You Get stage interaction', () => {
  it('switches the sticky What You Get stage to the ink split when chapter 2 crosses 50vh', async () => {
    render(<FeatureRows lang="en" />);
    const features = screen.getByRole('region', {
      name: 'After the cut, the file is yours.',
    });
    const articles = within(features).getAllByRole('article');
    const secondChapter = articles[1];
    if (!secondChapter) throw new Error('second chapter missing');

    vi.spyOn(secondChapter, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 500,
      height: 400,
      width: 400,
      left: 0,
      right: 400,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    await act(async () => {
      fireEvent.scroll(window);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(within(features).getByText('On paper')).toHaveClass('opacity-100');
    expect(within(features).getByText('On ink')).toHaveClass('opacity-100');
    expect(
      within(features).queryByText('Checksum verified')
    ).not.toBeInTheDocument();
    expect(
      within(features).getAllByRole('rowheader', { name: 'canvas' }).length
    ).toBeGreaterThan(0);
    expect(within(features).getAllByText('textPrimary').length).toBeGreaterThan(
      0
    );
    expect(within(features).getAllByText('onInverse').length).toBeGreaterThan(
      0
    );
  });
});

describe('landing page locales and fonts', () => {
  it('renders the Indonesian copy on /id', async () => {
    await renderLanding('id');
    const title = screen.getByRole('heading', {
      level: 1,
      name: 'Satu perintah. Satu file. Milikmu.',
    });
    expect(title).toBeInTheDocument();
    const hero = title.closest('section');
    if (!hero) throw new Error('hero section missing');
    expect(
      within(hero).getByText('Runner di dalam kotak ini')
    ).toBeInTheDocument();
  });

  it('gives each locale its own metadata', async () => {
    const en = await generateMetadata({
      params: Promise.resolve({ lang: 'en' }),
    });
    const id = await generateMetadata({
      params: Promise.resolve({ lang: 'id' }),
    });
    const cn = await generateMetadata({
      params: Promise.resolve({ lang: 'cn' }),
    });
    expect(en.title).toBe('One command. One file. Yours.');
    expect(id.title).toBe('Satu perintah. Satu file. Milikmu.');
    expect(cn.title).toBe(
      '\u4e00\u6761\u547d\u4ee4\u3002\u4e00\u4e2a\u6587\u4ef6\u3002\u5f52\u4f60\u6240\u6709\u3002'
    );
    expect(en.alternates?.languages).toEqual({
      en: '/en',
      id: '/id',
      'zh-Hans': '/cn',
    });
  });

  it.each(['en', 'id', 'cn'] as const)(
    'keeps the headline line height in %s',
    (lang) => {
      render(
        <PresetProvider>
          <InstallOsProvider>
            <LandingHero lang={lang} />
          </InstallOsProvider>
        </PresetProvider>
      );
      const title = screen.getByRole('heading', { level: 1 });
      expect(title).toHaveClass('leading-[1.04]', 'min-[960px]:leading-[1.02]');
    }
  );

  it('sets every code element in IBM Plex Mono', async () => {
    const { container } = await renderLanding('en');
    const codes = Array.from(container.querySelectorAll('code'));
    expect(codes.length).toBeGreaterThan(0);
    const plain = codes.filter((code) => !code.classList.contains('font-mono'));
    expect(plain.map((code) => code.textContent)).toEqual([]);
  });

  it('syncs the footer install command with hero OS tab switches', async () => {
    await renderLanding('en');
    const hero = heroSection();
    const footer = screen.getByRole('contentinfo', { name: 'Site footer' });

    expect(footer.querySelector('code')).toHaveTextContent(
      'curl -fsSL https://justui-dev.vercel.app/install.sh | sh'
    );

    fireEvent.click(within(hero).getByRole('tab', { name: 'Windows' }));
    expect(footer.querySelector('code')).toHaveTextContent(
      'irm https://justui-dev.vercel.app/install.ps1 | iex'
    );
  });
});
