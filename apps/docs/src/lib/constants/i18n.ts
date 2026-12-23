import { defineI18n } from 'fumadocs-core/i18n';
import type { Locale } from '@/lib/types';

/** Every locale the site is authored and statically generated in. */
export const locales = ['en', 'id', 'cn'] as const;

export const defaultLocale: Locale = 'en';

export const i18n = defineI18n({
  defaultLanguage: defaultLocale,
  languages: [...locales],
  parser: 'dir',
});
