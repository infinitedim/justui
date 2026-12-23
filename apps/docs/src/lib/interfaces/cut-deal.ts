import type { CutPartSlug } from '@/lib/types/cut-deal';

export interface CutDeal {
  readonly deal: readonly CutPartSlug[];
  readonly target: CutPartSlug;
}
