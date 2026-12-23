import { env } from '@/lib/env';
import type { DocsFooterItem, ProjectFooterItem } from '@/lib/interfaces/site';

/**
 * The deployed docs site. Install scripts, share links, metadata, robots and
 * the sitemap all derive from this one value; override it per deployment
 * with NEXT_PUBLIC_SITE_URL.
 */
export const SITE_URL = env.NEXT_PUBLIC_SITE_URL ?? 'https://justui.vercel.app';

/** Source repository, linked from the page nav and footer. */
export const GITHUB_URL = 'https://github.com/infinitedim/justui';

/** Docs links shown in the first column of the footer navigation. */
export const DOCS_FOOTER_LINKS: readonly DocsFooterItem[] = [
  { key: 'gettingStarted', path: '/docs/quick-start' },
  { key: 'cliReference', path: '/docs/cli-setup' },
  { key: 'presets', path: '/docs/guides/custom-theme' },
  { key: 'theming', path: '/docs/theming' },
];

/** External project links shown in the third column of the footer navigation. */
export const PROJECT_FOOTER_LINKS: readonly ProjectFooterItem[] = [
  { key: 'github', href: GITHUB_URL },
  { key: 'changelog', href: `${GITHUB_URL}/blob/main/CHANGELOG.md` },
  { key: 'issues', href: `${GITHUB_URL}/issues` },
  { key: 'license', href: `${GITHUB_URL}/blob/main/LICENSE` },
];
