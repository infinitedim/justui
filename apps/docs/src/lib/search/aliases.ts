import { GENERATED_COMPONENTS } from '@/lib/components.generated';
import { isLocale } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types';
import { buildJoinKey, splitIdentifierTokens } from '@/lib/search/tokenize';

/** Resolved alias expansion targeting canonical slugs or normalized tokens. */
export interface AliasExpansion {
  readonly targetSlugs: readonly string[];
  readonly targetTokens: readonly string[];
}

interface RawAliasEntry {
  readonly triggers: readonly string[];
  readonly slugs?: readonly string[];
  readonly tokens?: readonly string[];
}

/**
 * Curated bidirectional UI, orthographic, Indonesian loanword, and Simplified
 * Chinese synonym rules. Component names/slugs/joined forms are derived from
 * `GENERATED_COMPONENTS` below; `justui remove` is intentionally excluded.
 */
const CURATED_EN_ALIASES: ReadonlyArray<RawAliasEntry> = [
  { triggers: ['dialogue', 'dialouge', 'modal'], slugs: ['dialog'] },
  { triggers: ['colour', 'colours'], slugs: ['colors'] },
  { triggers: ['drawer'], slugs: ['sheet'] },
  { triggers: ['snackbar'], slugs: ['toast'] },
  { triggers: ['divider'], slugs: ['separator'] },
  { triggers: ['dropdown', 'combobox'], slugs: ['select'] },
  { triggers: ['shimmer'], slugs: ['skeleton'] },
  { triggers: ['calendar'], slugs: ['date-picker', 'date-range-picker'] },
  { triggers: ['popover'], slugs: ['tooltip'] },
  { triggers: ['a11y'], slugs: ['accessibility'], tokens: ['accessibility'] },
  { triggers: ['customise', 'customize'], slugs: ['custom-theme', 'theming'] },
  { triggers: ['behaviour'], tokens: ['behavior'] },
  { triggers: ['centre'], tokens: ['center'] },
  { triggers: ['navbar', 'nav bar'], slugs: ['bottom-nav'] },
];

const CURATED_ID_ALIASES: ReadonlyArray<RawAliasEntry> = [
  { triggers: ['tombol'], slugs: ['button', 'icon-button'] },
  { triggers: ['penggeser'], slugs: ['slider'] },
  { triggers: ['akordeon', 'akordion'], slugs: ['accordion'] },
  { triggers: ['prasetel'], slugs: ['presets'] },
  { triggers: ['tarik-turun', 'tarik turun', 'dropdown'], slugs: ['select'] },
  {
    triggers: ['kalender', 'kalendar'],
    slugs: ['date-picker', 'date-range-picker'],
  },
  {
    triggers: ['kustom'],
    slugs: ['custom-theme', 'theming'],
    tokens: ['custom'],
  },
  { triggers: ['warna'], slugs: ['colors'], tokens: ['color'] },
  { triggers: ['tema'], slugs: ['theming', 'custom-theme'], tokens: ['theme'] },
  { triggers: ['tanggal'], slugs: ['date-picker', 'date-range-picker'] },
  { triggers: ['waktu'], slugs: ['time-picker'] },
  { triggers: ['kotak centang'], slugs: ['checkbox'] },
  { triggers: ['sakelar'], slugs: ['switch'] },
  { triggers: ['pemisah'], slugs: ['separator'] },
  { triggers: ['bayangan'], slugs: ['shadows'], tokens: ['shadow'] },
  { triggers: ['tipografi'], slugs: ['typography'], tokens: ['typography'] },
  { triggers: ['sudut'], slugs: ['radius'], tokens: ['radius'] },
  { triggers: ['jarak'], slugs: ['spacing'], tokens: ['spacing'] },
  { triggers: ['kerangka'], slugs: ['skeleton'] },
  { triggers: ['laci', 'lembar'], slugs: ['sheet'] },
  { triggers: ['bilah sisi'], slugs: ['sidebar'] },
  { triggers: ['karusel'], slugs: ['carousel'] },
  { triggers: ['notifikasi'], slugs: ['toast'] },
  { triggers: ['kartu'], slugs: ['card'] },
];

const CURATED_CN_ALIASES: ReadonlyArray<RawAliasEntry> = [
  {
    triggers: ['\u5f39\u7a97', '\u6a21\u6001\u6846', '\u5bf9\u8bdd\u6846'],
    slugs: ['dialog'],
  },
  { triggers: ['\u6807\u7b7e\u9875', '\u9009\u9879\u5361'], slugs: ['tabs'] },
  {
    triggers: ['\u8f7b\u63d0\u793a', '\u901a\u77e5'],
    slugs: ['toast'],
  },
  {
    triggers: ['\u6ed1\u52a8\u6761', '\u6ed1\u5757'],
    slugs: ['slider'],
  },
  {
    triggers: ['\u5206\u5272\u7ebf', '\u5206\u9694\u7ebf'],
    slugs: ['separator'],
  },
  { triggers: ['\u89d2\u6807', '\u5fbd\u6807'], slugs: ['badge'] },
  {
    triggers: ['\u6587\u5b57\u63d0\u793a', '\u6c14\u6ce1'],
    slugs: ['tooltip'],
  },
  { triggers: ['\u6570\u636e\u8868', '\u8868\u683c'], slugs: ['table'] },
  { triggers: ['\u5f39\u5c42', '\u62bd\u5c49'], slugs: ['sheet'] },
  { triggers: ['\u6309\u94ae'], slugs: ['button', 'icon-button'] },
  { triggers: ['\u989c\u8272'], slugs: ['colors'] },
  { triggers: ['\u5b89\u88c5'], slugs: ['installation'] },
  { triggers: ['\u4e3b\u9898'], slugs: ['theming', 'custom-theme'] },
  { triggers: ['\u9884\u8bbe'], slugs: ['presets'] },
  { triggers: ['\u65e5\u671f'], slugs: ['date-picker', 'date-range-picker'] },
  { triggers: ['\u65f6\u95f4'], slugs: ['time-picker'] },
  { triggers: ['\u5f00\u5173'], slugs: ['switch'] },
  { triggers: ['\u590d\u9009\u6846'], slugs: ['checkbox'] },
  { triggers: ['\u4fa7\u8fb9\u680f'], slugs: ['sidebar'] },
  { triggers: ['\u624b\u98ce\u7434'], slugs: ['accordion'] },
  { triggers: ['\u8f6e\u64ad'], slugs: ['carousel'] },
  { triggers: ['\u5934\u50cf'], slugs: ['avatar', 'avatar-group'] },
  { triggers: ['\u5361\u7247'], slugs: ['card'] },
  { triggers: ['\u9009\u62e9\u5668', '\u4e0b\u62c9'], slugs: ['select'] },
  { triggers: ['\u9aa8\u67b6'], slugs: ['skeleton'] },
  { triggers: ['\u8fdb\u5ea6\u6761'], slugs: ['progress'] },
  { triggers: ['\u9762\u5305\u5c51'], slugs: ['breadcrumb'] },
  { triggers: ['\u5e95\u90e8\u5bfc\u822a'], slugs: ['bottom-nav'] },
  { triggers: ['\u5706\u89d2'], slugs: ['radius'] },
  { triggers: ['\u9634\u5f71'], slugs: ['shadows'] },
  { triggers: ['\u95f4\u8ddd'], slugs: ['spacing'] },
  { triggers: ['\u6392\u7248'], slugs: ['typography'] },
  { triggers: ['\u65ad\u70b9'], slugs: ['breakpoints'] },
  { triggers: ['\u52a8\u6548'], slugs: ['motion'] },
  { triggers: ['\u65e0\u969c\u788d'], slugs: ['accessibility'] },
];

function mergeEntry(
  map: Map<string, { slugs: Set<string>; tokens: Set<string> }>,
  trigger: string,
  slugs: ReadonlyArray<string>,
  tokens: ReadonlyArray<string>
): void {
  const key = trigger.toLowerCase().trim();
  if (key.length === 0) return;
  let bucket = map.get(key);
  if (bucket === undefined) {
    bucket = { slugs: new Set<string>(), tokens: new Set<string>() };
    map.set(key, bucket);
  }
  for (const s of slugs) bucket.slugs.add(s);
  for (const t of tokens) bucket.tokens.add(t);
}

function buildComponentAliases(
  map: Map<string, { slugs: Set<string>; tokens: Set<string> }>
): void {
  for (const comp of GENERATED_COMPONENTS) {
    const slug = comp.slug;
    const slugParts = slug.split('-');
    const joined = buildJoinKey(slugParts);
    const nameTokens = splitIdentifierTokens(comp.name);
    const triggers = new Set<string>([
      slug,
      joined,
      slug.replace(/-/g, '_'),
      slug.replace(/-/g, ' '),
      comp.name.toLowerCase(),
      ...nameTokens,
    ]);
    for (const trig of triggers) {
      if (trig.length < 4 && trig !== slug) continue;
      if (
        trig === 'date' ||
        trig === 'picker' ||
        trig === 'group' ||
        trig === 'icon' ||
        trig === 'area' ||
        trig === 'range' ||
        trig === 'button' ||
        trig === 'radio' ||
        trig === 'avatar' ||
        trig === 'bottom' ||
        trig === 'nav' ||
        trig === 'scroll' ||
        trig === 'time' ||
        trig === 'just'
      ) {
        continue;
      }
      mergeEntry(map, trig, [slug], []);
    }
  }
}

function buildLocaleAliasMap(
  locale: Locale
): ReadonlyMap<string, AliasExpansion> {
  const mutable = new Map<
    string,
    { slugs: Set<string>; tokens: Set<string> }
  >();
  buildComponentAliases(mutable);

  const lists: ReadonlyArray<ReadonlyArray<RawAliasEntry>> =
    locale === 'id'
      ? [CURATED_EN_ALIASES, CURATED_ID_ALIASES]
      : locale === 'cn'
        ? [CURATED_EN_ALIASES, CURATED_CN_ALIASES]
        : [CURATED_EN_ALIASES];

  for (const list of lists) {
    for (const entry of list) {
      for (const trigger of entry.triggers) {
        mergeEntry(mutable, trigger, entry.slugs ?? [], entry.tokens ?? []);
      }
    }
  }

  const out = new Map<string, AliasExpansion>();
  for (const [key, value] of mutable.entries()) {
    out.set(key, {
      targetSlugs: [...value.slugs],
      targetTokens: [...value.tokens],
    });
  }
  return out;
}

const aliasCache = new Map<Locale, ReadonlyMap<string, AliasExpansion>>();

/**
 * Returns the cached alias lookup map for a locale, combining auto-derived
 * component aliases from `GENERATED_COMPONENTS` with curated EN/ID/CN rules.
 */
export function getLocaleAliases(
  locale: Locale
): ReadonlyMap<string, AliasExpansion> {
  const safeLocale: Locale = isLocale(locale) ? locale : 'en';
  const cached = aliasCache.get(safeLocale);
  if (cached !== undefined) return cached;
  const built = buildLocaleAliasMap(safeLocale);
  aliasCache.set(safeLocale, built);
  return built;
}

/**
 * Looks up alias expansions for a single normalized token or multi-word phrase.
 */
export function lookupAlias(
  locale: Locale,
  key: string
): AliasExpansion | undefined {
  return getLocaleAliases(locale).get(key.toLowerCase().trim());
}

/**
 * Lists all curated trigger words (including English component aliases) for a
 * locale so the search index can resolve typos against known synonyms such as
 * `calender` -> `calendar` -> `date-picker` or `drwer` -> `drawer` -> `sheet`.
 */
export function getAliasTriggers(locale: Locale): Array<string> {
  return [...getLocaleAliases(locale).keys()];
}
