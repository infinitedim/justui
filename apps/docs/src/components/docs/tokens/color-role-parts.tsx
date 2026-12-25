import type { CSSProperties } from 'react';
import { TokenCopyButton } from '@/components/docs/tokens/token-copy-button';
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

const CHECKER: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.24) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.24) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.24) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.24) 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
};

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
const isAlpha = (c: string): boolean =>
  c.startsWith('rgba(') || c === 'transparent';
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

export function minimumRatio(role: Role, mode: Mode): string | undefined {
  const pairs = rulesByRole.get(role);
  if (!pairs?.length) return;
  const base = luminance(roles[mode][role]);
  const ratios = pairs.map((p) => {
    const adj = luminance(roles[mode][p]);
    return (Math.max(base, adj) + 0.05) / (Math.min(base, adj) + 0.05);
  });
  return Math.min(...ratios).toFixed(2);
}

const toEntry = (role: Role, noRule: string): TokenEntry => {
  const l = minimumRatio(role, 'light');
  const d = minimumRatio(role, 'dark');
  return {
    id: role,
    light: roles.light[role],
    dark: roles.dark[role],
    lightMeta: l ? `${l}:1` : noRule,
    darkMeta: d ? `${d}:1` : noRule,
    dart: `context.justColors.${role}`,
  };
};

export function buildRoleGroups(
  labels: Record<GroupId, string>,
  rawQuery: string,
  noRule: string
): Array<TokenGroup> {
  const q = rawQuery.trim().toLowerCase();
  const seen = new Set<Role>();
  const match = (r: Role) => hit(q, [r, roles.light[r], roles.dark[r]]);
  const out: Array<TokenGroup> = ROLE_GROUPS.map(([id, list]) => {
    for (const r of list) seen.add(r);
    return {
      id,
      label: labels[id],
      entries: list.filter(match).map((r) => toEntry(r, noRule)),
    };
  }).filter((g) => g.entries.length > 0);
  const extra = Object.keys(roles.light)
    .filter(isRole)
    .filter((r) => !seen.has(r) && match(r));
  if (extra.length)
    out.push({
      id: 'other',
      label: 'other',
      entries: extra.map((r) => toEntry(r, noRule)),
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
    .map((p) => ({
      id: p,
      light: parts[preset].light[p],
      dark: parts[preset].dark[p],
      dart: `theme.presetTokens.resolveParts(theme.colors).${p}`,
    }));
  return entries.length ? [{ id: preset, entries }] : [];
}

const SWATCH =
  'border-border-subtle inline-block size-4 shrink-0 overflow-hidden rounded-(--just-radius-sm) border align-middle';

export function TokenValue({
  color,
  meta,
  copy,
}: {
  color: string;
  meta?: string;
  copy: CopyCfg;
}) {
  const swatch = isAlpha(color) ? (
    <span aria-hidden="true" className={SWATCH} style={CHECKER}>
      <span className="block size-full" style={{ backgroundColor: color }} />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className={SWATCH}
      style={{ backgroundColor: color }}
    />
  );
  return (
    <div className="flex flex-col items-start gap-0.5">
      <div className="flex items-center gap-1.5">
        {swatch}
        <TokenCopyButton
          value={color}
          ariaLabel={`${copy.copyHex}: ${color}`}
          copiedLabel={copy.copied}
          failedLabel={copy.copyFailed}
          className="px-1 py-0"
        >
          <code className="text-xs break-all">{color}</code>
        </TokenCopyButton>
      </div>
      {meta ? (
        <span className="text-tertiary text-xs tabular-nums">{meta}</span>
      ) : null}
    </div>
  );
}

export function TokenChip({
  value,
  label,
  copy,
  cls,
  text,
}: {
  value: string;
  label: string;
  copy: CopyCfg;
  cls?: string;
  text: string;
}) {
  return (
    <TokenCopyButton
      value={value}
      ariaLabel={`${label}: ${value}`}
      copiedLabel={copy.copied}
      failedLabel={copy.copyFailed}
      className={cls}
    >
      <code>{text}</code>
    </TokenCopyButton>
  );
}
