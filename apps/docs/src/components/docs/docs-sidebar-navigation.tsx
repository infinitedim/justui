'use client';

import Link from 'fumadocs-core/link';
import { useTreeContext } from 'fumadocs-ui/contexts/tree';
import { useSidebar } from 'fumadocs-ui/layouts/docs/slots/sidebar';
import { getLayoutTabs } from 'fumadocs-ui/layouts/shared';
import { ArrowUpRight } from 'lucide-react';
import { useEffect } from 'react';
import { cn } from '@/lib/cn';
import { getSiteDictionary } from '@/lib/site-translations';

export function DocsSidebarNavigation({ lang }: { lang: string }) {
  const { root, full } = useTreeContext();
  const { setCollapsed } = useSidebar();
  const t = getSiteDictionary(lang);

  useEffect(() => {
    const tablet = window.matchMedia('(768px <= width < 1024px)');
    // Restore a wide reading column on tablets and respect manual toggles
    // until the viewport crosses the breakpoint again.
    const sync = () => setCollapsed(tablet.matches);
    sync();
    tablet.addEventListener('change', sync);
    return () => tablet.removeEventListener('change', sync);
  }, [setCollapsed]);

  return (
    <nav aria-label={t.docs} className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-1">
        {getLayoutTabs(full).map((section) => {
          const active = section.$folder === root;
          return (
            <Link
              key={section.url}
              href={section.url}
              aria-current={active ? 'location' : undefined}
              className={cn(
                'flex min-h-11 items-center rounded-(--just-radius-sm) px-2 py-1.5 text-sm font-medium transition-colors motion-reduce:transition-none',
                active
                  ? 'bg-inverse text-on-inverse hover:bg-inverse-hover'
                  : 'text-secondary hover:bg-hover hover:text-foreground'
              )}
            >
              {section.title}
            </Link>
          );
        })}
      </div>
      <Link
        href={`/${lang}/docs/components`}
        className="border-border-subtle text-secondary hover:bg-hover hover:text-foreground flex min-h-11 items-center justify-between gap-2 rounded-(--just-radius-sm) border px-2 text-sm font-medium transition-colors motion-reduce:transition-none"
      >
        {t.allComponents}
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </nav>
  );
}
