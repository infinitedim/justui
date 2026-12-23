import type { PartGroupId } from '@/lib/types/part-groups';

/**
 * Copy of the components page (`/[lang]/docs/components`). `{count}` and
 * `{name}` are filled with `formatMessage`; counts come from
 * `src/lib/parts.ts`, never from the copy.
 */
export interface ComponentsPageDictionary {
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  copyPart: string;
  openDocs: string;
  /** Runner names (landing v3 `ixA`-`ixF`). */
  groups: Record<PartGroupId, string>;
}
