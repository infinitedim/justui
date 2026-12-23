import type { Route } from 'next';
import Link from 'next/link';
import { getComponentsPageDictionary } from '@/lib/helpers/components-page-translations';
import { localizedHref } from '@/lib/helpers/i18n';
import { PART_GROUPS } from '@/lib/constants/part-groups';
import { DOCS_FOOTER_LINKS, PROJECT_FOOTER_LINKS } from '@/lib/constants/site';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { FooterInstall } from './footer-install';
import type { SiteFooterProps } from './site-footer.types';

type InternalHref = Route | { pathname: Route; hash: string };

type FooterColumnItem =
  | { label: string; href: InternalHref; external?: false }
  | { label: string; href: string; external: true };

interface FooterColumnProps {
  heading: string;
  items: readonly FooterColumnItem[];
}

const linkClass =
  'text-ip-text-secondary hover:text-ip-text-primary inline-flex min-h-6 items-center text-sm font-medium transition-colors duration-150';

function FooterColumn({ heading, items }: FooterColumnProps) {
  return (
    <div className="flex flex-col items-start gap-2">
      <span className="text-ip-text-tertiary text-[13px] font-semibold">
        {heading}
      </span>
      <ul className="m-0 flex list-none flex-col items-start gap-1 p-0">
        {items.map((item) => (
          <li key={item.label}>
            {item.external ? (
              <a href={item.href} className={linkClass}>
                {item.label}
              </a>
            ) : (
              <Link href={item.href} className={linkClass}>
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Landing v3 3-column footer: pitch + synced compact install bar on the left,
 * and Docs / Components / Project columns on the right.
 */
export function SiteFooter({ lang }: SiteFooterProps) {
  const t = getSiteDictionary(lang);
  const compDict = getComponentsPageDictionary(lang);

  const docsItems: FooterColumnItem[] = DOCS_FOOTER_LINKS.map((item) => ({
    label: t.footerDocs[item.key],
    href: localizedHref(lang, item.path),
  }));

  const componentItems: FooterColumnItem[] = PART_GROUPS.map((group) => ({
    label: compDict.groups[group.id],
    href: {
      pathname: localizedHref(lang, '/docs/components'),
      hash: `runner-${group.id}`,
    },
  }));

  const projectItems: FooterColumnItem[] = PROJECT_FOOTER_LINKS.map((item) => ({
    label: t.footerProject[item.key],
    href: item.href,
    external: true,
  }));

  return (
    <footer
      aria-label={t.footerLabel}
      className="border-ip-border-subtle border-t"
    >
      <div className="mx-auto grid max-w-360 gap-10 px-[clamp(20px,4vw,48px)] py-[clamp(48px,7vw,76px)] min-[960px]:grid-cols-[minmax(0,440px)_1fr] min-[960px]:items-start min-[960px]:gap-12">
        <div className="flex max-w-110 flex-col gap-6">
          <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.6] text-pretty">
            {t.footerPitch}
          </p>
          <FooterInstall
            label={t.copyInstall}
            copyText={t.copy}
            copiedText={t.copied}
          />
        </div>
        <nav
          aria-label={t.footerLabel}
          className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-8"
        >
          <FooterColumn heading={t.docs} items={docsItems} />
          <FooterColumn heading={t.components} items={componentItems} />
          <FooterColumn heading={t.footerProjectHeading} items={projectItems} />
        </nav>
      </div>
    </footer>
  );
}
