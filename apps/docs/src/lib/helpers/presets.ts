import type { JustUIPreset } from '@/lib/types/presets';
import { PRESETS } from '@/lib/constants/presets';

export function isPreset(value: unknown): value is JustUIPreset {
  return (
    typeof value === 'string' && PRESETS.some((preset) => preset === value)
  );
}

/** CSS class that applies a preset's complete token set to a subtree. */
export function presetScopeClass(preset: JustUIPreset): string {
  return preset === 'neobrutalism' ? 'theme-neobrutalism' : 'preset-default';
}
