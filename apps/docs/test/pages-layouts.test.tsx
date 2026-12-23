import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

// Mock Next.js fonts
vi.mock('next/font/google', () => ({
  IBM_Plex_Mono: () => ({ variable: 'font-mono' }),
  Plus_Jakarta_Sans: () => ({ variable: 'font-sans' }),
}));

// Mock next-themes
vi.mock('next-themes', () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => (
    <div data-testid="theme-provider">{children}</div>
  ),
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
}));

// Mock next/navigation
const mockNotFound = vi.fn();
const mockRedirect = vi.fn();
(globalThis as any).mockNotFound = mockNotFound;
(globalThis as any).mockRedirect = mockRedirect;
vi.mock('next/navigation', () => ({
  usePathname: () => '/id',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  notFound: () => {
    mockNotFound();
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    mockRedirect(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// Mock fumadocs-ui
vi.mock('fumadocs-ui/provider/next', () => ({
  RootProvider: ({ children }: { children: ReactNode }) => (
    <div data-testid="root-provider">{children}</div>
  ),
}));

vi.mock('fumadocs-ui/layouts/docs', () => ({
  DocsLayout: ({ children }: { children: ReactNode }) => (
    <div data-testid="docs-layout">{children}</div>
  ),
}));

vi.mock('fumadocs-ui/page', () => ({
  DocsPage: ({ children }: { children: ReactNode }) => (
    <div data-testid="docs-page">{children}</div>
  ),
  DocsBody: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DocsTitle: ({ children }: { children: ReactNode }) => <h1>{children}</h1>,
  DocsDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
}));

// CustomSearchDialog needs a fumadocs FrameworkProvider this unit test
// doesn't set up; its own behavior is covered by test/search.test.tsx.
vi.mock('@/components/search', () => ({
  CustomSearchDialog: () => null,
  default: () => null,
}));

// Mock source loader
const mockGetPage = vi.fn();
const mockGenerateParams = vi
  .fn()
  .mockReturnValue([{ lang: 'en', slug: ['intro'] }]);
(globalThis as any).mockGetPage = mockGetPage;
(globalThis as any).mockGenerateParams = mockGenerateParams;
vi.mock('@/lib/constants/source', () => ({
  source: {
    pageTree: {
      id: { name: 'Docs', children: [] },
      en: { name: 'Docs', children: [] },
    },
    getPage: (slug: Array<string>, lang: string) => mockGetPage(slug, lang),
    generateParams: () => mockGenerateParams(),
  },
}));

// Imports of pages and layouts
import RootLayout from '@/app/layout';
import LangLayout, {
  generateStaticParams as langStaticParams,
  dynamicParams as langDynamicParams,
} from '@/app/[lang]/layout';
import { generateStaticParams as homeStaticParams } from '@/app/[lang]/page';
import Layout from '@/app/[lang]/docs/(fumadocs)/layout';
import Page, {
  generateStaticParams as docsStaticParams,
} from '@/app/[lang]/docs/(fumadocs)/[[...slug]]/page';
import { InkPaperPage } from '@/components/templates/ink-paper-page';
import { usePreset } from '@/components/providers';

describe('App Router Pages and Layouts', () => {
  describe('RootLayout', () => {
    it('renders HTML body and ThemeProvider', () => {
      const consoleError = console.error;
      console.error = vi.fn((msg, ...args) => {
        if (typeof msg === 'string' && msg.includes('cannot be a child of')) {
          return;
        }
        consoleError(msg, ...args);
      });

      render(
        <RootLayout>
          <div data-testid="test-child" />
        </RootLayout>
      );
      expect(screen.getByTestId('theme-provider')).toBeInTheDocument();
      expect(screen.getByTestId('test-child')).toBeInTheDocument();

      console.error = consoleError;
    });

    it('provides PresetProvider context to child components', () => {
      function Consumer() {
        const { preset } = usePreset();
        return <div data-testid="preset-val">{preset}</div>;
      }
      render(
        <RootLayout>
          <Consumer />
        </RootLayout>
      );
      expect(screen.getByTestId('preset-val')).toHaveTextContent('default');
    });
  });

  describe('LangLayout', () => {
    it('resolves params Promise and renders RootProvider', async () => {
      const layout = await LangLayout({
        params: Promise.resolve({ lang: 'en' }),
        children: <div data-testid="lang-child" />,
      });
      render(layout);
      expect(screen.getByTestId('root-provider')).toBeInTheDocument();
      expect(screen.getByTestId('lang-child')).toBeInTheDocument();
    });

    it('invokes notFound when invalid locale is provided', async () => {
      await expect(
        LangLayout({
          params: Promise.resolve({ lang: 'fr' }),
          children: <div data-testid="lang-child" />,
        })
      ).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('exports dynamicParams as false and returns static params for all locales', () => {
      expect(langDynamicParams).toBe(false);
      expect(langStaticParams()).toEqual([
        { lang: 'en' },
        { lang: 'id' },
        { lang: 'cn' },
      ]);
    });
  });
});

describe('App Router Pages and Layouts (home, templates, docs layout)', () => {
  describe('HomePage', () => {
    it('returns static params for all supported languages', () => {
      const params = homeStaticParams();
      expect(params).toEqual([{ lang: 'en' }, { lang: 'id' }, { lang: 'cn' }]);
    });
  });

  describe('Templates', () => {
    describe('InkPaperPage', () => {
      it('renders the nav, the page and the footer in the scoped shell', () => {
        const { container } = render(
          <InkPaperPage
            nav={<div data-testid="ink-nav" />}
            footer={<div data-testid="ink-footer" />}
          >
            <div data-testid="ink-content" />
          </InkPaperPage>
        );

        expect(screen.getByTestId('ink-nav')).toBeInTheDocument();
        expect(screen.getByRole('main')).toContainElement(
          screen.getByTestId('ink-content')
        );
        expect(screen.getByTestId('ink-footer')).toBeInTheDocument();
        const root = container.querySelector('[data-page-root]');
        expect(root).toHaveClass('ink-paper');
      });
    });
  });

  describe('Layout (DocsLayout)', () => {
    it('resolves params and renders DocsLayout wrapper', async () => {
      const layout = await Layout({
        params: Promise.resolve({ lang: 'en' }),
        children: <div data-testid="docs-child" />,
      });
      render(layout);
      expect(screen.getByTestId('docs-layout')).toBeInTheDocument();
      expect(screen.getByTestId('docs-child')).toBeInTheDocument();
    });
  });
});

describe('App Router Pages and Layouts (docs page)', () => {
  describe('Page (SlugPage)', () => {
    it('renders documentation page when page exists', async () => {
      const mockMDX = () => <div data-testid="mdx-content">MDX Text</div>;
      mockGetPage.mockReturnValue({
        data: {
          title: 'Introduction',
          description: 'Getting started guide',
          body: mockMDX,
          toc: [],
          full: false,
        },
      });

      const page = await Page({
        params: Promise.resolve({ lang: 'en', slug: ['intro'] }),
      });
      render(page);

      expect(
        screen.getByRole('heading', { level: 1, name: 'Introduction' })
      ).toBeInTheDocument();
      expect(screen.getByText('Getting started guide')).toBeInTheDocument();
      expect(screen.getByTestId('mdx-content')).toBeInTheDocument();
    });

    it('triggers notFound() when page is null', async () => {
      mockGetPage.mockReturnValue(null);
      await expect(
        Page({
          params: Promise.resolve({ lang: 'en', slug: ['invalid-page'] }),
        })
      ).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('redirects to introduction when slug is empty or undefined', async () => {
      await expect(
        Page({
          params: Promise.resolve({ lang: 'en', slug: [] }),
        })
      ).rejects.toThrow('NEXT_REDIRECT:/en/docs/introduction');
      expect(mockRedirect).toHaveBeenCalledWith('/en/docs/introduction');

      await expect(
        Page({
          params: Promise.resolve({ lang: 'id', slug: undefined }),
        })
      ).rejects.toThrow('NEXT_REDIRECT:/id/docs/introduction');
      expect(mockRedirect).toHaveBeenCalledWith('/id/docs/introduction');
    });

    it('returns static params from source generator', () => {
      const params = docsStaticParams();
      expect(params).toEqual([{ lang: 'en', slug: ['intro'] }]);
    });
  });
});
