import { buildLocaleSearchIndex } from '@/lib/search/search-index';
import type { SearchSourcePage } from '@/lib/search/types';
import type { Locale } from '@/lib/types';

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makePage(
  url: string,
  title: string,
  locale: Locale,
  contents: Array<{ heading?: string; content: string; table?: string }> = [],
  headings: Array<{ id: string; content: string }> = [],
  tag?: 'components' | 'guides' | 'tokens'
): SearchSourcePage {
  return {
    url,
    locale,
    title,
    ...(tag !== undefined ? { tag } : {}),
    structuredData: {
      headings,
      contents: contents.map((item) => ({
        heading: item.heading,
        content: item.content,
        ...(item.table !== undefined ? { table: item.table } : {}),
      })),
    },
  };
}

export function makeSampleIndex(): ReturnType<typeof buildLocaleSearchIndex> {
  return buildLocaleSearchIndex('en', [
    makePage(
      '/en/docs/components/button',
      'Button',
      'en',
      [
        {
          heading: 'props',
          table: 'props-0',
          content:
            '| Prop | Description |\n| --- | --- |\n| onPressed | Fires on tap |\n',
        },
        {
          content:
            'Primary interactive button component with xs md xl 44 16 id API.',
        },
      ],
      [{ id: 'props', content: 'Props{:dart}' }],
      'components'
    ),
    makePage(
      '/en/docs/components/date-range-picker',
      'Date Range Picker',
      'en',
      [{ content: 'Select a start and end date with calendar presets.' }],
      [{ id: 'usage', content: 'Usage' }],
      'components'
    ),
    makePage(
      '/en/docs/components/toast',
      'Toast',
      'en',
      [{ content: 'Transient notification overlay with close button.' }],
      [],
      'components'
    ),
    makePage(
      '/en/docs/guides/accessibility',
      'Accessibility Guidelines',
      'en',
      [{ content: 'Focus order, contrast ratios, and rarexyzterm.' }],
      [],
      'guides'
    ),
  ]);
}
