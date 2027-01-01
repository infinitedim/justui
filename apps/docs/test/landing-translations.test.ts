import { describe, expect, it } from 'vitest';
import { formatMessage } from '@/lib/helpers/format-message';
import { kitTranslations } from '@/lib/constants/kit-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { landingTranslations } from '@/lib/constants/landing-translations';
import { getLandingDictionary } from '@/lib/helpers/landing-translations';
import { notFoundTranslations } from '@/lib/constants/not-found-translations';
import { getNotFoundDictionary } from '@/lib/helpers/not-found-translations';
import { siteTranslations } from '@/lib/constants/site-translations';
import { getSiteDictionary } from '@/lib/helpers/site-translations';

const modules = {
  site: siteTranslations,
  landing: landingTranslations,
  notFound: notFoundTranslations,
  kit: kitTranslations,
};

function placeholders(value: unknown): Array<string> {
  return (
    JSON.stringify(value)
      .match(/\{\w+\}/g)
      ?.toSorted() ?? []
  );
}

describe('landing and 404 translations', () => {
  it.each(Object.entries(modules))(
    '%s has the same keys and placeholders in EN, ID, and CN',
    (_name, dict) => {
      const enKeys = Object.keys(dict.en).toSorted();
      expect(Object.keys(dict.id).toSorted()).toEqual(enKeys);
      expect(Object.keys(dict.cn).toSorted()).toEqual(enKeys);
      for (const key of Object.keys(dict.en)) {
        const en: unknown = Reflect.get(dict.en, key);
        const id: unknown = Reflect.get(dict.id, key);
        const cn: unknown = Reflect.get(dict.cn, key);
        expect(placeholders(id), `id.${key}`).toEqual(placeholders(en));
        expect(placeholders(cn), `cn.${key}`).toEqual(placeholders(en));
      }
    }
  );

  it('falls back to English for unknown locales', () => {
    expect(getSiteDictionary('fr')).toBe(siteTranslations.en);
    expect(getLandingDictionary('id')).toBe(landingTranslations.id);
    expect(getLandingDictionary('cn')).toBe(landingTranslations.cn);
    expect(getNotFoundDictionary('xx')).toBe(notFoundTranslations.en);
    expect(getKitDictionary('en')).toBe(kitTranslations.en);
  });

  it('fills count placeholders from data, not from the copy', () => {
    expect(
      formatMessage(landingTranslations.en.partsCount, { count: 33 })
    ).toBe('33 parts');
    expect(
      formatMessage(notFoundTranslations.id.lookupNear, {
        query: 'buton',
        best: 'button',
      })
    ).toBe('Tidak ada part bernama buton. Maksudnya button?');
  });
});
