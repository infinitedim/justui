import type { PART_GROUPS } from '@/lib/constants/part-groups';

/** One runner of the components page. */
export type PartGroup = (typeof PART_GROUPS)[number];

/** Id of a runner, the key of its name in the page copy. */
export type PartGroupId = PartGroup['id'];
