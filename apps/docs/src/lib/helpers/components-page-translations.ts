import { isLocale } from '@/lib/helpers/i18n';
import type { ComponentsPageDictionary } from '@/lib/interfaces/components-page-translations';
import { componentsPageTranslations } from '@/lib/constants/components-page-translations';

/** Components page copy for `lang`, English for unknown locales. */
export function getComponentsPageDictionary(
  lang: string
): ComponentsPageDictionary {
  return isLocale(lang)
    ? componentsPageTranslations[lang]
    : componentsPageTranslations.en;
}
