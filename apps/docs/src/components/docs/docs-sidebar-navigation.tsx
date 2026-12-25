'use client';

import Link from 'fumadocs-core/link';
import { useTreeContext } from 'fumadocs-ui/contexts/tree';
import { useSidebar } from 'fumadocs-ui/layouts/docs/slots/sidebar';
import { getLayoutTabs } from 'fumadocs-ui/layouts/shared';
import {
  ArrowUpRight,
  BookOpen,
  Component,
  Layers,
  NotebookText,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/helpers/cn';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { useSidebarItemHighlight } from './use-sidebar-item-highlight';

const sectionIcons: Record<string, LucideIcon> = {
  components: Component,
  tokens: Layers,
  guides: NotebookText,
};

const rowHeight = 'h-11 lg:h-9';

function SectionLinks() {
  const { root, full } = useTreeContext();
  const sections = getLayoutTabs(full);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const current = sections.find((section) => section.$folder === root);
  const highlightIndex = sections.findIndex(
    (section) => section.url === (hovered ?? focused ?? current?.url)
  );

  return (
    <div
      className="relative isolate flex flex-col"
      onPointerLeave={() => setHovered(null)}
    >
      {highlightIndex >= 0 && (
        <span
          aria-hidden="true"
          data-section-highlight=""
          className={cn(
            'bg-hover pointer-events-none absolute inset-x-0 top-0 rounded-md transition-transform duration-180 ease-out motion-reduce:transition-none',
            rowHeight
          )}
          style={{ transform: `translateY(${highlightIndex * 100}%)` }}
        />
      )}
      {sections.map((section) => {
        const active = section.$folder === root;
        const Icon = sectionIcons[section.url.split('/')[3] ?? ''] ?? BookOpen;
        return (
          <Link
            key={section.url}
            href={section.url}
            aria-current={active ? 'location' : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') setHovered(section.url);
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) {
                setHovered(null);
                setFocused(section.url);
              }
            }}
            onBlur={() => setFocused(null)}
            className={cn(
              'relative z-1 flex items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors duration-150 motion-reduce:transition-none',
              rowHeight,
              active
                ? 'text-foreground before:bg-foreground font-semibold before:absolute before:inset-y-2 before:inset-s-0 before:w-0.5 before:rounded-full'
                : 'text-secondary hover:text-foreground font-medium'
            )}
          >
            <Icon size={16} aria-hidden="true" className="shrink-0" />
            {section.title}
          </Link>
        );
      })}
    </div>
  );
}

export function DocsSidebarNavigation({ lang }: { lang: string }) {
  const { setCollapsed } = useSidebar();
  const navRef = useRef<HTMLElement | null>(null);
  const t = getSiteDictionary(lang);
  useSidebarItemHighlight(navRef);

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
    <nav ref={navRef} aria-label={t.docs} className="flex flex-col gap-2">
      <SectionLinks />
      <div className="border-border-subtle border-t pt-1">
        <Link
          href={`/${lang}/docs/components`}
          className={cn(
            'text-secondary hover:bg-hover hover:text-foreground flex items-center justify-between gap-2 rounded-md px-2.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none',
            rowHeight
          )}
        >
          {t.allComponents}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}
