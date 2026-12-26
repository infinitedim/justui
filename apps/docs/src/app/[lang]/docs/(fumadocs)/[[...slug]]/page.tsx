import { source } from '@/lib/constants/source';
import {
  DocsPage,
  DocsBody,
  DocsTitle,
  DocsDescription,
} from 'fumadocs-ui/page';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { createHeadingIds } from 'fumadocs-core/mdx-plugins/remark-heading.runtime';
import { findNeighbour } from 'fumadocs-core/page-tree';

import { cn } from '@/lib/helpers/cn';
import { mdxComponents } from '@/components/docs/mdx-components';
import { localeAlternates } from '@/lib/helpers/i18n';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug?: string[] }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!slug || slug.length === 0) return {};
  const page = source.getPage(slug, lang);
  if (!page) return {};

  const cleanSlug = slug.join('/');
  const url = `/${lang}/docs/${cleanSlug}`;

  return {
    title: page.data.title,
    description: page.data.description,
    alternates: {
      canonical: url,
      languages: localeAlternates(`/docs/${cleanSlug}`),
    },
    openGraph: {
      title: `${page.data.title} | JustUI`,
      description: page.data.description,
      url,
      type: 'article',
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string; slug?: string[] }>;
}) {
  const { lang, slug } = await params;
  if (!slug || slug.length === 0) {
    redirect(`/${lang}/docs/introduction`);
  }
  const page = source.getPage(slug, lang);

  if (!page) {
    notFound();
  }

  const MDX = page.data.body;
  const isGetStarted = slug.length === 1;
  const isGuide = slug.length === 2 && slug[0] === 'guides';
  const isComponent = slug.length === 2 && slug[0] === 'components';
  // The sidebar scopes each section to a root. Pagination still follows the
  // complete documentation sequence, including section boundaries.
  const tree = source.pageTree[lang] ?? source.pageTree.en;
  const footerItems = tree
    ? findNeighbour(tree, page.url, { separateRoot: false })
    : undefined;
  // The title replaces the former MDX h1. Retain its Fumadocs heading ID
  // so previously shared links still resolve after the page is reorganized.
  const compactHeader = isComponent || isGetStarted || isGuide;
  const titleId = compactHeader
    ? createHeadingIds((_, slugify) => [slugify([page.data.title])])({})[0]
    : undefined;

  return (
    <DocsPage
      toc={page.data.toc}
      full={page.data.full}
      breadcrumb={{ includeRoot: true }}
      footer={{ items: footerItems }}
    >
      <DocsTitle
        id={titleId}
        className={
          compactHeader ? 'scroll-m-28 text-3xl tracking-tight' : undefined
        }
      >
        {page.data.title}
      </DocsTitle>
      <DocsDescription
        className={compactHeader ? 'mb-2 text-base/7 sm:text-lg/7' : undefined}
      >
        {page.data.description}
      </DocsDescription>
      <DocsBody
        className={cn(
          isComponent &&
            '[&>h2:first-child]:mb-2 [&>h2:first-child]:text-lg [&>h2:first-child+p]:my-2 [&>h2:first-child+p+figure]:mt-3 [&>h2:first-child+p+figure+h2]:mt-8',
          (isGetStarted || isGuide) &&
            '[&_code]:wrap-anywhere [&_table_a]:inline-block [&_table_a]:min-h-6 [&>h2]:mt-8 [&>h2+p]:mt-2 [&>h2:first-child]:mt-0 [&>h3]:mt-6',
          (slug[0] === 'installation' || isGuide) &&
            '[&_figure.shiki_pre]:pe-12 [&_pre]:w-full [&_pre]:whitespace-pre-wrap **:[[role=tab]]:min-h-11'
        )}
      >
        <MDX components={mdxComponents} />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}
