import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { structure } from 'fumadocs-core/mdx-plugins';
import {
  SEARCH_INDEX_TAGS,
  SEARCH_TAGS,
  resolveSearchTag,
  searchStructureOptions,
} from '@/lib/helpers/search-tags';

interface AstPositionPoint {
  line: number;
  column: number;
  offset?: number;
}

interface AstPosition {
  start: AstPositionPoint;
  end: AstPositionPoint;
}

interface AstNode {
  type: string;
  name?: string;
  value?: string;
  attributes?: Array<unknown>;
  children?: Array<AstNode>;
  position?: AstPosition;
}

function isAstNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && 'type' in value;
}

function makeSlicePosition(
  base: AstPosition | undefined,
  startDelta: number,
  endDelta: number
): AstPosition | undefined {
  if (base?.start.offset === undefined || base.end.offset === undefined) {
    return base;
  }
  return {
    start: {
      ...base.start,
      offset: base.start.offset + startDelta,
    },
    end: {
      ...base.end,
      offset: base.end.offset + endDelta,
    },
  };
}

function convertInlineJsx(children: Array<AstNode>): Array<AstNode> {
  const next: Array<AstNode> = [];
  for (let i = 0; i < children.length; i++) {
    const open = children[i];
    const body = children[i + 1];
    const close = children[i + 2];
    if (
      open?.type === 'html' &&
      open.value === '<Callout>' &&
      body?.type === 'text' &&
      close?.type === 'html' &&
      close.value === '</Callout>'
    ) {
      next.push({
        type: 'mdxJsxTextElement',
        name: 'Callout',
        attributes: [],
        children: [body],
        position:
          open.position && close.position
            ? { start: open.position.start, end: close.position.end }
            : undefined,
      });
      i += 2;
      continue;
    }
    if (open) {
      next.push(open);
    }
  }
  return next;
}

function parseFixtureAttributes(
  rawTag: string
): Array<{ type: 'mdxJsxAttribute'; name: string; value: string }> {
  const attributes: Array<{
    type: 'mdxJsxAttribute';
    name: string;
    value: string;
  }> = [];
  for (const match of rawTag.matchAll(/([A-Za-z0-9_-]+)="([^"]*)"/g)) {
    const name = match[1];
    const value = match[2];
    if (name !== undefined && value !== undefined) {
      attributes.push({ type: 'mdxJsxAttribute', name, value });
    }
  }
  return attributes;
}

/**
 * Minimal remark plugin that maps raw MDX tags in the sample fixture to
 * `mdxJsxFlowElement` / `mdxJsxTextElement` nodes matching remark-mdx's AST.
 */
function fixtureMdxJsxPlugin() {
  return (tree: unknown) => {
    if (!isAstNode(tree) || !Array.isArray(tree.children)) {
      return;
    }
    tree.children = tree.children.map((node) => {
      if (node.type === 'html' && typeof node.value === 'string') {
        const trimmed = node.value.trim();
        const selfClosing = /^<([A-Z][A-Za-z0-9]*)\b([^>]*)\/>$/.exec(trimmed);
        if (selfClosing?.[1]) {
          return {
            type: 'mdxJsxFlowElement',
            name: selfClosing[1],
            attributes: parseFixtureAttributes(selfClosing[2] ?? ''),
            children: [],
            position: node.position,
          };
        }
        const wrapped =
          /^<([A-Z][A-Za-z0-9]*)\b([^>]*)>\n([\s\S]*?)\n<\/\1>$/.exec(trimmed);
        if (wrapped?.[1] && wrapped[3] !== undefined) {
          const innerStart = node.value.indexOf(wrapped[3]);
          const innerEnd = innerStart + wrapped[3].length;
          const innerPos = makeSlicePosition(
            node.position,
            innerStart,
            innerEnd - node.value.length
          );
          return {
            type: 'mdxJsxFlowElement',
            name: wrapped[1],
            attributes: parseFixtureAttributes(wrapped[2] ?? ''),
            children: [
              {
                type: 'paragraph',
                children: [
                  {
                    type: 'text',
                    value: wrapped[3],
                    position: innerPos,
                  },
                ],
                position: innerPos,
              },
            ],
            position: node.position,
          };
        }
      }
      if (node.type === 'paragraph' && Array.isArray(node.children)) {
        return {
          ...node,
          children: convertInlineJsx(node.children),
        };
      }
      return node;
    });
  };
}

interface MockSourcePage {
  locale?: string;
  url: string;
  data: {
    title: string;
    description?: string;
    structuredData: {
      headings: Array<{ id: string; content: string }>;
      contents: Array<{
        heading: string | undefined;
        content: string;
        table?: string;
      }>;
    };
  };
}

const MOCK_PAGES: ReadonlyArray<MockSourcePage> = [
  {
    locale: 'en',
    url: '/en/docs/components/button',
    data: {
      title: 'Button',
      description: 'Action button for primary user triggers.',
      structuredData: {
        headings: [{ id: 'api-reference', content: 'API Reference' }],
        contents: [
          {
            heading: 'api-reference',
            content:
              '| Prop | Type | Description |\n| --- | --- | --- |\n| onPressed | VoidCallback? | Tap callback |',
            table: 'api',
          },
        ],
      },
    },
  },
  {
    locale: 'en',
    url: '/en/docs/guides/accessibility',
    data: {
      title: 'Accessibility',
      description: 'Keyboard navigation and contrast guidance.',
      structuredData: {
        headings: [{ id: 'contrast', content: 'Contrast' }],
        contents: [
          {
            heading: 'contrast',
            content: 'Keep button contrast above WCAG AA thresholds.',
          },
        ],
      },
    },
  },
  {
    locale: 'en',
    url: '/en/docs/tokens/colors',
    data: {
      title: 'Colors',
      description: 'Semantic color tokens and button contrast roles.',
      structuredData: {
        headings: [],
        contents: [
          {
            heading: undefined,
            content: 'Use color tokens for surfaces and actions.',
          },
        ],
      },
    },
  },
  {
    locale: 'en',
    url: '/en/docs/installation',
    data: {
      title: 'Installation',
      description: 'Install the JustUI CLI and initialize a project.',
      structuredData: {
        headings: [],
        contents: [
          {
            heading: undefined,
            content: 'Run justui init in your Flutter app.',
          },
        ],
      },
    },
  },
  {
    locale: 'id',
    url: '/id/docs/components/button',
    data: {
      title: 'Tombol',
      description: 'Komponen tombol aksi utama.',
      structuredData: {
        headings: [],
        contents: [
          {
            heading: undefined,
            content: 'Gunakan tombol untuk aksi utama.',
          },
        ],
      },
    },
  },
  {
    locale: 'cn',
    url: '/cn/docs/components/button',
    data: {
      title: '&#25353;&#38062;',
      description:
        '&#25353;&#38062;&#32452;&#20214;&#25805;&#20316;&#35828;&#26126;',
      structuredData: {
        headings: [],
        contents: [
          {
            heading: undefined,
            content:
              '&#28857;&#20987;&#25353;&#38062;&#35302;&#21457;&#25805;&#20316;',
          },
        ],
      },
    },
  },
];

const mockGetPages = vi.fn(() => MOCK_PAGES);

vi.mock('@/lib/constants/source', () => ({
  source: {
    getPages: mockGetPages,
  },
}));

describe('search tags', () => {
  it('defines expected scope and index tag lists', () => {
    expect(SEARCH_TAGS).toEqual(['all', 'components', 'guides', 'tokens']);
    expect(SEARCH_INDEX_TAGS).toEqual(['components', 'guides', 'tokens']);
  });

  it('resolves tags across locales, index pages, nested paths, queries, and hashes', () => {
    expect(resolveSearchTag('/en/docs/components')).toBe('components');
    expect(resolveSearchTag('/en/docs/components/')).toBe('components');
    expect(resolveSearchTag('/en/docs/components/button')).toBe('components');
    expect(
      resolveSearchTag(
        '/en/docs/components/button?variant=primary#api-reference'
      )
    ).toBe('components');
    expect(resolveSearchTag('/id/docs/guides')).toBe('guides');
    expect(resolveSearchTag('/id/docs/guides/accessibility#contrast')).toBe(
      'guides'
    );
    expect(resolveSearchTag('/cn/docs/tokens')).toBe('tokens');
    expect(resolveSearchTag('/cn/docs/tokens/colors?mode=dark#palette')).toBe(
      'tokens'
    );
    expect(resolveSearchTag('/docs/components')).toBe('components');
    expect(resolveSearchTag('/docs/components/button')).toBe('components');
    expect(resolveSearchTag('/docs/guides/presets?preset=default')).toBe(
      'guides'
    );
    expect(resolveSearchTag('/docs/tokens/spacing#scale')).toBe('tokens');
  });

  it('returns undefined for non-tagged and invalid paths', () => {
    expect(resolveSearchTag('/en/docs/installation')).toBeUndefined();
    expect(resolveSearchTag('/en/docs/introduction')).toBeUndefined();
    expect(resolveSearchTag('/id/docs/quick-start')).toBeUndefined();
    expect(resolveSearchTag('/cn/docs/theming')).toBeUndefined();
    expect(resolveSearchTag('/en/docs/components-extra')).toBeUndefined();
    expect(resolveSearchTag('/fr/docs/components/button')).toBeUndefined();
    expect(resolveSearchTag('en/docs/components/button')).toBeUndefined();
    expect(resolveSearchTag('/en/other/docs/components')).toBeUndefined();
    expect(resolveSearchTag('/')).toBeUndefined();
  });
});

describe('searchStructureOptions', () => {
  const sampleMdx = [
    '## Button',
    '',
    'Primary button paragraph.',
    '',
    '> Blockquote guidance.',
    '',
    '<ComponentPlayground slug="button" lang="en" />',
    '',
    '<Card title="X" description="Y" />',
    '',
    '<Callout type="info" title="Note">',
    'Keep this text',
    '</Callout>',
    '',
    '<Callout>Inline keep</Callout>',
    '',
    '| Prop | Type | Description |',
    '| --- | --- | --- |',
    '| onPressed | VoidCallback? | Tap callback |',
  ].join('\n');

  it('keeps headings, paragraphs, blockquotes, Callout text, and API tables while dropping raw JSX', () => {
    const baseline = structure(sampleMdx, [fixtureMdxJsxPlugin]);
    const baselineText = baseline.contents
      .map((item) => item.content)
      .join('\n');
    expect(baselineText).toContain('<Card title="X" description="Y" />');
    expect(baselineText).toContain('<Callout>Inline keep</Callout>');

    const filtered = structure(
      sampleMdx,
      [fixtureMdxJsxPlugin],
      searchStructureOptions
    );
    const filteredText = filtered.contents
      .map((item) => item.content)
      .join('\n');

    expect(filtered.headings).toEqual([{ id: 'button', content: 'Button' }]);
    expect(filteredText).toContain('Primary button paragraph.');
    expect(filteredText).toContain('Blockquote guidance.');
    expect(filteredText).toContain('Keep this text');
    expect(filteredText).toContain('Inline keep');
    expect(filteredText).toContain('onPressed');

    expect(filteredText).not.toContain('<ComponentPlayground');
    expect(filteredText).not.toContain('<Card');
    expect(filteredText).not.toContain('<Callout');
    expect(filteredText).not.toContain('</Callout>');
  });
});

async function loadRouteGet() {
  vi.resetModules();
  const { GET } = await import('@/app/api/search/route');
  return GET;
}

describe('/api/search route indexing and caching', () => {
  beforeEach(() => {
    mockGetPages.mockClear();
  });

  it('returns plain SortedResult array by default and caches per locale', async () => {
    const GET = await loadRouteGet();
    const res = await GET(
      new NextRequest('https://justui-dev.vercel.app/api/search?query=button')
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );
    expect(res.headers.get('Content-Type')).toBe('application/json');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const items: unknown = await res.json();
    const list = Array.isArray(items) ? items : [];
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toEqual({
      id: 'en:/en/docs/components/button',
      url: '/en/docs/components/button',
      type: 'page',
      content: 'Button',
    });
    for (const item of list) {
      expect(item).not.toHaveProperty('tier');
      expect(item).not.toHaveProperty('score');
      expect(item).not.toHaveProperty('matchedTerms');
      expect(item).not.toHaveProperty('matchSpans');
    }

    await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=installation'
      )
    );
    expect(mockGetPages).toHaveBeenCalledTimes(1);
  });
});

describe('/api/search tag scoping and locale isolation', () => {
  beforeEach(() => {
    mockGetPages.mockClear();
  });

  it('scopes results by tag and preserves locale-prefixed ids', async () => {
    const GET = await loadRouteGet();
    const compRes = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=button&tag=components'
      )
    );
    const compData: unknown = await compRes.json();
    const compList = Array.isArray(compData) ? compData : [];
    expect(compList.length).toBeGreaterThan(0);
    expect(
      compList.every(
        (row: { url: string }) => row.url === '/en/docs/components/button'
      )
    ).toBe(true);

    const tokenRes = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=button&tag=tokens'
      )
    );
    const tokenData: unknown = await tokenRes.json();
    const tokenList = Array.isArray(tokenData) ? tokenData : [];
    expect(tokenList.length).toBeGreaterThan(0);
    expect(
      tokenList.every((row: { url: string }) =>
        row.url.startsWith('/en/docs/tokens/')
      )
    ).toBe(true);

    const idRes = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=tombol&locale=id'
      )
    );
    const idData: unknown = await idRes.json();
    const idList = Array.isArray(idData) ? idData : [];
    expect(idList[0]).toMatchObject({
      id: 'id:/id/docs/components/button',
      url: '/id/docs/components/button',
    });
  });
});

describe('/api/search v2 engine modes and empty queries', () => {
  beforeEach(() => {
    mockGetPages.mockClear();
  });

  it('handles empty and whitespace-only queries without building an index', async () => {
    const GET = await loadRouteGet();
    const emptyDefault = await GET(
      new NextRequest('https://justui-dev.vercel.app/api/search?query=%20%20')
    );
    expect(emptyDefault.status).toBe(200);
    expect(await emptyDefault.json()).toEqual([]);

    const emptyV2 = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=%20%20&format=v2&strict=1'
      )
    );
    expect(emptyV2.status).toBe(200);
    expect(await emptyV2.json()).toEqual({
      query: '',
      correctedQuery: null,
      strict: true,
      matchTier: null,
      suggestion: null,
      results: [],
    });
    expect(mockGetPages).not.toHaveBeenCalled();
  });

  it('supports format=v2 typo correction, matchSpans, and strict=1', async () => {
    const GET = await loadRouteGet();
    const typoRes = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=butotn&format=v2'
      )
    );
    expect(typoRes.status).toBe(200);
    const typoBody: {
      query: string;
      correctedQuery: string | null;
      strict: boolean;
      matchTier: number | null;
      suggestion: string | null;
      results: Array<{
        url: string;
        matchSpans?: Array<{ start: number; end: number }>;
      }>;
    } = await typoRes.json();
    expect(typoBody.query).toBe('butotn');
    expect(typoBody.correctedQuery).toBe('button');
    expect(typoBody.strict).toBe(false);
    expect(typoBody.matchTier).toBe(5);
    expect(typoBody.suggestion).toBeNull();
    expect(typoBody.results[0]?.url).toBe('/en/docs/components/button');
    expect(typoBody.results[0]?.matchSpans?.length).toBeGreaterThan(0);

    const strictRes = await GET(
      new NextRequest(
        'https://justui-dev.vercel.app/api/search?query=butotn&format=v2&strict=1'
      )
    );
    expect(strictRes.status).toBe(200);
    expect(await strictRes.json()).toEqual({
      query: 'butotn',
      correctedQuery: null,
      strict: true,
      matchTier: null,
      suggestion: null,
      results: [],
    });
  });
});

describe('/api/search cn entity-encoded page search', () => {
  it('decodes entity-encoded cn pages through /api/search?locale=cn&format=v2', async () => {
    const GET = await loadRouteGet();
    const cnQuery = encodeURIComponent('\u6309\u94ae');
    const cnRes = await GET(
      new NextRequest(
        `https://justui-dev.vercel.app/api/search?query=${cnQuery}&locale=cn&format=v2`
      )
    );
    expect(cnRes.status).toBe(200);
    const cnBody: {
      results: Array<{ id: string; content: string; url: string }>;
    } = await cnRes.json();
    expect(cnBody.results[0]).toMatchObject({
      id: 'cn:/cn/docs/components/button',
      url: '/cn/docs/components/button',
      content: '\u6309\u94ae',
    });
  });
});

describe('/api/search query validation hardening', () => {
  beforeEach(() => {
    mockGetPages.mockClear();
  });

  it('rejects invalid tag, locale, format, strict, mode, long query, and duplicates with 400 and no-store', async () => {
    vi.resetModules();
    const { GET } = await import('@/app/api/search/route');
    const longQuery = 'a'.repeat(401);
    const badUrls = [
      'https://justui-dev.vercel.app/api/search?query=button&tag=bogus',
      'https://justui-dev.vercel.app/api/search?query=button&tag=all',
      'https://justui-dev.vercel.app/api/search?query=button&tag=components%2Cguides',
      'https://justui-dev.vercel.app/api/search?query=button&locale=fr',
      'https://justui-dev.vercel.app/api/search?query=button&format=v1',
      'https://justui-dev.vercel.app/api/search?query=button&strict=yes',
      'https://justui-dev.vercel.app/api/search?query=button&mode=vector',
      `https://justui-dev.vercel.app/api/search?query=${longQuery}`,
      'https://justui-dev.vercel.app/api/search?query=button&tag=bogus&tag=components',
      `https://justui-dev.vercel.app/api/search?query=${longQuery}&query=ok`,
      'https://justui-dev.vercel.app/api/search?query=button&limit=999999&limit=10',
      'https://justui-dev.vercel.app/api/search?query=button&foo=bar',
      'https://justui-dev.vercel.app/api/search?query=button&limit=010',
      'https://justui-dev.vercel.app/api/search?query=button&limit=1e1',
      'https://justui-dev.vercel.app/api/search?query=button&limit=0x0a',
      'https://justui-dev.vercel.app/api/search?query=button&limit=1.5',
      'https://justui-dev.vercel.app/api/search?query=button&limit=0',
      'https://justui-dev.vercel.app/api/search?query=button&limit=-1',
      'https://justui-dev.vercel.app/api/search?query=button&limit=101',
      'https://justui-dev.vercel.app/api/search?query=button&limit=+10',
    ];
    for (const url of badUrls) {
      const res = await GET(new NextRequest(url));
      expect(res.status, url).toBe(400);
      expect(res.headers.get('Content-Type')).toContain('application/json');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('Cache-Control')).not.toContain('s-maxage');
    }
    expect(mockGetPages).not.toHaveBeenCalled();
  });

  it('accepts canonical limit values and preserves mode=full compatibility', async () => {
    const GET = await loadRouteGet();
    for (const qs of [
      'query=button&limit=1',
      'query=button&limit=10',
      'query=button&limit=100',
      'query=button&mode=full',
    ]) {
      const res = await GET(
        new NextRequest(`https://justui-dev.vercel.app/api/search?${qs}`)
      );
      expect(res.status, qs).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe(
        'public, s-maxage=60, stale-while-revalidate=300'
      );
    }
  });
});
