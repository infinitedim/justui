import type { JustUIPreset } from '@/lib/types';

export interface PresetSwatchProps {
  preset: JustUIPreset;
  /** Edge length in px. */
  size?: number;
  className?: string;
}
