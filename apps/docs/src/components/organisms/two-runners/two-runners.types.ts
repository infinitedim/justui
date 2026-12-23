import type { ReactNode } from 'react';
import type { Locale, JustUIPreset } from '@/lib/types';
import type { KitDictionary } from '@/lib/interfaces/kit-translations';
import type { LandingDictionary } from '@/lib/interfaces/landing-translations';

export interface TwoRunnersProps {
  lang: Locale;
}

export interface RunnerColumnProps {
  side: 'a' | 'b';
  preset: JustUIPreset;
  children: ReactNode;
}

export interface RunnerDraft {
  updates: boolean;
  digest: boolean;
  volume: number;
  email: string;
  remember: boolean;
}

export type RunnerChange = <K extends keyof RunnerDraft>(
  key: K,
  value: RunnerDraft[K]
) => void;

export interface SettingsScreenProps {
  kit: KitDictionary;
  copy: Pick<
    LandingDictionary,
    'removeDevice' | 'digestOffTitle' | 'digestOffBody'
  >;
  draft: RunnerDraft;
  showSaved: boolean;
  onChange: RunnerChange;
  onCancel: () => void;
  onRemoveDevice: () => void;
  onSave: (form: HTMLFormElement) => void;
}
