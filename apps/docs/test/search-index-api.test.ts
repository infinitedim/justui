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

interface CapturedIndexInput {
  id: string;
  locale?: string;
  url: string;
  data: {
    title: string;
    description?: string;
    structuredData: {
      headings: Array<{ id: string; content: string }>;
      contents: Array<{ heading: string | undefined; content: string }>;
    };
  };
}

type BuildIndexFn = (page: CapturedIndexInput) => Record<string, unknown>;

const capturedBuildIndex: { fn: BuildIndexFn | undefined } = {
  fn: undefined,
};
const mockSearchGet = vi.fn(async (req: Request) => {
  const url = new URL(req.url);
  return Response.json({ tag: url.searchParams.get('tag') });
});

vi.mock('fumadocs-core/search/server', () => ({
  createFromSource: (
    _source: unknown,
    options?: { buildIndex?: BuildIndexFn }
  ) => {
    capturedBuildIndex.fn = options?.buildIndex;
    return {
      GET: mockSearchGet,
    };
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

describe('/api/search route tag indexing and validation', () => {
  beforeEach(() => {
    capturedBuildIndex.fn = undefined;
    mockSearchGet.mockClear();
  });

  it('passes buildIndex that attaches scope tags and keeps locale-prefixed ids', async () => {
    vi.resetModules();
    await import('@/app/api/search/route');
    expect(capturedBuildIndex.fn).toBeTypeOf('function');

    const emptyData = { headings: [], contents: [] };
    const componentEntry = capturedBuildIndex.fn?.({
      id: 'unused',
      locale: 'en',
      url: '/en/docs/components/button',
      data: {
        title: 'Button',
        description: 'Action button',
        structuredData: emptyData,
      },
    });
    expect(componentEntry).toEqual({
      id: 'en:/en/docs/components/button',
      title: 'Button',
      description: 'Action button',
      url: '/en/docs/components/button',
      structuredData: emptyData,
      tag: 'components',
    });

    const installEntry = capturedBuildIndex.fn?.({
      id: 'unused',
      locale: 'id',
      url: '/id/docs/installation',
      data: {
        title: 'Installation',
        description: 'Setup guide',
        structuredData: emptyData,
      },
    });
    expect(installEntry).toEqual({
      id: 'id:/id/docs/installation',
      title: 'Installation',
      description: 'Setup guide',
      url: '/id/docs/installation',
      structuredData: emptyData,
    });
    expect(installEntry).not.toHaveProperty('tag');
  });

  it('rejects unknown or aggregate tag query params with 400', async () => {
    vi.resetModules();
    const { GET } = await import('@/app/api/search/route');

    for (const badTag of ['bogus', 'all', 'components,guides']) {
      const req = new NextRequest(
        `https://justui-dev.vercel.app/api/search?query=button&tag=${encodeURIComponent(badTag)}`
      );
      const res = await GET(req);
      expect(res.status).toBe(400);
      expect(res.headers.get('Content-Type')).toContain('application/json');
    }
    expect(mockSearchGet).not.toHaveBeenCalled();
  });

  it('accepts valid scope tag query params and preserves response headers', async () => {
    vi.resetModules();
    const { GET } = await import('@/app/api/search/route');

    for (const validTag of SEARCH_INDEX_TAGS) {
      const req = new NextRequest(
        `https://justui-dev.vercel.app/api/search?query=button&tag=${validTag}`
      );
      const res = await GET(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe(
        'public, s-maxage=60, stale-while-revalidate=300'
      );
      expect(res.headers.get('Content-Type')).toBe('application/json');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    }
    expect(mockSearchGet).toHaveBeenCalledTimes(3);
  });
});

describe('/api/search duplicate and mode validation', () => {
  beforeEach(() => {
    mockSearchGet.mockClear();
  });

  it('rejects duplicate query params and unsupported mode with 400 and nosniff', async () => {
    vi.resetModules();
    const { GET } = await import('@/app/api/search/route');
    const longQuery = 'a'.repeat(500);
    const badUrls = [
      'https://justui-dev.vercel.app/api/search?query=button&tag=bogus&tag=components',
      `https://justui-dev.vercel.app/api/search?query=${longQuery}&query=ok`,
      'https://justui-dev.vercel.app/api/search?query=button&limit=999999&limit=10',
      'https://justui-dev.vercel.app/api/search?query=button&mode=vector',
    ];
    for (const url of badUrls) {
      const res = await GET(new NextRequest(url));
      expect(res.status, url).toBe(400);
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    }
    expect(mockSearchGet).not.toHaveBeenCalled();
  });
});
