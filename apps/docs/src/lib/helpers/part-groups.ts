/**
 * Parts whose demo needs a wide cell: v3 `ixCellW`, plus breadcrumb, whose
 * live trail is wider than a narrow cell.
 */
const WIDE_PARTS: ReadonlySet<string> = new Set([
  'breadcrumb',
  'date-picker',
  'date-range-picker',
  'time-picker',
  'bottom-nav',
  'sidebar',
  'dialog',
  'sheet',
  'carousel',
  'table',
  'accordion',
  'scroll-area',
  'resizable',
]);

/** True when [slug]'s demo takes a wide cell on the components page. */
export function isWidePart(slug: string): boolean {
  return WIDE_PARTS.has(slug);
}
