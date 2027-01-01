'use client';

// Client leaf: renders the floating language menu panel, sliding ink pill, and key nav.
import Link from 'next/link';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Route } from 'next';
import { cn } from '@/lib/helpers/cn';
import { htmlLang, withUrlSuffix } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types';
import { locales } from '@/lib/constants/i18n';
import {
  animateLangOpen,
  placeLangPill,
  resolveMenuFocusIndex,
} from './locale-switch-motion';

interface LocaleSwitchMenuProps {
  menuId: string;
  label: string;
  lang: Locale;
  activeLocale: Locale;
  localeNames: Record<Locale, string>;
  hrefs: Record<Locale, Route>;
  prefetch?: boolean;
  open: boolean;
  initialFocusIndex: number;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onClose: (returnFocus: boolean) => void;
  onSelectOtherLocale: (locale: Locale) => void;
}

function handleMenuListKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  itemRefs: React.RefObject<(HTMLAnchorElement | null)[]>,
  onClose: (returnFocus: boolean) => void
): void {
  const items = itemRefs.current.filter(
    (item): item is HTMLAnchorElement => item !== null
  );
  const currentIndex = items.findIndex(
    (item) => item === document.activeElement
  );
  const nextIndex = resolveMenuFocusIndex(
    event.key,
    currentIndex,
    items.length
  );
  if (nextIndex !== null) {
    event.preventDefault();
    items[nextIndex]?.focus({ preventScroll: true });
  } else if (event.key === 'Escape') {
    event.preventDefault();
    onClose(true);
  } else if (event.key === 'Tab') {
    onClose(false);
  } else if (event.key === ' ' && currentIndex >= 0) {
    event.preventDefault();
    items[currentIndex]?.click();
  }
}

interface LocaleOptionProps {
  locale: Locale;
  name: string;
  href: Route;
  prefetch?: boolean;
  checked: boolean;
  selected: boolean;
  itemRef: (node: HTMLAnchorElement | null) => void;
  onSelect: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

function LocaleOption({
  locale,
  name,
  href,
  prefetch,
  checked,
  selected,
  itemRef,
  onSelect,
}: LocaleOptionProps) {
  return (
    <Link
      ref={itemRef}
      href={href}
      hrefLang={htmlLang(locale)}
      lang={htmlLang(locale)}
      prefetch={prefetch}
      role="menuitemradio"
      aria-checked={checked}
      tabIndex={-1}
      onClick={onSelect}
      className={cn(
        'relative z-1 flex h-11 items-center justify-between rounded-[8px] px-3 text-[14px] transition-colors duration-150',
        selected
          ? 'text-ip-on-inverse font-semibold'
          : 'text-ip-text-primary hover:bg-ip-hover font-medium'
      )}
    >
      <span>{name}</span>
    </Link>
  );
}

function readUrlSuffix(): { search: string; hash: string } {
  return {
    search: window.location.search,
    hash: window.location.hash,
  };
}

/** Floating language menu list with WAI-ARIA `menuitemradio` keyboard handling. */
export function LocaleSwitchMenu({
  menuId,
  label,
  lang,
  activeLocale,
  localeNames,
  hrefs,
  prefetch,
  open,
  initialFocusIndex,
  menuRef,
  onClose,
  onSelectOtherLocale,
}: LocaleSwitchMenuProps) {
  const pillRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  // Menu mounts only on client open, so reading location avoids hydration drift.
  const [urlSuffix] = useState(readUrlSuffix);

  useEffect(() => {
    if (!open) return;
    const activeIndex = Math.max(0, locales.indexOf(lang));
    placeLangPill(pillRef.current, itemRefs.current, activeIndex, false);
    animateLangOpen(menuRef.current);
    itemRefs.current[initialFocusIndex]?.focus({ preventScroll: true });
  }, [initialFocusIndex, lang, menuRef, open]);

  return (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      tabIndex={-1}
      aria-label={label}
      onKeyDown={(event) => handleMenuListKeyDown(event, itemRefs, onClose)}
      className={cn(
        'bg-ip-raised border-ip-border-subtle absolute top-[calc(100%+8px)] right-0 z-50 min-w-55 rounded-[12px] border p-1.5 shadow-(--ip-shadow-lg) max-sm:right-auto max-sm:left-[calc(50%-110px)]',
        !open && 'pointer-events-none'
      )}
    >
      <div className="relative flex flex-col gap-0.5">
        <span
          ref={pillRef}
          aria-hidden="true"
          className="bg-ip-inverse pointer-events-none absolute inset-x-0 top-0 h-11 rounded-[8px]"
        />
        {locales.map((locale, index) => (
          <LocaleOption
            key={locale}
            locale={locale}
            name={localeNames[locale]}
            href={withUrlSuffix(
              hrefs[locale],
              urlSuffix.search,
              urlSuffix.hash
            )}
            prefetch={prefetch}
            checked={locale === lang}
            selected={locale === activeLocale}
            itemRef={(node) => {
              itemRefs.current[index] = node;
            }}
            onSelect={(event) => {
              if (locale === lang) {
                event.preventDefault();
                onClose(true);
                return;
              }
              placeLangPill(pillRef.current, itemRefs.current, index, true);
              onSelectOtherLocale(locale);
            }}
          />
        ))}
      </div>
    </div>
  );
}
