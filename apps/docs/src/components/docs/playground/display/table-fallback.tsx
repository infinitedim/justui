'use client';

// Client leaf: interactive table fallback supporting sort, select, and variants.
import { useState } from 'react';
import { KitTable } from '@/components/runner-kit/kit-data';
import { cn } from '@/lib/helpers/cn';
import {
  TABLE_ROWS,
  sortTableRows,
  toggleTableKey,
  type TableConfig,
  type TableVariant,
} from './table-fallback-helpers';
import { TableBodyRows, TableHeaderRow } from './table-fallback-parts';

export { TABLE_ROWS, type TableConfig, type TableVariant };

function isKitTableDefault(config: TableConfig): boolean {
  return (
    config.variant === 'minimal' &&
    !config.selectable &&
    !config.sortable &&
    !config.stickyHeader &&
    config.count === 2
  );
}

/** Semantic fallback for JustTable matching Ink and Paper --ip-* tokens. */
export function TableFallback({
  config,
  columns,
  selectAllLabel,
}: {
  config: TableConfig;
  columns: readonly [string, string];
  selectAllLabel: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [ascending, setAscending] = useState(true);
  if (isKitTableDefault(config)) {
    return <KitTable columns={columns} rows={TABLE_ROWS.slice(0, 2)} />;
  }
  const baseRows = TABLE_ROWS.slice(0, config.count);
  const rows = config.sortable
    ? sortTableRows(baseRows, sortCol, ascending)
    : baseRows;
  const allSelected =
    rows.length > 0 && rows.every((row) => selected.has(row[0]));
  const cellBorder =
    config.variant === 'default_'
      ? 'border-r-(length:--ip-separator-width) border-(--ip-part-separator) last:border-r-0'
      : '';
  const handleSort = (index: number) => {
    if (sortCol === index) setAscending((prev) => !prev);
    else {
      setSortCol(index);
      setAscending(true);
    }
  };
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(rows.map((row) => row[0])));
  return (
    <div
      className={cn(
        'w-full max-w-68 overflow-x-auto overscroll-contain',
        config.stickyHeader && 'max-h-36 overflow-y-auto'
      )}
    >
      <table className="text-ip-text-primary w-full border-collapse border-(length:--ip-line) border-(--ip-part-container-border) text-[13px]">
        <TableHeaderRow
          columns={columns}
          selectable={config.selectable}
          sortable={config.sortable}
          sortCol={sortCol}
          ascending={ascending}
          allSelected={allSelected}
          selectAllLabel={selectAllLabel}
          stickyHeader={config.stickyHeader}
          borderClass={cellBorder}
          onToggleAll={toggleAll}
          onSort={handleSort}
        />
        <TableBodyRows
          rows={rows}
          variant={config.variant}
          selectable={config.selectable}
          selected={selected}
          borderClass={cellBorder}
          onToggle={(key) => setSelected((prev) => toggleTableKey(prev, key))}
        />
      </table>
    </div>
  );
}
