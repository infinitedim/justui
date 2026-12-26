'use client';

// Client leaf: wraps Fumadocs search dialog with focus restore, quick links, and key hints.
import { useRef } from 'react';
import { useDocsSearch } from 'fumadocs-core/search/client';
import { useI18n } from 'fumadocs-ui/contexts/i18n';
import {
  SearchDialog,
  SearchDialogContent,
  SearchDialogFooter,
  SearchDialogHeader,
  SearchDialogInput,
  SearchDialogList,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import { localizedHref } from '@/lib/helpers/i18n';
import { getSearchDictionary } from '@/lib/helpers/search-translations';

interface SharedProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Defaults to the fumadocs i18n locale of the page. */
  lang?: string;
}

function KeyHint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <kbd className="border-border-control bg-card text-foreground rounded-(--just-radius-xs) border px-1.5 py-0.5 text-xs font-medium">
        {keys}
      </kbd>
      <span>{label}</span>
    </span>
  );
}

export function CustomSearchDialog({ lang, ...props }: SharedProps) {
  const { locale } = useI18n();
  const activeLocale = lang ?? locale ?? 'en';
  const copy = getSearchDictionary(activeLocale);
  // No `placeholder`/"no results" text here: SearchDialogInput/List already
  // default to fumadocs' own translated strings (t("Search"), "No results
  // found"), which layout.shared.tsx already registers an Indonesian
  // override for. Overriding them here would hardcode a single locale.
  const { search, setSearch, query } = useDocsSearch({
    type: 'fetch',
    locale: activeLocale,
  });

  const defaultItems: Array<SearchItemType> = copy.quickLinks.map((link) => ({
    id: link.id,
    type: 'page',
    content: link.label,
    url: localizedHref(activeLocale, link.path),
  }));

  // The dialog opens through the search context (nav buttons, Ctrl K), not
  // a Radix trigger, so Radix has nowhere to send focus on close. Remember
  // the element that opened it and return focus there.
  const opener = useRef<HTMLElement | null>(null);

  return (
    <SearchDialog search={search} onSearchChange={setSearch} {...props}>
      <SearchDialogContent
        onOpenAutoFocus={() => {
          const active = document.activeElement;
          opener.current =
            active instanceof HTMLElement && active !== document.body
              ? active
              : null;
        }}
        onCloseAutoFocus={(event) => {
          const target = opener.current;
          opener.current = null;
          if (!target?.isConnected) return;
          event.preventDefault();
          target.focus();
        }}
        className="fumadocs-theme border-border max-w-2xl rounded-lg border-(length:--just-border-width) [box-shadow:var(--just-shadow-solid)]"
      >
        <SearchDialogHeader className="border-border focus-within:ring-focus focus-within:ring-2 focus-within:ring-inset">
          <SearchDialogInput />
        </SearchDialogHeader>
        {/* Fumadocs scrolls the active option inside the listbox. */}
        <SearchDialogList
          items={
            query.data !== 'empty'
              ? query.data
              : search.trim().length === 0
                ? defaultItems
                : null
          }
          className="box-content [&>#fd-search-list]:max-h-100 [&>#fd-search-list]:scroll-py-3 [&>#fd-search-list]:p-3"
        />
        <SearchDialogFooter className="border-border-subtle bg-sunken text-secondary flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <KeyHint keys="Up/Down" label={copy.hints.navigate} />
            <KeyHint keys="Enter" label={copy.hints.open} />
          </div>
          <KeyHint keys="Esc" label={copy.hints.close} />
        </SearchDialogFooter>
      </SearchDialogContent>
    </SearchDialog>
  );
}
