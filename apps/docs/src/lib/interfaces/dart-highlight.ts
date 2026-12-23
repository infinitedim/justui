import type { DartTokenKind } from '@/lib/types/dart-highlight';

export interface DartToken {
  readonly text: string;
  readonly kind: DartTokenKind;
}
