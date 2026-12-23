import type { CUT_POOL } from '@/lib/constants/cut-deal';
import type { locales } from '@/lib/constants/i18n';
import type { INSTALL_PLATFORMS } from '@/lib/constants/install-commands';
import type { PART_GROUPS } from '@/lib/constants/part-groups';
import type { PRESETS } from '@/lib/constants/presets';

export type CutPartSlug = (typeof CUT_POOL)[number];

export type DartTokenKind =
  'plain' | 'success' | 'error' | 'warning' | 'secondary';

export type Locale = (typeof locales)[number];

export type InstallPlatform = (typeof INSTALL_PLATFORMS)[number];

/** One runner of the components page. */
export type PartGroup = (typeof PART_GROUPS)[number];

/** Id of a runner, the key of its name in the page copy. */
export type PartGroupId = PartGroup['id'];

export type PartLookup =
  | { readonly kind: 'empty' }
  | { readonly kind: 'exact'; readonly slug: string }
  | { readonly kind: 'near'; readonly best: string }
  | { readonly kind: 'none' };

export type JustUIPreset = (typeof PRESETS)[number];

/**
 * Outcome of an operation that can fail for expected reasons (bad input,
 * missing data, a failed load). Throw only for bugs (`docs-web.md`).
 */
export type Result<T, E = string> =
  { ok: true; value: T } | { ok: false; error: E };
