import type { DartTokenKind } from '@/lib/types';

export interface DartToken {
  readonly text: string;
  readonly kind: DartTokenKind;
}
