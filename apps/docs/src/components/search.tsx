'use client';

// Client leaf: wraps Fumadocs search dialog with scope filters, recent searches, and CLI copy.
import { useEffect, useRef, useState } from 'react';
import { useI18n } from 'fumadocs-ui/contexts/i18n';
import {
  SearchDialog,
  SearchDialogContent,
  SearchDialogOverlay,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import { SearchDialogBody } from '@/components/docs/search/search-dialog-body';
import { buildEmptySearchItems } from '@/components/docs/search/search-dialog-empty';
import {
  stripInlineMd,
  summarizeTableRow,
} from '@/components/docs/search/search-dialog-item';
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
import { useDocsSearch } from '@/lib/helpers/use-docs-search';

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

function focusCombobox(container: HTMLDivElement | null): void {
  const input = container?.querySelector('input[role="combobox"]');
  if (input instanceof HTMLInputElement) input.focus();
}

function useActiveSearchLocale(lang?: string) {
  const { locale } = useI18n();
  const rawLocale = lang ?? locale ?? 'en';
  return isLocale(rawLocale) ? rawLocale : 'en';
}

function useFilteredRecents(open: boolean, activeTag: SearchTag) {
  const [recents, setRecents] = useRecentsOnOpen(open);
  const filtered = recents.filter(
    (entry) => activeTag === 'all' || resolveSearchTag(entry.url) === activeTag
  );
  return { filtered, setRecents };
}

export function CustomSearchDialog({ lang, ...props }: SharedProps) {
  const activeLocale = useActiveSearchLocale(lang);
  const copy = getSearchDictionary(activeLocale);
  const [activeTag, setActiveTag] = useState<SearchTag>('all');
  const { filtered, setRecents } = useFilteredRecents(props.open, activeTag);
  const opener = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const s = useDocsSearch({
    locale: activeLocale,
    tag: activeTag === 'all' ? undefined : activeTag,
  });
  const showEmptyState = s.search.trim().length === 0;
  const empty = buildEmptySearchItems(activeLocale, copy, activeTag);
  const focusSearchInput = (): void => focusCombobox(contentRef.current);
  const handleSelect = (item: SearchItemType): void => {
    if (item.type === 'action' || typeof item.url !== 'string') return;
    const title = extractItemTitle(item);
    if (title.length > 0) {
      setRecents(pushRecentSearch({ id: item.id, title, url: item.url }));
      s.setSearch('');
    }
  };
  return (
    <SearchDialog
      search={s.search}
      onSearchChange={s.setSearch}
      isLoading={s.isLoading}
      data={s.data}
      error={s.error}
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
          search={s.search}
          setSearch={s.setSearch}
          activeTag={activeTag}
          setActiveTag={setActiveTag}
          correctedQuery={s.response?.correctedQuery ?? null}
          suggestion={s.response?.suggestion ?? null}
          strict={s.strict}
          resultCount={s.response ? s.response.results.length : null}
          isLoading={s.isLoading}
          itemMeta={s.itemMeta}
          filteredRecents={filtered}
          empty={empty}
          showEmptyState={showEmptyState}
          onSearchInstead={() => {
            s.setStrict(true);
            focusSearchInput();
          }}
          onApplySuggestion={(next) => {
            s.setSearch(next);
            focusSearchInput();
          }}
          onCompositionStart={() => s.setIsComposing(true)}
          onCompositionEnd={() => s.setIsComposing(false)}
          onSelectRecent={(entry) => {
            setRecents(pushRecentSearch(entry));
            s.setSearch('');
          }}
          onRemoveRecent={(url) => setRecents(removeRecentSearch(url))}
          onFocusInput={focusSearchInput}
        />
      </SearchDialogContent>
    </SearchDialog>
  );
}
