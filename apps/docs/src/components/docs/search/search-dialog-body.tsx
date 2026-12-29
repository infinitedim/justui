import { Fragment } from 'react';
import type { SearchResultTable } from 'fumadocs-core/search/client';
import {
  SearchDialogList,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import { SearchCorrectionBanner } from '@/components/docs/search/search-correction-banner';
import type { buildEmptySearchItems } from '@/components/docs/search/search-dialog-empty';
import {
  RecentSearchList,
  SearchNoResults,
} from '@/components/docs/search/search-dialog-empty';
import { SearchFooterBar } from '@/components/docs/search/search-dialog-footer';
import { SearchListRow } from '@/components/docs/search/search-dialog-item';
import {
  EmptySearchRow,
  SearchHeaderBar,
  SearchScopeBar,
} from '@/components/docs/search/search-dialog-parts';
import type { RecentSearchItem } from '@/lib/helpers/search-recent';
import type { SearchTag } from '@/lib/helpers/search-tags';
import type { getSearchDictionary } from '@/lib/helpers/search-translations';
import type { SearchHitMeta } from '@/lib/helpers/use-docs-search';

const LIST_CLASS =
  '[&_code]:text-xs [&_strong]:font-medium box-content [&>#fd-search-list]:max-h-100 [&>#fd-search-list]:scroll-py-3 [&>#fd-search-list]:p-3';

function extractTableHeaderLabel(table: SearchResultTable): string | undefined {
  const parts: Array<string> = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if ('value' in node && typeof node.value === 'string') {
      parts.push(node.value);
    }
    if ('children' in node && Array.isArray(node.children)) {
      for (const child of node.children) visit(child);
    }
  };
  visit(table.header);
  const label = parts.join(' ').replace(/\s+/g, ' ').trim();
  return label.length > 0 ? label : undefined;
}

function SearchCompactTable(p: {
  table: SearchResultTable;
  Item: (q: {
    item: SearchItemType;
    table?: SearchResultTable;
    onClick: () => void;
  }) => React.ReactNode;
  onSelect: (item: SearchItemType) => void;
}) {
  const headerLabel = extractTableHeaderLabel(p.table);
  return (
    <div
      role={headerLabel !== undefined ? 'group' : 'presentation'}
      aria-label={headerLabel}
      className="border-border-subtle ms-3 flex flex-col gap-1 border-s py-1 ps-2.5 pe-1"
    >
      {p.table.rows.map((row) => (
        <Fragment key={row.id}>
          {p.Item({
            item: row,
            table: p.table,
            onClick: () => p.onSelect(row),
          })}
        </Fragment>
      ))}
    </div>
  );
}

interface SearchDialogBodyProps {
  activeLocale: string;
  copy: ReturnType<typeof getSearchDictionary>;
  search: string;
  setSearch: (v: string) => void;
  activeTag: SearchTag;
  setActiveTag: (tag: SearchTag) => void;
  correctedQuery: string | null;
  suggestion: string | null;
  strict: boolean;
  resultCount: number | null;
  isLoading: boolean;
  itemMeta: ReadonlyMap<string, SearchHitMeta>;
  filteredRecents: readonly RecentSearchItem[];
  empty: ReturnType<typeof buildEmptySearchItems>;
  showEmptyState: boolean;
  onSearchInstead: () => void;
  onApplySuggestion: (suggestion: string) => void;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
  onSelectRecent: (item: RecentSearchItem) => void;
  onRemoveRecent: (url: string) => void;
  onFocusInput: () => void;
}

export function SearchDialogBody(p: SearchDialogBodyProps) {
  return (
    <>
      <div className="shrink-0">
        <SearchHeaderBar
          search={p.search}
          onSearchChange={p.setSearch}
          copy={p.copy}
          onFocusInput={p.onFocusInput}
          onCompositionStart={p.onCompositionStart}
          onCompositionEnd={p.onCompositionEnd}
        />
        <SearchScopeBar
          activeTag={p.activeTag}
          onTagChange={p.setActiveTag}
          copy={p.copy}
        />
        <SearchCorrectionBanner
          query={p.search}
          correctedQuery={p.correctedQuery}
          scopeLabel={p.activeTag === 'all' ? '' : p.copy.scopes[p.activeTag]}
          strict={p.strict}
          resultCount={p.showEmptyState ? null : p.resultCount}
          isLoading={p.isLoading}
          copy={p.copy}
          onSearchInstead={p.onSearchInstead}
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
            suggestion={p.suggestion}
            onApplySuggestion={p.onApplySuggestion}
            onClearFilter={() => p.setActiveTag('all')}
            onFocusInput={p.onFocusInput}
          />
        )}
        Item={({ item, table, onClick }) => {
          const em = p.showEmptyState ? p.empty.meta.get(item.id) : undefined;
          return em ? (
            <EmptySearchRow item={item} meta={em} onClick={onClick} />
          ) : (
            <SearchListRow
              item={item}
              table={table}
              onClick={onClick}
              itemMeta={p.showEmptyState ? undefined : p.itemMeta}
              copy={p.copy}
              correctedQuery={p.showEmptyState ? null : p.correctedQuery}
            />
          );
        }}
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
