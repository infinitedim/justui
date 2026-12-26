'use client';

// Client leaf: renders grouped quick-link rows, compact table rows, and standard search hits.
import { Fragment } from 'react';
import { ArrowRight, BookOpen, Box, Table2 } from 'lucide-react';
import {
  useHighlightQuery,
  type SearchResultTable,
} from 'fumadocs-core/search/client';
import {
  SearchDialogListItem,
  useSearch,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type { EmptyGroupKey, EmptyItemMeta } from './search-dialog-empty';

const GROUP_ICONS = {
  start: ArrowRight,
  components: Box,
  guides: BookOpen,
} satisfies Record<Exclude<EmptyGroupKey, 'recent'>, typeof Box>;

/** Strips inline Markdown links, code ticks, and emphasis markers while keeping snake_case intact. */
export function stripInlineMd(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/(^|[\s([{"'])(_+)([^_]+)\2(?=$|[\s)\]}"'.,;:!?])/g, '$1$3')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extracts `[primaryCell, remainingCellsSummary]` from a Markdown table row result. */
export function summarizeTableRow(item: SearchItemType): [string, string] {
  if (!('content' in item) || typeof item.content !== 'string') return ['', ''];
  const lines = item.content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^[|\s:-]+$/.test(line));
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

function extractTableHeaderLabel(table: SearchResultTable): string | undefined {
  if (!table.header || typeof table.header !== 'object') return undefined;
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

const ACTIVE_ROW_CLASS =
  'rounded-(--just-radius-md) aria-selected:bg-hover aria-selected:ring-1 aria-selected:ring-inset aria-selected:ring-border-control';

function EmptySearchRow(p: {
  item: SearchItemType;
  meta: EmptyItemMeta;
  onClick: () => void;
}) {
  const Icon = GROUP_ICONS[p.meta.groupKey];
  const heading = p.meta.isFirstInGroup ? (
    <div
      role="presentation"
      className="text-tertiary px-2.5 pt-2 pb-1 text-xs font-medium"
    >
      {p.meta.groupLabel}
    </div>
  ) : null;
  return (
    <Fragment>
      {heading}
      <SearchDialogListItem
        item={p.item}
        onClick={p.onClick}
        className={`flex min-w-0 items-center gap-2 text-sm ${ACTIVE_ROW_CLASS}`}
      >
        <Icon className="text-tertiary size-4 shrink-0" aria-hidden="true" />
        <span className="text-foreground truncate font-medium">
          {p.meta.label}
        </span>
      </SearchDialogListItem>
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

export function SearchListRow(p: {
  item: SearchItemType;
  table?: SearchResultTable;
  onClick: () => void;
  emptyMeta?: ReadonlyMap<string, EmptyItemMeta>;
}) {
  const meta = p.emptyMeta?.get(p.item.id);
  if (meta !== undefined) {
    return (
      <EmptySearchRow item={p.item} meta={meta} onClick={p.onClick} />
    );
  }
  if (p.table !== undefined) {
    return (
      <SearchDialogListItem
        item={p.item}
        table={p.table}
        onClick={p.onClick}
        className={`not-first:border-t-0 px-2.5 py-1.5 text-sm ${ACTIVE_ROW_CLASS}`}
      >
        <SearchTableRowContent item={p.item} />
      </SearchDialogListItem>
    );
  }
  return (
    <SearchDialogListItem
      item={p.item}
      onClick={p.onClick}
      className={`${ACTIVE_ROW_CLASS} ${
        p.item.type === 'text' ? '[&_.prose]:text-secondary' : ''
      }`}
    />
  );
}
