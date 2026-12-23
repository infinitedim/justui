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
