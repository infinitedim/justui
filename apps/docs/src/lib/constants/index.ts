import type { JustUIPreset } from '@/lib/types';

/**
 * The seven public parts rotated through the landing CutSequence runner.
 * None of these overlap with the eight Hero RunnerBox parts (`button`,
 * `switch`, `checkbox`, `input`, `slider`, `badge`, `tabs`, `toast`).
 */
export const CUT_POOL = [
  'radio-group',
  'select',
  'progress',
  'avatar-group',
  'toggle',
  'tooltip',
  'breadcrumb',
] as const;

/** Number of parts dealt onto the CutSequence runner per visit or redeal. */
export const CUT_DEAL_SIZE = 6;

/** First-row slice shown on phone viewports (<600px) and used to pick target. */
export const CUT_PHONE_SIZE = 4;

/** LocalStorage key that remembers the last cut part to vary reloads. */
export const LAST_CUT_STORAGE_KEY = 'justui-last-cut';

/**
 * The six runners of the components page (landing v3 "Parts index"), in
 * page order. Hand-typed because the registry has no group field;
 * `test/part-groups.test.ts` checks they hold every part exactly once.
 */
export const PART_GROUPS = [
  { id: 'actions', letter: 'A', slugs: ['button', 'icon-button', 'toggle'] },
  {
    id: 'inputs',
    letter: 'B',
    slugs: [
      'input',
      'checkbox',
      'radio',
      'radio-group',
      'switch',
      'slider',
      'select',
      'date-picker',
      'date-range-picker',
      'time-picker',
    ],
  },
  {
    id: 'navigation',
    letter: 'C',
    slugs: ['tabs', 'breadcrumb', 'bottom-nav', 'sidebar'],
  },
  {
    id: 'overlays',
    letter: 'D',
    slugs: ['dialog', 'sheet', 'tooltip', 'toast'],
  },
  {
    id: 'display',
    letter: 'E',
    slugs: [
      'avatar',
      'avatar-group',
      'badge',
      'card',
      'carousel',
      'progress',
      'skeleton',
      'table',
      'accordion',
    ],
  },
  {
    id: 'layout',
    letter: 'F',
    slugs: ['separator', 'scroll-area', 'resizable'],
  },
] as const;

/** Parts shown when the 404 has no query to rank against. */
export const DEFAULT_NEAREST_PARTS: readonly string[] = [
  'button',
  'card',
  'input',
];

/**
 * Single source of truth for preset names. Values match the CLI exactly
 * (`justui init --preset neobrutalism`), so the same string is used as the
 * stored value, the URL value and the visible label.
 */
export const PRESETS = ['default', 'neobrutalism'] as const;

export const DEFAULT_PRESET: JustUIPreset = 'default';

/** Display names of the presets (product names, not translated). */
export const PRESET_LABELS = {
  default: 'Default',
  neobrutalism: 'Neobrutalism',
} as const satisfies Record<JustUIPreset, string>;

export const PRESET_OPTIONS = [
  { value: 'default', label: 'default' },
  { value: 'neobrutalism', label: 'neobrutalism' },
] as const satisfies readonly { value: JustUIPreset; label: string }[];

/** Media query string for reduced motion preference checks. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
