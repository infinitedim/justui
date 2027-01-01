import type { TokenDocsCopy } from '@/lib/constants/token-docs-translations';
import { contrastRules, parts, roles } from '@/lib/tokens.generated';

type Role = keyof typeof roles.light;
type Mode = keyof typeof roles;
type PartName = keyof typeof parts.default.light;
type GroupId = keyof TokenDocsCopy['colors']['groups'];
export type PresetKey = keyof typeof parts;

export interface ColorLabels {
  role: string;
  light: string;
  dark: string;
  contrast: string;
  noRule: string;
}

export interface CopyCfg {
  copyRole: string;
  copyHex: string;
  copyDart: string;
  copied: string;
  copyFailed: string;
}

export interface TokenEntry {
  id: string;
  light: string;
  dark: string;
  lightMeta?: string;
  darkMeta?: string;
  dart: string;
}

export interface TokenGroup {
  id: string;
  label?: string;
  entries: Array<TokenEntry>;
}

const ROLE_GROUPS: ReadonlyArray<readonly [GroupId, ReadonlyArray<Role>]> = [
  ['surfaces', ['canvas', 'surface', 'raised', 'sunken', 'hoverFill', 'scrim']],
  [
    'textAndControls',
    [
      'textPrimary',
      'textSecondary',
      'textTertiary',
      'textDisabled',
      'borderControl',
      'borderSubtle',
      'focusRing',
    ],
  ],
  [
    'interaction',
    ['inverse', 'inverseHover', 'inversePressed', 'onInverse', 'selection'],
  ],
  [
    'status',
    [
      'error',
      'errorHover',
      'errorTint',
      'success',
      'successTint',
      'warning',
      'warningTint',
    ],
  ],
];

const isRole = (v: string): v is Role => Object.hasOwn(roles.light, v);
const isPart = (v: string): v is PartName =>
  Object.hasOwn(parts.default.light, v);
const hit = (q: string, vals: ReadonlyArray<string>) =>
  !q || vals.some((v) => v.toLowerCase().includes(q));

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

const rulesByRole = new Map<Role, Array<Role>>();
for (const { fg, on } of contrastRules) {
  if (!isRole(fg)) continue;
  for (const bg of on) {
    if (!isRole(bg)) continue;
    rulesByRole.set(fg, [...(rulesByRole.get(fg) ?? []), bg]);
    rulesByRole.set(bg, [...(rulesByRole.get(bg) ?? []), fg]);
  }
}

function minimumContrast(
  role: Role,
  mode: Mode
): { ratio: string; pair: Role } | undefined {
  const pairs = rulesByRole.get(role);
  if (!pairs?.length) return;
  const base = luminance(roles[mode][role]);
  const results = pairs.map((pair) => {
    const adjacent = luminance(roles[mode][pair]);
    const ratio =
      (Math.max(base, adjacent) + 0.05) / (Math.min(base, adjacent) + 0.05);
    return { ratio, pair };
  });
  const minimum = results.reduce((a, b) => (a.ratio <= b.ratio ? a : b));
  return { ratio: minimum.ratio.toFixed(2), pair: minimum.pair };
}

export function minimumRatio(role: Role, mode: Mode): string | undefined {
  return minimumContrast(role, mode)?.ratio;
}

const toEntry = (
  role: Role,
  noRule: string,
  pairedWith: string
): TokenEntry => {
  const light = minimumContrast(role, 'light');
  const dark = minimumContrast(role, 'dark');
  return {
    id: role,
    light: roles.light[role],
    dark: roles.dark[role],
    lightMeta: light ? `${light.ratio}:1 ${pairedWith} ${light.pair}` : noRule,
    darkMeta: dark ? `${dark.ratio}:1 ${pairedWith} ${dark.pair}` : noRule,
    dart: `context.justColors.${role}`,
  };
};

export function buildRoleGroups(
  labels: Record<GroupId, string>,
  rawQuery: string,
  noRule: string,
  pairedWith: string
): Array<TokenGroup> {
  const q = rawQuery.trim().toLowerCase();
  const seen = new Set<Role>();
  const match = (r: Role) => hit(q, [r, roles.light[r], roles.dark[r]]);
  const out: Array<TokenGroup> = ROLE_GROUPS.map(([id, list]) => {
    for (const r of list) seen.add(r);
    return {
      id,
      label: labels[id],
      entries: list.filter(match).map((r) => toEntry(r, noRule, pairedWith)),
    };
  }).filter((g) => g.entries.length > 0);
  const extra = Object.keys(roles.light)
    .filter(isRole)
    .filter((r) => !seen.has(r) && match(r));
  if (extra.length)
    out.push({
      id: 'other',
      label: 'other',
      entries: extra.map((r) => toEntry(r, noRule, pairedWith)),
    });
  return out;
}

export function buildPartGroups(
  preset: PresetKey,
  rawQuery: string
): Array<TokenGroup> {
  const q = rawQuery.trim().toLowerCase();
  const entries = Object.keys(parts[preset].light)
    .filter(isPart)
    .filter((p) => hit(q, [p, parts[preset].light[p], parts[preset].dark[p]]))
    .map((p): TokenEntry => {
      const isDefaultShadow = preset === 'default' && p === 'shadowColor';
      return {
        id: p,
        light: parts[preset].light[p],
        dark: parts[preset].dark[p],
        ...(isDefaultShadow
          ? { darkMeta: 'JustBrandPalette.inkShadowDark' }
          : {}),
        dart: isDefaultShadow
          ? 'context.justShadows'
          : `theme.presetTokens.resolveParts(theme.colors).${p}`,
      };
    });
  return entries.length ? [{ id: preset, entries }] : [];
}
