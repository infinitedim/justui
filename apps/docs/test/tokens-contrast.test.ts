import { describe, expect, it } from 'vitest';
import { contrastRules, parts, roles } from '@/lib/tokens.generated';

type Mode = keyof typeof roles;
type Preset = keyof typeof parts;

function channelLuminance(byte: number): number {
  const srgb = byte / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function parseHexLuminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) {
    throw new Error(`Expected 6-digit hex color, received "${hex}"`);
  }
  const value = match[1];
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

function wcagContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = parseHexLuminance(fgHex);
  const l2 = parseHexLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveColor(key: string, mode: Mode, preset: Preset): string {
  if (key.startsWith('part:')) {
    const partKey = key.slice('part:'.length);
    const partMap: Record<string, string> = parts[preset][mode];
    const value = partMap[partKey];
    if (!value) {
      throw new Error(`Unknown part key "${partKey}" in ${preset}/${mode}`);
    }
    return value;
  }
  const roleMap: Record<string, string> = roles[mode];
  const value = roleMap[key];
  if (!value) {
    throw new Error(`Unknown role key "${key}" in ${mode}`);
  }
  return value;
}

describe('tokens.generated.ts WCAG contrast floors', () => {
  const modes: Array<Mode> = ['light', 'dark'];
  const presets: Array<Preset> = ['default', 'neobrutalism'];

  for (const preset of presets) {
    for (const mode of modes) {
      it(`satisfies every contrastRule in ${preset} (${mode})`, () => {
        for (const rule of contrastRules) {
          const fgHex = resolveColor(rule.fg, mode, preset);
          for (const bgKey of rule.on) {
            const bgHex = resolveColor(bgKey, mode, preset);
            const ratio = wcagContrastRatio(fgHex, bgHex);
            expect(
              ratio,
              `${preset} ${mode}: ${rule.fg} (${fgHex}) on ${bgKey} (${bgHex}) = ${ratio.toFixed(2)}`
            ).toBeGreaterThanOrEqual(rule.min);
          }
        }
      });
    }
  }

  it('keeps focusRing at AAA contrast (>= 14.95) on primary surfaces', () => {
    const surfaces: Array<keyof typeof roles.light> = [
      'canvas',
      'surface',
      'sunken',
      'raised',
    ];
    for (const mode of modes) {
      const ring = roles[mode].focusRing;
      for (const surface of surfaces) {
        const bg = roles[mode][surface];
        expect(wcagContrastRatio(ring, bg)).toBeGreaterThanOrEqual(14.95);
      }
    }
  });
});
