import { i18n } from '@/lib/i18n';
import { uiTranslations } from 'fumadocs-ui/i18n';
import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { GitHubMark } from '@/components/atoms/github-mark';
import { getSiteDictionary } from '@/lib/site-translations';
import { GITHUB_URL } from '@/lib/site';

export const translations = i18n
  .translations()
  .extend(uiTranslations())
  .add({
    id: {
      displayName: 'Bahasa Indonesia',
      'Search(search dialog)': 'Cari...',
      'Search(search trigger)': 'Cari',
      'No results found(search dialog)': 'Tidak ada hasil ditemukan',
      'Last updated on(page footer)': 'Terakhir diperbarui pada',
      'On this page(table of contents)': 'Pada halaman ini',
      'No Headings(table of contents)': 'Tidak ada heading',
      'Choose a language(language switcher)': 'Pilih bahasa',
      'Next Page(pagination)': 'Selanjutnya',
      'Previous Page(pagination)': 'Sebelumnya',
      'Edit on GitHub(edit page)': 'Edit di GitHub',
    },
    en: {
      displayName: 'English',
    },
  });

export function baseOptions(lang: string): BaseLayoutProps {
  const t = getSiteDictionary(lang);
  return {
    nav: {
      title: (
        <span className="font-mono text-sm font-medium">
          <span className="text-foreground">just</span>
          <span className="text-accent-text">ui</span>
        </span>
      ),
      url: `/${lang}`,
    },
    links: [
      {
        text: t.docs,
        url: `/${lang}/docs/introduction`,
        active: 'nested-url',
      },
      {
        text: t.components,
        url: `/${lang}/docs/components`,
        active: 'url',
      },
      {
        type: 'icon',
        url: GITHUB_URL,
        external: true,
        text: t.github,
        label: t.github,
        icon: <GitHubMark />,
      },
    ],
    i18n: true,
  };
}
