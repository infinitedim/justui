import { GENERATED_COMPONENTS } from '@/lib/components.generated';

/** Public part slugs in registry alphabetical order (`_shared_*` excluded). */
export const PART_SLUGS: readonly string[] = GENERATED_COMPONENTS.map(
  (component) => component.slug
);

/** Number of public parts on every runner. */
export const PART_COUNT: number = PART_SLUGS.length;
