import type { ComponentsPageDictionary } from '@/lib/interfaces/components-page-translations';
import type { Locale, PartGroup } from '@/lib/types';
import type { KitDictionary } from '@/lib/interfaces/kit-translations';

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
  copy: PartCopy;
}
