import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { GitHubMark } from '@/components/atoms/github-mark';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { GITHUB_URL } from '@/lib/constants/site';

export function baseOptions(lang: string): BaseLayoutProps {
  const t = getSiteDictionary(lang);
  return {
    nav: {
      title: (
        <span className="text-foreground text-sm font-bold tracking-[-0.02em]">
          justui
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
        text: t.allComponents,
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
