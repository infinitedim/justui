import * as z from 'zod/mini';

export const RECENT_SEARCHES_KEY = 'justui:docs:recent-searches:v1';
export const MAX_RECENT_SEARCHES = 5;

const MAX_INTERNAL_URL_LENGTH = 256;

export interface RecentSearchItem {
  readonly id: string;
  readonly title: string;
  readonly url: string;
}

function hasControlCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

const MAX_SCAN_ENTRIES = 50;

function isSafeInternalUrl(value: string): boolean {
  if (value.length === 0 || value.length > MAX_INTERNAL_URL_LENGTH) {
    return false;
  }
  if (!value.startsWith('/') || value.startsWith('//')) {
    return false;
  }
  if (value.includes('\\') || hasControlCharacter(value)) {
    return false;
  }
  const [pathname = ''] = value.split(/[?#]/, 1);
  if (
    pathname.startsWith('/api/') ||
    pathname.split('/').includes('..')
  ) {
    return false;
  }
  return true;
}

const RecentSearchItemSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(256)),
  title: z.string().check(z.minLength(1), z.maxLength(256)),
  url: z
    .string()
    .check(
      z.minLength(1),
      z.maxLength(MAX_INTERNAL_URL_LENGTH),
      z.refine(isSafeInternalUrl)
    ),
});

function resolveStorage(storage?: Storage): Storage | undefined {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch {
    // Intentional fallback: private browsing or blocked storage behaves as empty.
    return undefined;
  }
}

function dedupeAndCap(
  items: readonly RecentSearchItem[]
): Array<RecentSearchItem> {
  const seen = new Set<string>();
  const result: Array<RecentSearchItem> = [];
  for (const item of items) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    result.push(item);
    if (result.length >= MAX_RECENT_SEARCHES) break;
  }
  return result;
}

function writeRecentSearches(
  items: readonly RecentSearchItem[],
  storage: Storage | undefined
): void {
  if (storage === undefined) return;
  try {
    storage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
  } catch {
    // Intentional fallback: persistence failure must not break search navigation.
  }
}

/**
 * Reads and validates recent search items from `localStorage`, returning at
 * most `MAX_RECENT_SEARCHES` deduplicated entries with safe internal URLs.
 */
export function readRecentSearches(
  storage?: Storage
): readonly RecentSearchItem[] {
  const target = resolveStorage(storage);
  if (target === undefined) return [];
  let raw: string | null;
  try {
    raw = target.getItem(RECENT_SEARCHES_KEY);
  } catch {
    // Intentional fallback: blocked storage reads behave as no recent history.
    return [];
  }
  if (raw === null) return [];
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    // Intentional fallback: corrupted JSON in storage resets recent history cleanly.
    return [];
  }
  if (!Array.isArray(parsedJson)) return [];
  const validItems: Array<RecentSearchItem> = [];
  const limit = Math.min(parsedJson.length, MAX_SCAN_ENTRIES);
  for (let i = 0; i < limit; i += 1) {
    const parsed = RecentSearchItemSchema.safeParse(parsedJson[i]);
    if (parsed.success) {
      validItems.push(parsed.data);
    }
  }
  return dedupeAndCap(validItems);
}

/**
 * Prepends a validated recent search item, deduplicating by `url` and capping
 * the list at `MAX_RECENT_SEARCHES`. Invalid items are ignored.
 */
export function pushRecentSearch(
  item: RecentSearchItem,
  storage?: Storage
): readonly RecentSearchItem[] {
  const target = resolveStorage(storage);
  const current = readRecentSearches(target);
  const parsed = RecentSearchItemSchema.safeParse(item);
  if (!parsed.success) return current;
  const next = dedupeAndCap([parsed.data, ...current]);
  writeRecentSearches(next, target);
  return next;
}

/**
 * Removes any recent search item matching `url` and persists the remaining list.
 */
export function removeRecentSearch(
  url: string,
  storage?: Storage
): readonly RecentSearchItem[] {
  const target = resolveStorage(storage);
  const current = readRecentSearches(target);
  const next = current.filter((item) => item.url !== url);
  writeRecentSearches(next, target);
  return next;
}
