import { isLocale } from '@/lib/helpers/i18n';
import type { LandingDictionary } from '@/lib/interfaces/landing-translations';
import { landingTranslations } from '@/lib/constants/landing-translations';

/** Landing dictionary for a locale; unknown values fall back to English. */
export function getLandingDictionary(lang: string): LandingDictionary {
  return isLocale(lang) ? landingTranslations[lang] : landingTranslations.en;
}
