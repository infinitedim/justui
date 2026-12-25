import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import {
  TABLE_CELL,
  TABLE_RULE,
  type TableVariant,
} from './table-fallback-helpers';

export function TableHeaderCell({
  label,
  sortable,
  sorted,
  ascending,
  borderClass,
  onSort,
}: {
  label: string;
  sortable: boolean;
  sorted: boolean;
  ascending: boolean;
  borderClass: string;
  onSort: () => void;
}) {
  const SortIcon = sorted ? (ascending ? ArrowUp : ArrowDown) : ChevronsUpDown;
  const sortState = sorted ? (ascending ? 'ascending' : 'descending') : 'none';
  return (
    <th
      scope="col"
      aria-sort={sortable ? sortState : undefined}
      className={cn(
        TABLE_CELL,
        TABLE_RULE,
        borderClass,
        'bg-ip-sunken neo:bg-ip-surface text-ip-text-secondary font-semibold'
      )}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className="inline-flex min-h-6 cursor-pointer items-center gap-1 font-semibold"
        >
          <span>{label}</span>
          <SortIcon size={14} aria-hidden="true" />
        </button>
      ) : (
        label
      )}
    </th>
  );
}

export function TableHeaderRow({
  columns,
  selectable,
  sortable,
  sortCol,
  ascending,
  allSelected,
  selectAllLabel,
  stickyHeader,
  borderClass,
  onToggleAll,
  onSort,
}: {
  columns: readonly [string, string];
  selectable: boolean;
  sortable: boolean;
  sortCol: number | null;
  ascending: boolean;
  allSelected: boolean;
  selectAllLabel: string;
  stickyHeader: boolean;
  borderClass: string;
  onToggleAll: () => void;
  onSort: (index: number) => void;
}) {
  return (
    <thead className={cn(stickyHeader && 'sticky top-0 z-1')}>
      <tr>
        {selectable ? (
          <th
            scope="col"
            className={cn(
              TABLE_CELL,
              TABLE_RULE,
              borderClass,
              'bg-ip-sunken neo:bg-ip-surface w-9'
            )}
          >
            <label className="flex min-h-6 min-w-6 cursor-pointer items-center justify-center">
              <input
                type="checkbox"
                aria-label={selectAllLabel}
                checked={allSelected}
                onChange={onToggleAll}
                className="accent-inverse size-4 cursor-pointer"
              />
            </label>
          </th>
        ) : null}
        {columns.map((column, index) => (
          <TableHeaderCell
            key={column}
            label={column}
            sortable={sortable}
            sorted={sortCol === index}
            ascending={ascending}
            borderClass={borderClass}
            onSort={() => onSort(index)}
          />
        ))}
      </tr>
    </thead>
  );
}

export function TableBodyRows({
  rows,
  variant,
  selectable,
  selected,
  borderClass,
  onToggle,
}: {
  rows: ReadonlyArray<readonly [string, string]>;
  variant: TableVariant;
  selectable: boolean;
  selected: ReadonlySet<string>;
  borderClass: string;
  onToggle: (key: string) => void;
}) {
  return (
    <tbody>
      {rows.map((row, index) => {
        const isSelected = selectable && selected.has(row[0]);
        const isStriped = variant === 'striped' && index % 2 === 1;
        const rowRule = index < rows.length - 1 && TABLE_RULE;
        return (
          <tr
            key={row[0]}
            className={cn(
              isSelected
                ? 'bg-ip-hover neo:border-l-[3px] neo:border-l-ip-inverse font-semibold'
                : isStriped
                  ? 'bg-ip-sunken'
                  : 'bg-ip-surface'
            )}
          >
            {selectable ? (
              <td className={cn(TABLE_CELL, rowRule, borderClass)}>
                <label className="flex min-h-6 min-w-6 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label={row[0]}
                    checked={isSelected}
                    onChange={() => onToggle(row[0])}
                    className="accent-inverse size-4 cursor-pointer"
                  />
                </label>
              </td>
            ) : null}
            {row.map((value) => (
              <td
                key={value}
                className={cn(
                  TABLE_CELL,
                  rowRule,
                  borderClass,
                  'text-xs tabular-nums'
                )}
              >
                {value}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}
