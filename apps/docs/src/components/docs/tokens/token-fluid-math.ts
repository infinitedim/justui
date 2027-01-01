import {
  FLUID_MAX_WIDTH,
  FLUID_MIN_WIDTH,
} from '@/lib/constants/token-docs-data';

/** Linearly interpolates between min and max across [640, 1024] px. */
export function lerpFluid(min: number, max: number, width: number): number {
  const clamped = Math.min(FLUID_MAX_WIDTH, Math.max(FLUID_MIN_WIDTH, width));
  const t = (clamped - FLUID_MIN_WIDTH) / (FLUID_MAX_WIDTH - FLUID_MIN_WIDTH);
  return Number((min + (max - min) * t).toFixed(2));
}

/** Matches JustFluidTypography.withAdaptiveHeight (1.6 at <=12px, 1.15 at >=36px). */
export function adaptiveLineHeight(fontSize: number): number {
  if (fontSize <= 12) return 1.6;
  if (fontSize >= 36) return 1.15;
  const t = (fontSize - 12) / (36 - 12);
  return Number((1.6 - (1.6 - 1.15) * t).toFixed(2));
}

/** Computes a compact CSS box-shadow string matching InkShadowScheme / NeobrutalismShadowScheme. */
export function shadowCss(
  preset: 'default' | 'neobrutalism',
  dark: boolean,
  defaultElevation: number | null,
  neoOffset: number
): string {
  if (preset === 'neobrutalism') {
    const color = dark ? '#f1f0ee' : '#11100f';
    return `${neoOffset}px ${neoOffset}px 0 0 ${color}`;
  }
  if (defaultElevation === null) return 'none';
  const color = dark ? 'rgba(17, 16, 15, 0.40)' : 'rgba(17, 16, 15, 0.06)';
  return `0 ${defaultElevation}px ${defaultElevation * 2}px 0 ${color}`;
}
