import type { Route } from 'next';
import type { Locale } from '@/lib/types';
import { locales, defaultLocale } from '@/lib/constants/i18n';

const HTML_LANG: Record<Locale, string> = {
  en: 'en',
  id: 'id',
  cn: 'zh-Hans',
};

/** BCP 47 language tag for `<html lang>` and `hreflang`. */
export function htmlLang(locale: Locale): string {
  return HTML_LANG[locale];
}

export function isLocale(value: string): value is Locale {
  return locales.some((loc) => loc === value);
}

/** `generateStaticParams` result shared by every `[lang]` route. */
export function localeStaticParams(): Array<{ lang: Locale }> {
  return locales.map((lang) => ({ lang }));
}

const LOCALE_PREFIX = new RegExp(`^/(${locales.join('|')})(?=/|$)`);

/**
 * Builds a locale-prefixed route such as `/id/docs/guides/migration`.
 *
 * Together with [switchLocalePath], this is the only place where runtime
 * strings are turned into typed `Route`s; every `[lang]` route accepts any
 * locale-prefixed path, so the cast is safe here and nowhere else.
 */
export function localizedHref(lang: string, path: `/${string}` | ''): Route {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Next.js typed route constructor
  return `/${lang}${path}` as Route;
}

function isSlashString(str: string): str is `/${string}` {
  return str.startsWith('/');
}

/** The locale a path starts with (`/id/buton` -> `id`), else the default. */
export function localeFromPath(pathname: string): Locale {
  const prefix = LOCALE_PREFIX.exec(pathname)?.[1] ?? '';
  return isLocale(prefix) ? prefix : defaultLocale;
}

/**
 * Returns [pathname] with its locale segment swapped for [target]. Paths
 * without a locale prefix fall back to the target locale's home page.
 */
export function switchLocalePath(pathname: string, target: Locale): Route {
  if (!LOCALE_PREFIX.test(pathname)) return localizedHref(target, '');
  const rawPath = pathname.replace(LOCALE_PREFIX, '');
  const normalizedPath: `/${string}` | '' = isSlashString(rawPath)
    ? rawPath
    : '';
  return localizedHref(target, normalizedPath);
}

/** Builds a `Record<Locale, Route>` pointing at [path] for every locale. */
export function buildLocaleHrefs(
  path: `/${string}` | ''
): Record<Locale, Route> {
  return {
    en: localizedHref('en', path),
    id: localizedHref('id', path),
    cn: localizedHref('cn', path),
  };
}

/** Builds a `Record<Locale, Route>` that switches [pathname] to each locale. */
export function switchLocaleHrefs(pathname: string): Record<Locale, Route> {
  return {
    en: switchLocalePath(pathname, 'en'),
    id: switchLocalePath(pathname, 'id'),
    cn: switchLocalePath(pathname, 'cn'),
  };
}

function safeUrlSuffix(search: string, hash: string): string {
  const safeSearch =
    search.startsWith('?') && !/[\r\n]/.test(search) ? search : '';
  const safeHash = hash.startsWith('#') && !/[\r\n]/.test(hash) ? hash : '';
  return `${safeSearch}${safeHash}`;
}

/**
 * Appends a validated query string (`?...`) and hash fragment (`#...`) to a
 * locale-prefixed `Route`. Rejects values without the expected prefix or with
 * line breaks so callers cannot inject an authority or malformed target.
 */
export function withUrlSuffix(href: Route, search = '', hash = ''): Route {
  const suffix = safeUrlSuffix(search, hash);
  if (!suffix) return href;
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Next.js typed route constructor
  return `${href}${suffix}` as Route;
}

/**
 * Returns [pathname] with its locale segment swapped for [target], preserving
 * a validated query string (`?...`) and hash fragment (`#...`).
 */
export function switchLocaleUrl(
  pathname: string,
  target: Locale,
  search = '',
  hash = ''
): Route {
  return withUrlSuffix(switchLocalePath(pathname, target), search, hash);
}

/** Builds `metadata.alternates.languages` entries keyed by BCP 47 tag. */
export function localeAlternates(
  path: `/${string}` | ''
): Record<string, string> {
  return {
    en: `/en${path}`,
    id: `/id${path}`,
    'zh-Hans': `/cn${path}`,
  };
}
