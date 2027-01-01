import {
  searchTranslations,
  type SearchDictionary,
} from '@/lib/constants/search-translations';
import { isLocale } from '@/lib/helpers/i18n';

/**
 * Returns localized quick links and keyboard hints for the search dialog.
 */
export function getSearchDictionary(lang: string): SearchDictionary {
  return isLocale(lang) ? searchTranslations[lang] : searchTranslations.en;
}
