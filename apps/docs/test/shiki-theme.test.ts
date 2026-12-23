import { describe, expect, it } from 'vitest';
import { justuiDark, justuiLight } from '@/lib/constants/justui-shiki-theme';
import { roles } from '@/lib/tokens.generated';

function channelLuminance(byte: number): number {
  const srgb = byte / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function wcagContrastRatio(fgHex: string, bgHex: string): number {
  const parse = (hex: string): number => {
    const match = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!match?.[1]) throw new Error(`Invalid hex "${hex}"`);
    const v = match[1];
    return (
      0.2126 * channelLuminance(parseInt(v.slice(0, 2), 16)) +
      0.7152 * channelLuminance(parseInt(v.slice(2, 4), 16)) +
      0.0722 * channelLuminance(parseInt(v.slice(4, 6), 16))
    );
  };
  const l1 = parse(fgHex);
  const l2 = parse(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('justui-shiki-theme Ink and Paper syntax contract', () => {
  const cases = [
    { mode: 'light', theme: justuiLight, modeRoles: roles.light },
    { mode: 'dark', theme: justuiDark, modeRoles: roles.dark },
  ] as const;

  it.each(cases)(
    'maps $mode editor colors and token roles from tokens.generated.ts',
    ({ theme, modeRoles }) => {
      expect(theme.colors['editor.background']).toBe(modeRoles.sunken);
      expect(theme.colors['editor.foreground']).toBe(modeRoles.textPrimary);

      const findRule = (scope: string) =>
        theme.tokenColors.find((rule) => rule.scope.includes(scope));

      expect(findRule('keyword')?.settings).toEqual({
        foreground: modeRoles.error,
        fontStyle: 'bold',
      });
      expect(findRule('entity.name.command')?.settings.foreground).toBe(
        modeRoles.error
      );
      expect(findRule('entity.name.type')?.settings).toEqual({
        foreground: modeRoles.warning,
      });
      expect(findRule('entity.name.tag.yaml')?.settings.foreground).toBe(
        modeRoles.warning
      );
      expect(findRule('string')?.settings).toEqual({
        foreground: modeRoles.success,
      });
      expect(findRule('constant.numeric')?.settings).toEqual({
        foreground: modeRoles.warning,
      });
      expect(findRule('punctuation')?.settings).toEqual({
        foreground: modeRoles.textSecondary,
      });
      expect(findRule('comment')?.settings).toEqual({
        foreground: modeRoles.textTertiary,
        fontStyle: 'italic',
      });
    }
  );

  it.each(cases)(
    'meets >= 7.0 contrast on code surfaces in $mode mode',
    ({ mode, theme, modeRoles }) => {
      const bg = theme.colors['editor.background'];
      expect(bg).toBe(modeRoles.sunken);

      const fgRatio = wcagContrastRatio(theme.colors['editor.foreground'], bg);
      expect(fgRatio).toBeGreaterThanOrEqual(7.0);

      for (const surface of [bg, modeRoles.canvas, modeRoles.surface]) {
        for (const rule of theme.tokenColors) {
          const ratio = wcagContrastRatio(rule.settings.foreground, surface);
          expect(
            ratio,
            `${mode} ${rule.scope[0]} on ${surface}`
          ).toBeGreaterThanOrEqual(7.0);
        }
      }
    }
  );
});
