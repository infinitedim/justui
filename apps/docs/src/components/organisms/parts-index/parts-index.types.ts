import type { ComponentsPageDictionary, KitDictionary } from '@/lib/interfaces';
import type { Locale, PartGroup } from '@/lib/types';

export interface PartsIndexProps {
  lang: Locale;
  /** Landing uses `h2`/`h3` inside `#parts`; components page keeps `h1`/`h2`. */
  variant?: 'page' | 'landing';
}

/** Copy every cell needs, resolved once per page. */
export interface PartCopy {
  lang: Locale;
  page: ComponentsPageDictionary;
  kit: KitDictionary;
  copied: string;
}

export interface PartRunnerProps {
  group: PartGroup;
  copy: PartCopy;
  headingLevel?: 'h2' | 'h3';
}

export interface PartCellProps {
  slug: string;
  groupName: string;
  copy: PartCopy;
}
