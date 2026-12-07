import * as z from 'zod/mini';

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

export type CutPartSlug = (typeof CUT_POOL)[number];

/** Number of parts dealt onto the CutSequence runner per visit or redeal. */
export const CUT_DEAL_SIZE = 6;

/** First-row slice shown on phone viewports (<600px) and used to pick target. */
export const CUT_PHONE_SIZE = 4;

/** LocalStorage key that remembers the last cut part to vary reloads. */
export const LAST_CUT_STORAGE_KEY = 'justui-last-cut';

export interface CutDeal {
  readonly deal: readonly CutPartSlug[];
  readonly target: CutPartSlug;
}

const CutPartSchema = z.enum(CUT_POOL);

/** True when `value` is one of the 7 `CUT_POOL` part slugs. */
export function isCutPartSlug(value: unknown): value is CutPartSlug {
  return CutPartSchema.safeParse(value).success;
}

function shufflePool(
  items: readonly CutPartSlug[],
  random: () => number
): Array<CutPartSlug> {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const roll = random();
    const rawIndex = Number.isFinite(roll) ? Math.floor(roll * (i + 1)) : 0;
    const j = Math.max(0, Math.min(i, rawIndex));
    const current = copy[i];
    const picked = copy[j];
    if (current !== undefined && picked !== undefined) {
      copy[i] = picked;
      copy[j] = current;
    }
  }
  return copy;
}

/**
 * Deterministic initial deal used during SSR, initial client hydration, and
 * reduced-motion mode so static renders and visual snapshots never drift.
 */
export function initialCutDeal(): CutDeal {
  return {
    deal: CUT_POOL.slice(0, CUT_DEAL_SIZE),
    target: CUT_POOL[0],
  };
}

/**
 * Deals 6 unique parts from `CUT_POOL` and picks a target from the first 4
 * visible slots, avoiding `avoid` when another candidate exists.
 */
export function nextCutDeal(
  avoid?: CutPartSlug | null,
  random: () => number = Math.random
): CutDeal {
  const deal = shufflePool(CUT_POOL, random).slice(0, CUT_DEAL_SIZE);
  const firstWindow = deal.slice(0, CUT_PHONE_SIZE);
  const filtered = avoid
    ? firstWindow.filter((slug) => slug !== avoid)
    : firstWindow;
  const candidates = filtered.length > 0 ? filtered : firstWindow;
  const roll = random();
  const rawPick = Number.isFinite(roll)
    ? Math.floor(roll * candidates.length)
    : 0;
  const index = Math.max(0, Math.min(candidates.length - 1, rawPick));
  const target = candidates[index] ?? deal[0] ?? CUT_POOL[0];
  return { deal, target };
}

/**
 * Reads and validates the previously cut part slug from `localStorage`.
 * Returns `null` on missing/invalid entries or when storage access is blocked.
 */
export function readLastCut(): CutPartSlug | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_CUT_STORAGE_KEY);
    const parsed = CutPartSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    // Intentional fallback: private browsing or restricted webviews behave as first visit.
    return null;
  }
}

/**
 * Persists the last cut part slug in `localStorage`. Ignores invalid slugs
 * and storage errors cleanly so the interactive cut sequence keeps working.
 */
export function writeLastCut(slug: CutPartSlug): void {
  if (typeof window === 'undefined' || !isCutPartSlug(slug)) return;
  try {
    window.localStorage.setItem(LAST_CUT_STORAGE_KEY, slug);
  } catch {
    // Intentional fallback: persistence failure does not affect the current session.
  }
}
