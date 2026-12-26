'use client';

// Client leaf: renders grouped empty-state rows, sibling remove buttons, and compact table rows.
import { Fragment } from 'react';
import { ArrowRight, BookOpen, Box, Clock, Table2, X } from 'lucide-react';
import {
  useHighlightQuery,
  type SearchResultTable,
} from 'fumadocs-core/search/client';
import {
  SearchDialogListItem,
  useSearch,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';
import type { EmptyGroupKey, EmptyItemMeta } from './search-dialog-empty';

const GROUP_ICONS = {
  recent: Clock,
  start: ArrowRight,
  components: Box,
  guides: BookOpen,
} satisfies Record<EmptyGroupKey, typeof Clock>;

function stripInlineMd(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function summarizeTableRow(item: SearchItemType): [string, string] {
  if (!('content' in item) || typeof item.content !== 'string') return ['', ''];
  const lines = item.content
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^[|\s:-]+$/.test(l));
  const last = lines.at(-1) ?? '';
  const cells = last.split('|').map(stripInlineMd).filter(Boolean);
  return [cells[0] ?? last, cells.slice(1).join(' - ')];
}

function readBreadcrumbs(item: SearchItemType): string {
  if (item.type === 'action' || !item.breadcrumbs) return '';
  const parts: Array<string> = [];
  for (const crumb of item.breadcrumbs) {
    if (typeof crumb === 'string') parts.push(crumb);
  }
  return parts.join(' / ');
}

function SearchTableRowContent({ item }: { item: SearchItemType }) {
  const { query } = useSearch();
  const highlightRef = useHighlightQuery(query);
  const [primary, secondary] = summarizeTableRow(item);
  const breadcrumbs = readBreadcrumbs(item);

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {breadcrumbs ? (
        <span className="text-tertiary truncate text-xs">{breadcrumbs}</span>
      ) : null}
      <div ref={highlightRef} className="flex min-w-0 items-start gap-2">
        <Table2
          className="text-tertiary mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="text-foreground truncate text-sm font-medium">
            {primary}
          </div>
          {secondary ? (
            <div className="text-secondary line-clamp-2 text-xs">
              {secondary}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function EmptySearchRow(p: {
  item: SearchItemType;
  meta: EmptyItemMeta;
  onClick: () => void;
  copy: SearchDictionary;
  onRemoveRecent: (url: string) => void;
}) {
  const Icon = GROUP_ICONS[p.meta.groupKey];
  const option = (
    <SearchDialogListItem
      item={p.item}
      onClick={p.onClick}
      className="flex min-w-0 flex-1 items-center gap-2 text-sm"
    >
      <Icon className="text-tertiary size-4 shrink-0" aria-hidden="true" />
      <span className="text-foreground truncate font-medium">
        {p.meta.label}
      </span>
    </SearchDialogListItem>
  );
  const heading = p.meta.isFirstInGroup ? (
    <div
      role="presentation"
      className="text-tertiary px-2.5 pt-2 pb-1 text-xs font-medium"
    >
      {p.meta.groupLabel}
    </div>
  ) : null;
  if (!p.meta.isRecent || p.meta.recentUrl === undefined)
    return (
      <Fragment>
        {heading}
        {option}
      </Fragment>
    );
  const recentUrl = p.meta.recentUrl;
  return (
    <Fragment>
      {heading}
      <div role="presentation" className="flex items-center gap-1">
        {option}
        <button
          type="button"
          aria-label={formatMessage(p.copy.actions.removeRecent, {
            title: p.meta.label,
          })}
          onClick={() => p.onRemoveRecent(recentUrl)}
          className="text-tertiary hover:bg-hover hover:text-foreground inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-(--just-radius-sm)"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </Fragment>
  );
}

export function SearchCompactTable(p: {
  table: SearchResultTable;
  Item: (q: {
    item: SearchItemType;
    table?: SearchResultTable;
    onClick: () => void;
  }) => React.ReactNode;
  onSelect: (item: SearchItemType) => void;
}) {
  return (
    <div
      role={p.table.header ? 'group' : 'presentation'}
      className="border-border-subtle ms-3 flex flex-col gap-0.5 border-s py-1 ps-2.5 pe-1"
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

export function SearchListRow(p: {
  item: SearchItemType;
  table?: SearchResultTable;
  onClick: () => void;
  emptyMeta: ReadonlyMap<string, EmptyItemMeta>;
  copy: SearchDictionary;
  onRemoveRecent: (url: string) => void;
}) {
  const meta = p.emptyMeta.get(p.item.id);
  if (meta !== undefined) {
    return (
      <EmptySearchRow
        item={p.item}
        meta={meta}
        onClick={p.onClick}
        copy={p.copy}
        onRemoveRecent={p.onRemoveRecent}
      />
    );
  }
  if (p.table !== undefined) {
    return (
      <SearchDialogListItem
        item={p.item}
        table={p.table}
        onClick={p.onClick}
        className="rounded-lg px-2.5 py-1.5 text-sm"
      >
        <SearchTableRowContent item={p.item} />
      </SearchDialogListItem>
    );
  }
  return (
    <SearchDialogListItem
      item={p.item}
      onClick={p.onClick}
      className={
        p.item.type === 'text' ? '[&_.prose]:text-secondary' : undefined
      }
    />
  );
}
