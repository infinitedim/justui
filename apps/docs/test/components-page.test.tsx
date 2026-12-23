import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ComponentsPage, {
  generateMetadata,
} from '@/app/[lang]/docs/components/page';
import { PresetProvider } from '@/components/providers';
import { PART_SLUGS } from '@/lib/constants/parts';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch,
    ...props
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean;
  }) => (
    <a href={href} data-prefetch={prefetch?.toString()} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('fumadocs-ui/contexts/search', () => ({
  useSearchContext: () => ({ setOpenSearch: vi.fn() }),
}));

afterEach(() => {
  window.localStorage.clear();
});

async function renderPage(lang: string) {
  const page = await ComponentsPage({ params: Promise.resolve({ lang }) });
  return render(<PresetProvider>{page}</PresetProvider>);
}

function cellHeader(cell: HTMLElement): HTMLElement {
  const header = cell.firstElementChild;
  if (!(header instanceof HTMLElement)) {
    throw new Error('Part cell header missing');
  }
  return header;
}

function findInRunner(
  runner: HTMLElement,
  query: (header: ReturnType<typeof within>) => HTMLElement | null
): HTMLElement {
  for (const cell of within(runner).getAllByRole('listitem')) {
    const match = query(within(cellHeader(cell)));
    if (match) return match;
  }
  throw new Error('Matching control not found in runner');
}

describe('components page', () => {
  it('shows every part on six named runners', async () => {
    await renderPage('en');
    const main = within(screen.getByRole('main'));
    expect(
      main.getByRole('heading', {
        level: 1,
        name: 'Every part on the runner',
      })
    ).toBeInTheDocument();
    expect(
      main
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      'Actions',
      'Inputs',
      'Navigation',
      'Overlays',
      'Display',
      'Layout',
    ]);
    const allRunners = main.getAllByRole('region');
    const parts = allRunners.flatMap((runner) =>
      within(runner).getAllByRole('listitem')
    );
    expect(parts).toHaveLength(33);
    const firstRunner = allRunners[0];
    if (!firstRunner) throw new Error('First runner missing');
    expect(within(firstRunner).getAllByRole('listitem')).toHaveLength(3);
  });

  it('labels copy the add command and arrows open the docs', async () => {
    await renderPage('en');
    const main = within(screen.getByRole('main'));
    const headers = main
      .getAllByRole('region')
      .flatMap((runner) => within(runner).getAllByRole('listitem'))
      .map(cellHeader);
    const copies = headers.map((header) =>
      within(header).getByRole('button', { name: / - Copy justui add / })
    );
    expect(copies).toHaveLength(33);
    expect(copies[0]).toHaveAccessibleName(
      '07 button - Copy justui add button'
    );
    expect(copies[0]).toHaveTextContent(/^07 button/);
    const docs = headers.map((header) =>
      within(header).getByRole('link', { name: /^Open .* docs$/ })
    );
    expect(docs).toHaveLength(33);
    expect(docs[0]).toHaveAccessibleName('Open button docs');
    expect(docs[0]).toHaveAttribute('href', '/en/docs/components/button');
    for (const link of docs) {
      expect(link).toHaveAttribute('data-prefetch', 'false');
    }
  });

  it('names each copy label with its visible text first (WCAG 2.5.3)', async () => {
    await renderPage('en');
    const main = within(screen.getByRole('main'));
    const actions = main.getByRole('region', { name: 'Actions' });
    const label = findInRunner(actions, (header) =>
      header.queryByRole('button', { name: /^07 button\b/ })
    );
    expect(label).toHaveAccessibleName('07 button - Copy justui add button');
  });
});

describe('components page locales and links', () => {
  it('renders the Indonesian page on /id', async () => {
    await renderPage('id');
    const main = within(screen.getByRole('main'));
    expect(
      main.getByRole('heading', { level: 1, name: 'Semua part di runner' })
    ).toBeInTheDocument();
    expect(
      main.getByRole('heading', { level: 2, name: 'Aksi' })
    ).toBeInTheDocument();
    const display = main.getByRole('region', { name: 'Tampilan' });
    const accordionDocs = findInRunner(display, (header) =>
      header.queryByRole('link', { name: 'Buka dokumentasi accordion' })
    );
    expect(accordionDocs).toHaveAttribute(
      'href',
      '/id/docs/components/accordion'
    );
    const overlays = main.getByRole('region', { name: 'Overlay' });
    const tooltipCopy = findInRunner(overlays, (header) =>
      header.queryByRole('button', {
        name: '33 tooltip - Salin justui add tooltip',
      })
    );
    expect(tooltipCopy).toBeInTheDocument();
  });

  it('has per-locale metadata', async () => {
    const meta = await generateMetadata({
      params: Promise.resolve({ lang: 'id' }),
    });
    expect(meta.title).toBe('Komponen');
    expect(meta.description).toContain('33 part');
    expect(meta.alternates?.canonical).toBe('/id/docs/components');
    expect(meta.alternates?.languages).toEqual({
      en: '/en/docs/components',
      id: '/id/docs/components',
      'zh-Hans': '/cn/docs/components',
    });
  });

  it('links only to docs pages that exist in all locales', () => {
    const contentDir = path.resolve(__dirname, '../content/docs');
    for (const lang of ['en', 'id', 'cn']) {
      const missing = PART_SLUGS.filter(
        (slug) =>
          !fs.existsSync(
            path.join(contentDir, lang, 'components', `${slug}.mdx`)
          )
      );
      expect(missing, lang).toEqual([]);
    }
  });
});
