import { isLocale } from '@/lib/helpers/i18n';
import {
  guidesTranslations,
  type GuidesDictionary,
} from '@/lib/constants/guides-translations';

/** Interactive guide components dictionary for a locale; falls back to English. */
export function getGuidesDictionary(lang: string): GuidesDictionary {
  return isLocale(lang) ? guidesTranslations[lang] : guidesTranslations.en;
}
