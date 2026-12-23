import { isLocale } from '@/lib/helpers/i18n';
import type { KitDictionary } from '@/lib/interfaces/kit-translations';
import { kitTranslations } from '@/lib/constants/kit-translations';

/** Kit dictionary for a locale; unknown values fall back to English. */
export function getKitDictionary(lang: string): KitDictionary {
  return isLocale(lang) ? kitTranslations[lang] : kitTranslations.en;
}
