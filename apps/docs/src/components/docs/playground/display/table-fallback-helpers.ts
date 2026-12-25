export type TableVariant = 'default_' | 'striped' | 'minimal';

export interface TableConfig {
  variant: TableVariant;
  count: number;
  selectable: boolean;
  sortable: boolean;
  stickyHeader: boolean;
}

export const TABLE_ROWS: ReadonlyArray<readonly [string, string]> = [
  ['button', 'lib/widgets/button'],
  ['card', 'lib/widgets/card'],
  ['dialog', 'lib/widgets/dialog'],
  ['input', 'lib/widgets/input'],
  ['table', 'lib/widgets/table'],
];

export const TABLE_CELL = 'px-2.5 py-[7px] text-left';
export const TABLE_RULE =
  'border-b-(length:--ip-separator-width) border-(--ip-part-separator)';

export function sortTableRows(
  rows: ReadonlyArray<readonly [string, string]>,
  sortColumn: number | null,
  ascending: boolean
): ReadonlyArray<readonly [string, string]> {
  if (sortColumn === null) return rows;
  const col = sortColumn === 1 ? 1 : 0;
  return [...rows].sort((a, b) =>
    ascending ? a[col].localeCompare(b[col]) : b[col].localeCompare(a[col])
  );
}

export function toggleTableKey(
  set: ReadonlySet<string>,
  key: string
): Set<string> {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}
