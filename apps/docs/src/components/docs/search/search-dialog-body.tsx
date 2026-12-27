import { SearchDialogList } from 'fumadocs-ui/components/dialog/search';
import type { buildEmptySearchItems } from '@/components/docs/search/search-dialog-empty';
import {
  RecentSearchList,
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
import type { RecentSearchItem } from '@/lib/helpers/search-recent';
import type { SearchTag } from '@/lib/helpers/search-tags';
import type { getSearchDictionary } from '@/lib/helpers/search-translations';

const LIST_CLASS =
  '[&_::highlight(fd-search)]:bg-(--just-selection) [&_::highlight(fd-search)]:text-foreground [&_::highlight(fd-search)]:no-underline [&_code]:text-xs [&_strong]:font-medium box-content [&>#fd-search-list]:max-h-100 [&>#fd-search-list]:scroll-py-3 [&>#fd-search-list]:p-3';

export function SearchDialogBody(p: {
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
