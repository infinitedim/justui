import type { CutPartSlug } from '@/lib/types';

export interface CutDeal {
  readonly deal: readonly CutPartSlug[];
  readonly target: CutPartSlug;
}
