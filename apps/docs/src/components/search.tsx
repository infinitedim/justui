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
  RecentSearchList,
  SearchNoResults,
} from '@/components/docs/search/search-dialog-empty';
import { SearchFooterBar } from '@/components/docs/search/search-dialog-footer';
import {
  SearchCompactTable,
  SearchListRow,
  stripInlineMd,
  summarizeTableRow,
} from '@/components/docs/search/search-dialog-item';
import {
  SearchHeaderBar,
  SearchScopeBar,
} from '@/components/docs/search/search-dialog-parts';
import { useSearchItemHighlight } from '@/components/docs/search/use-search-item-highlight';
import { isLocale } from '@/lib/helpers/i18n';
import {
  pushRecentSearch,
  readRecentSearches,
  removeRecentSearch,
  type RecentSearchItem,
} from '@/lib/helpers/search-recent';
import { resolveSearchTag, type SearchTag } from '@/lib/helpers/search-tags';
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
    if ('table' in item && item.table) {
      const [cell] = summarizeTableRow(item);
      if (cell.length > 0) return cell.slice(0, 256);
    }
    const clean = stripInlineMd(item.content);
    if (clean.length > 0) return clean.slice(0, 256);
  }
  const lastBreadcrumb = item.breadcrumbs?.at(-1);
  if (typeof lastBreadcrumb === 'string' && lastBreadcrumb.trim().length > 0) {
    return lastBreadcrumb.trim().slice(0, 256);
  }
  return item.url.slice(0, 256);
}

function captureOpener(ref: React.RefObject<HTMLElement | null>): void {
  const el = document.activeElement;
  ref.current = el instanceof HTMLElement && el !== document.body ? el : null;
}

function restoreOpener(
  ref: React.RefObject<HTMLElement | null>,
  event: Event
): void {
  const target = ref.current;
  ref.current = null;
  if (!target?.isConnected) return;
  event.preventDefault();
  target.focus();
}

const CONTENT_CLASS =
  'fumadocs-theme border-border-control bg-card text-foreground *:not-first:border-border-subtle max-w-2xl rounded-(--just-radius-lg) border shadow-none';
const LIST_CLASS =
  '[&_::highlight(fd-search)]:bg-(--just-selection) [&_::highlight(fd-search)]:text-foreground [&_::highlight(fd-search)]:no-underline [&_code]:text-xs [&_strong]:font-medium box-content [&>#fd-search-list]:max-h-100 [&>#fd-search-list]:scroll-py-3 [&>#fd-search-list]:p-3';

function useRecentsOnOpen(open: boolean) {
  const [recents, setRecents] = useState<readonly RecentSearchItem[]>([]);
  useEffect(() => {
    if (open) setRecents(readRecentSearches());
  }, [open]);
  return [recents, setRecents] as const;
}

function SearchHighlightMount({
  contentRef,
}: {
  contentRef: React.RefObject<HTMLElement | null>;
}) {
  useSearchItemHighlight(contentRef);
  return null;
}

function SearchDialogBody(p: {
  activeLocale: string;
  copy: ReturnType<typeof getSearchDictionary>;
  search: string;
  setSearch: (v: string) => void;
  activeTag: SearchTag;
  setActiveTag: (tag: SearchTag) => void;
  filteredRecents: readonly RecentSearchItem[];
  empty: ReturnType<typeof buildEmptySearchItems>;
  showEmptyState: boolean;
  onSelectRecent: (item: RecentSearchItem) => void;
  onRemoveRecent: (url: string) => void;
  onFocusInput: () => void;
}) {
  return (
    <>
      <div className="shrink-0">
        <SearchHeaderBar
          search={p.search}
          onSearchChange={p.setSearch}
          copy={p.copy}
          onFocusInput={p.onFocusInput}
        />
        <SearchScopeBar
          activeTag={p.activeTag}
          onTagChange={p.setActiveTag}
          copy={p.copy}
        />
      </div>
      {p.showEmptyState ? (
        <RecentSearchList
          recents={p.filteredRecents}
          copy={p.copy}
          onSelectRecent={p.onSelectRecent}
          onRemoveRecent={p.onRemoveRecent}
          onFocusInput={p.onFocusInput}
        />
      ) : null}
      {/* Fumadocs scrolls the active option inside the listbox. */}
      <SearchDialogList
        items={p.showEmptyState ? p.empty.items : undefined}
        Empty={() => (
          <SearchNoResults
            locale={p.activeLocale}
            copy={p.copy}
            activeTag={p.activeTag}
            onClearFilter={() => p.setActiveTag('all')}
            onFocusInput={p.onFocusInput}
          />
        )}
        Item={({ item, table, onClick }) => (
          <SearchListRow
            item={item}
            table={table}
            onClick={onClick}
            emptyMeta={p.showEmptyState ? p.empty.meta : undefined}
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
  const rawLocale = lang ?? locale ?? 'en';
  const activeLocale = isLocale(rawLocale) ? rawLocale : 'en';
  const copy = getSearchDictionary(activeLocale);
  const [activeTag, setActiveTag] = useState<SearchTag>('all');
  const [recents, setRecents] = useRecentsOnOpen(props.open);
  const opener = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { search, setSearch, data, isLoading, error } = useDocsSearch({
    type: 'fetch',
    locale: activeLocale,
    tag: activeTag === 'all' ? undefined : activeTag,
    delayMs: 150,
  });
  const showEmptyState = search.trim().length === 0;
  const filteredRecents = recents.filter(
    (entry) => activeTag === 'all' || resolveSearchTag(entry.url) === activeTag
  );
  const empty = buildEmptySearchItems(activeLocale, copy, activeTag);

  function focusSearchInput(): void {
    const input = contentRef.current?.querySelector('input[role="combobox"]');
    if (input instanceof HTMLInputElement) input.focus();
  }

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
        ref={contentRef}
        onOpenAutoFocus={() => captureOpener(opener)}
        onCloseAutoFocus={(event) => restoreOpener(opener, event)}
        className={CONTENT_CLASS}
      >
        <SearchHighlightMount contentRef={contentRef} />
        <SearchDialogBody
          activeLocale={activeLocale}
          copy={copy}
          search={search}
          setSearch={setSearch}
          activeTag={activeTag}
          setActiveTag={setActiveTag}
          filteredRecents={filteredRecents}
          empty={empty}
          showEmptyState={showEmptyState}
          onSelectRecent={(entry) => {
            setRecents(pushRecentSearch(entry));
            setSearch('');
          }}
          onRemoveRecent={(url) => setRecents(removeRecentSearch(url))}
          onFocusInput={focusSearchInput}
        />
      </SearchDialogContent>
    </SearchDialog>
  );
}
