import type { RefObject } from 'react';
import type { CutPartSlug } from '@/lib/types/cut-deal';
import type { Locale } from '@/lib/types/i18n';
import type { KitDictionary } from '@/lib/interfaces/kit-translations';

export interface CutSequenceProps {
  /** Active docs locale (`en` or `id`). */
  lang: Locale;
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
  cutDone: readonly CutPartSlug[];
  cutCur: CutPartSlug | null;
  cutPhase: CutPhase;
  kit: KitDictionary;
  partsCount: string;
  cutPartTemplate: string;
  cutInspectTemplate: string;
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
