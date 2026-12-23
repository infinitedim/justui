import { isLocale } from '@/lib/helpers/i18n';
import type { NotFoundDictionary } from '@/lib/interfaces/not-found-translations';
import { notFoundTranslations } from '@/lib/constants/not-found-translations';

/** 404 dictionary for a locale; unknown values fall back to English. */
export function getNotFoundDictionary(lang: string): NotFoundDictionary {
  return isLocale(lang) ? notFoundTranslations[lang] : notFoundTranslations.en;
}
