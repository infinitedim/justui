import type { RefObject } from 'react';
import type { CutPartSlug } from '@/lib/cut-deal';
import type { KitDictionary } from '@/lib/kit-translations';
import type { LandingDictionary } from '@/lib/landing-translations';

export interface CutSequenceProps {
  /** Active docs locale (`en` or `id`). */
  lang: string;
}

export type CutPhase = 'idle' | 'arm' | 'fly';

export interface CutSequenceState {
  deal: readonly CutPartSlug[];
  target: CutPartSlug;
  dealCut: readonly CutPartSlug[];
  cutDone: readonly CutPartSlug[];
  cutCur: CutPartSlug | null;
  cutPhase: CutPhase;
  cutView: CutPartSlug | null;
  command: string;
  busy: boolean;
}

export interface CutRunnerProps {
  deal: readonly CutPartSlug[];
  dealCut: readonly CutPartSlug[];
  cutCur: CutPartSlug | null;
  cutPhase: CutPhase;
  kit: KitDictionary;
  partsCount: string;
  cutPartTemplate: string;
  stageRef: RefObject<HTMLDivElement | null>;
  onPick: (slug: CutPartSlug) => void;
}

export interface CutCliPanelProps {
  cliRef: RefObject<HTMLDivElement | null>;
  codeRef: RefObject<HTMLDivElement | null>;
  command: string;
  busy: boolean;
  dealLabel: string;
  codeEmpty: string;
  cutViewA: string;
  rows: readonly CutPartSlug[];
  cutCur: CutPartSlug | null;
  cutView: CutPartSlug | null;
  onRedeal: () => void;
  onPick: (slug: CutPartSlug) => void;
}

export interface CutDictionarySlice {
  t: LandingDictionary;
}
