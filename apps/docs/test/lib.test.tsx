import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { isValidElement } from 'react';

import {
  htmlLang,
  isLocale,
  localeAlternates,
  localeStaticParams,
  localizedHref,
  switchLocalePath,
  switchLocaleUrl,
  withUrlSuffix,
} from '@/lib/helpers/i18n';
import { i18n, locales } from '@/lib/constants/i18n';
import { source } from '@/lib/constants/source';
import { translations } from '@/lib/constants/layout-translations';
import { baseOptions } from '@/lib/helpers/layout-options';
import { isPreset } from '@/lib/helpers/presets';
import { PRESETS, DEFAULT_PRESET, PRESET_OPTIONS } from '@/lib/constants';
import { justuiLight, justuiDark } from '@/lib/constants/justui-shiki-theme';

describe('Library Helpers', () => {
  describe('i18n.ts', () => {
    it('defines i18n object correctly', () => {
      expect(i18n.languages).toContain('en');
      expect(i18n.languages).toContain('id');
      expect(i18n.languages).toContain('cn');
    });

    it('exposes a single locale source for routing helpers', () => {
      expect(locales).toEqual(['en', 'id', 'cn']);
      expect(i18n.languages).toEqual([...locales]);
      expect(localeStaticParams()).toEqual([
        { lang: 'en' },
        { lang: 'id' },
        { lang: 'cn' },
      ]);
      expect(isLocale('id')).toBe(true);
      expect(isLocale('cn')).toBe(true);
      expect(isLocale('fr')).toBe(false);
      expect(isLocale('robots.txt')).toBe(false);
      expect(htmlLang('en')).toBe('en');
      expect(htmlLang('id')).toBe('id');
      expect(htmlLang('cn')).toBe('zh-Hans');
      expect(localeAlternates('')).toEqual({
        en: '/en',
        id: '/id',
        'zh-Hans': '/cn',
      });
    });

    it('builds and swaps locale-prefixed routes', () => {
      expect(localizedHref('id', '/docs/theming')).toBe('/id/docs/theming');
      expect(localizedHref('en', '')).toBe('/en');
      expect(switchLocalePath('/en/docs/guides/migration', 'id')).toBe(
        '/id/docs/guides/migration'
      );
      expect(switchLocalePath('/id', 'en')).toBe('/en');
      expect(switchLocalePath('/', 'id')).toBe('/id');
      expect(switchLocalePath('/english-page', 'id')).toBe('/id');
    });

    it('preserves valid query strings and hashes and rejects malformed suffixes', () => {
      expect(
        switchLocaleUrl(
          '/en/docs/introduction',
          'id',
          '?from=docs&tab=api',
          '#overview'
        )
      ).toBe('/id/docs/introduction?from=docs&tab=api#overview');
      expect(switchLocaleUrl('/en', 'cn', '?ref=nav', '')).toBe('/cn?ref=nav');
      expect(switchLocaleUrl('/id/docs/button', 'en', '', '#usage')).toBe(
        '/en/docs/button#usage'
      );
      expect(
        switchLocaleUrl('/en/docs/intro', 'id', '//evil.com', 'javascript:x')
      ).toBe('/id/docs/intro');
      expect(switchLocaleUrl('/en/docs/intro', 'id', '?a=1\r\n', '#ok\n')).toBe(
        '/id/docs/intro'
      );
      expect(
        withUrlSuffix(localizedHref('id', ''), '?q=button', '#parts')
      ).toBe('/id?q=button#parts');
    });
  });

  describe('source.ts', () => {
    it('defines source loader correctly', () => {
      expect(source.getPage).toBeTypeOf('function');
      expect(source.pageTree).toBeDefined();
    });
  });
});

describe('Library Helpers (layout.shared)', () => {
  describe('layout.shared.tsx', () => {
    it('exports translations and extends uiTranslations', () => {
      expect(translations).toBeDefined();
    });

    it('returns correct baseOptions configuration', () => {
      const options = baseOptions('en');
      expect(options.i18n).toBe(true);
      expect(options.nav?.url).toBe('/en');
      const title = options.nav?.title;
      expect(isValidElement(title)).toBe(true);
      if (!isValidElement(title))
        throw new Error('Expected a wordmark element');
      const { container } = render(title);
      const wordmark = container.querySelector('span');
      expect(wordmark).toHaveTextContent('justui');
      expect(wordmark).toHaveClass('text-foreground');
      expect(wordmark).not.toHaveClass('font-mono');
    });

    it.each(locales)('provides a named GitHub icon link in %s', (locale) => {
      const github = baseOptions(locale).links?.find(
        (link) => link.type === 'icon'
      );
      expect(github).toMatchObject({
        url: 'https://github.com/infinitedim/justui',
        external: true,
        label: 'GitHub',
        text: 'GitHub',
      });
      const { container } = render(github?.icon);
      expect(container.querySelector('svg')).toHaveAttribute(
        'aria-hidden',
        'true'
      );
    });

    it('localizes nav link labels instead of hardcoding English', () => {
      const linkText = (options: ReturnType<typeof baseOptions>) =>
        options.links?.flatMap((link) =>
          'text' in link && link.type !== 'icon' ? [link.text] : []
        );

      expect(linkText(baseOptions('en'))).toEqual(['Docs', 'All Components']);
      expect(linkText(baseOptions('id'))).toEqual([
        'Dokumentasi',
        'Semua Komponen',
      ]);
      expect(linkText(baseOptions('cn'))).toEqual([
        '\u6587\u6863',
        '\u5168\u90e8\u7ec4\u4ef6',
      ]);
    });

    it('points the Components link at the components page', () => {
      const urls = baseOptions('id').links?.flatMap((link) =>
        'url' in link && link.type !== 'icon' ? [link.url] : []
      );
      expect(urls).toEqual(['/id/docs/introduction', '/id/docs/components']);
    });
  });
});

describe('Library Helpers (presets and themes)', () => {
  describe('presets.ts', () => {
    it('validates preset values', () => {
      expect(PRESETS).toEqual(['default', 'neobrutalism']);
      expect(DEFAULT_PRESET).toBe('default');
      expect(isPreset('default')).toBe(true);
      expect(isPreset('neobrutalism')).toBe(true);
      expect(isPreset('invalid')).toBe(false);
      expect(isPreset(123)).toBe(false);
      expect(isPreset(null)).toBe(false);
    });

    it('provides preset options', () => {
      expect(PRESET_OPTIONS).toHaveLength(2);
      expect(PRESET_OPTIONS[0]?.value).toBe('default');
      expect(PRESET_OPTIONS[1]?.value).toBe('neobrutalism');
    });
  });

  describe('justui-shiki-theme.ts', () => {
    it('exports shiki themes matching token styles', () => {
      expect(justuiLight.name).toBe('justui-light');
      expect(justuiLight.type).toBe('light');
      expect(justuiLight.settings.length).toBeGreaterThan(0);
      expect(justuiDark.name).toBe('justui-dark');
      expect(justuiDark.type).toBe('dark');
      expect(justuiDark.settings.length).toBeGreaterThan(0);
    });
  });
});
