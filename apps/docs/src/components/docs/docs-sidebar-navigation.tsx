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
  const [highlight, setHighlight] = useState<{
    index: number;
    visible: boolean;
    snap: boolean;
  }>({ index: 0, visible: false, snap: true });

  const show = (url: string): void => {
    const index = sections.findIndex((section) => section.url === url);
    if (index < 0) return;
    setHighlight((prev) => ({ index, visible: true, snap: !prev.visible }));
  };
  const hide = (): void => {
    setHighlight((prev) => ({ ...prev, visible: false }));
  };

  return (
    <div className="relative isolate flex flex-col" onPointerLeave={hide}>
      <span
        aria-hidden="true"
        data-section-highlight=""
        className={cn(
          'bg-hover pointer-events-none absolute inset-x-0 top-0 rounded-md duration-180 ease-out motion-reduce:transition-none',
          highlight.snap
            ? 'transition-opacity'
            : 'transition-[transform,opacity]',
          rowHeight
        )}
        style={{
          opacity: highlight.visible ? 1 : 0,
          transform: `translateY(${highlight.index * 100}%)`,
        }}
      />
      {sections.map((section) => {
        const active = section.$folder === root;
        const Icon = sectionIcons[section.url.split('/')[3] ?? ''] ?? BookOpen;
        return (
          <Link
            key={section.url}
            href={section.url}
            aria-current={active ? 'location' : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') show(section.url);
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) {
                show(section.url);
              }
            }}
            onBlur={(event) => {
              if (
                event.relatedTarget instanceof Node &&
                event.currentTarget.parentElement?.contains(event.relatedTarget)
              ) {
                return;
              }
              hide();
            }}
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
  const { collapsed, setCollapsed } = useSidebar();
  const navRef = useRef<HTMLElement | null>(null);
  const t = getSiteDictionary(lang);
  useSidebarItemHighlight(navRef);

  useEffect(() => {
    const tablet = window.matchMedia('(768px <= width < 1024px)');
    // Restore a wide reading column on tablets and respect manual toggles
    // until the viewport crosses the breakpoint again.
    const sync = () => setCollapsed(tablet.matches);
    sync();
    if (!tablet.matches) {
      const layout = document.getElementById('nd-docs-layout');
      if (layout) layout.dataset.sidebarReady = 'true';
    }
    tablet.addEventListener('change', sync);
    return () => tablet.removeEventListener('change', sync);
  }, [setCollapsed]);

  useEffect(() => {
    const tablet = window.matchMedia('(768px <= width < 1024px)');
    if (!tablet.matches || collapsed) {
      const layout = document.getElementById('nd-docs-layout');
      if (layout) layout.dataset.sidebarReady = 'true';
    }
  }, [collapsed]);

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
