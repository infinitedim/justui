import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/constants/source';
import { groupDocsTree } from '@/components/docs/docs-navigation';
import { DocsSidebarNavigation } from '@/components/docs/docs-sidebar-navigation';
import { baseOptions } from '@/lib/helpers/layout-options';
import type { ReactNode } from 'react';

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ lang: string }>;
  children: ReactNode;
}) {
  const lang = (await params).lang;

  const tree = source.pageTree[lang] ??
    source.pageTree['en'] ?? { name: 'Docs', children: [] };

  const options = baseOptions(lang);

  return (
    <DocsLayout
      {...options}
      links={options.links?.filter((link) => link.type === 'icon')}
      tree={groupDocsTree(tree)}
      tabs={false}
      sidebar={{ banner: <DocsSidebarNavigation lang={lang} /> }}
      containerProps={{ className: 'fumadocs-theme' }}
    >
      {children}
    </DocsLayout>
  );
}
