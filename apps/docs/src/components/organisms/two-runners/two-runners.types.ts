import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n';
import type { KitDictionary } from '@/lib/kit-translations';
import type { LandingDictionary } from '@/lib/landing-translations';
import type { JustUIPreset } from '@/lib/presets';

export interface TwoRunnersProps {
  lang: Locale;
}

export interface RunnerColumnProps {
  side: 'a' | 'b';
  preset: JustUIPreset;
  inHand: string;
  current: JustUIPreset;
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
