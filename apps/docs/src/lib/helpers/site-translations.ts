import { isLocale } from '@/lib/helpers/i18n';
import type { SiteDictionary } from '@/lib/interfaces/site-translations';
import { siteTranslations } from '@/lib/constants/site-translations';

/** Chrome dictionary for a locale; unknown values fall back to English. */
export function getSiteDictionary(lang: string): SiteDictionary {
  return isLocale(lang) ? siteTranslations[lang] : siteTranslations.en;
}
