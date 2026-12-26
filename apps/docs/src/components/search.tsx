'use client';

// Client leaf: wraps Fumadocs search dialog with scope filters, recent searches, and CLI copy.
import { useEffect, useRef, useState } from 'react';
import { useDocsSearch } from 'fumadocs-core/search/client';
import { useI18n } from 'fumadocs-ui/contexts/i18n';
import {
  SearchDialog,
  SearchDialogContent,
  SearchDialogList,
  SearchDialogOverlay,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import {
  buildEmptySearchItems,
  SearchNoResults,
} from '@/components/docs/search/search-dialog-empty';
import { SearchFooterBar } from '@/components/docs/search/search-dialog-footer';
import {
  SearchCompactTable,
  SearchListRow,
} from '@/components/docs/search/search-dialog-item';
import {
  SearchHeaderBar,
  SearchScopeBar,
} from '@/components/docs/search/search-dialog-parts';
import {
  pushRecentSearch,
  readRecentSearches,
  removeRecentSearch,
  type RecentSearchItem,
} from '@/lib/helpers/search-recent';
import { type SearchTag } from '@/lib/helpers/search-tags';
import { getSearchDictionary } from '@/lib/helpers/search-translations';

interface SharedProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Defaults to the fumadocs i18n locale of the page. */
  lang?: string;
}

function extractItemTitle(item: SearchItemType): string {
  if (item.type === 'action') return '';
  if (typeof item.content === 'string') {
    const lines = item.content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !/^[|\s:-]+$/.test(line));
    const first = (lines[0] ?? '')
      .replace(/^\|+|\|+$/g, '')
      .split('|')[0]
      ?.trim()
      .replace(/^`|`$/g, '');
    if (first !== undefined && first.length > 0) return first.slice(0, 256);
  }
  const lastBreadcrumb = item.breadcrumbs?.at(-1);
  if (typeof lastBreadcrumb === 'string' && lastBreadcrumb.trim().length > 0) {
    return lastBreadcrumb.trim().slice(0, 256);
  }
  return item.url.slice(0, 256);
}

function captureOpener(opener: React.RefObject<HTMLElement | null>): void {
  const active = document.activeElement;
  opener.current =
    active instanceof HTMLElement && active !== document.body ? active : null;
}

function restoreOpener(
  opener: React.RefObject<HTMLElement | null>,
  event: Event
): void {
  const target = opener.current;
  opener.current = null;
  if (!target?.isConnected) return;
  event.preventDefault();
  target.focus();
}

const CONTENT_CLASS =
  'fumadocs-theme border-border bg-card text-foreground *:not-first:border-border-subtle max-w-2xl rounded-lg border-(length:--just-border-width) [box-shadow:var(--just-shadow-solid)]';

const LIST_CLASS =
  '[&_::highlight(fd-search)]:text-foreground box-content [&_::highlight(fd-search)]:font-semibold [&_::highlight(fd-search)]:underline [&_::highlight(fd-search)]:underline-offset-2 [&>#fd-search-list]:max-h-100 [&>#fd-search-list]:scroll-py-3 [&>#fd-search-list]:p-3';

function useRecentsOnOpen(open: boolean) {
  const [recents, setRecents] = useState<readonly RecentSearchItem[]>([]);
  // Read localStorage only after open on the client to avoid hydration mismatches.
  useEffect(() => {
    if (open) setRecents(readRecentSearches());
  }, [open]);
  return [recents, setRecents] as const;
}

interface SearchDialogBodyProps {
  activeLocale: string;
  copy: ReturnType<typeof getSearchDictionary>;
  search: string;
  setSearch: (v: string) => void;
  activeTag: SearchTag;
  setActiveTag: (tag: SearchTag) => void;
  empty: ReturnType<typeof buildEmptySearchItems>;
  showEmptyState: boolean;
  onRemoveRecent: (url: string) => void;
}

function SearchDialogBody(p: SearchDialogBodyProps) {
  return (
    <>
      <div className="shrink-0">
        <SearchHeaderBar
          search={p.search}
          onSearchChange={p.setSearch}
          copy={p.copy}
        />
        <SearchScopeBar
          activeTag={p.activeTag}
          onTagChange={p.setActiveTag}
          copy={p.copy}
        />
      </div>
      {/* Fumadocs scrolls the active option inside the listbox. */}
      <SearchDialogList
        items={p.showEmptyState ? p.empty.items : undefined}
        Empty={() => (
          <SearchNoResults
            locale={p.activeLocale}
            copy={p.copy}
            activeTag={p.activeTag}
            onClearFilter={() => p.setActiveTag('all')}
          />
        )}
        Item={({ item, table, onClick }) => (
          <SearchListRow
            item={item}
            table={table}
            onClick={onClick}
            emptyMeta={p.empty.meta}
            copy={p.copy}
            onRemoveRecent={p.onRemoveRecent}
          />
        )}
        Table={({ table, Item, onSelect }) => (
          <SearchCompactTable table={table} Item={Item} onSelect={onSelect} />
        )}
        className={LIST_CLASS}
      />
      <SearchFooterBar
        copy={p.copy}
        emptyItems={p.empty.items}
        showEmptyState={p.showEmptyState}
      />
    </>
  );
}

export function CustomSearchDialog({ lang, ...props }: SharedProps) {
  const { locale } = useI18n();
  const activeLocale = lang ?? locale ?? 'en';
  const copy = getSearchDictionary(activeLocale);
  const [activeTag, setActiveTag] = useState<SearchTag>('all');
  const [recents, setRecents] = useRecentsOnOpen(props.open);
  const opener = useRef<HTMLElement | null>(null);
  const { search, setSearch, data, isLoading, error } = useDocsSearch({
    type: 'fetch',
    locale: activeLocale,
    tag: activeTag === 'all' ? undefined : activeTag,
    delayMs: 150,
  });
  const showEmptyState = search.trim().length === 0;
  const empty = buildEmptySearchItems(activeLocale, copy, recents, activeTag);

  function handleSelect(item: SearchItemType): void {
    if (item.type === 'action' || typeof item.url !== 'string') return;
    const title = extractItemTitle(item);
    if (title.length === 0) return;
    setRecents(pushRecentSearch({ id: item.id, title, url: item.url }));
    setSearch('');
  }

  return (
    <SearchDialog
      search={search}
      onSearchChange={setSearch}
      isLoading={isLoading}
      data={data}
      error={error}
      onSelect={handleSelect}
      {...props}
    >
      <SearchDialogOverlay className="backdrop-blur-none" />
      <SearchDialogContent
        onOpenAutoFocus={() => captureOpener(opener)}
        onCloseAutoFocus={(event) => restoreOpener(opener, event)}
        className={CONTENT_CLASS}
      >
        <SearchDialogBody
          activeLocale={activeLocale}
          copy={copy}
          search={search}
          setSearch={setSearch}
          activeTag={activeTag}
          setActiveTag={setActiveTag}
          empty={empty}
          showEmptyState={showEmptyState}
          onRemoveRecent={(url) => setRecents(removeRecentSearch(url))}
        />
      </SearchDialogContent>
    </SearchDialog>
  );
}
