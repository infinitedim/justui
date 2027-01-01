import { describe, expect, it } from 'vitest';
import type { Root } from 'fumadocs-core/page-tree';
import { groupDocsTree } from '@/components/docs/docs-navigation';

const tree: Root = {
  name: 'Docs',
  children: [
    { type: 'separator', name: 'Get Started' },
    { type: 'page', name: 'Introduction', url: '/en/docs/introduction' },
    { type: 'page', name: 'Installation', url: '/en/docs/installation' },
    { type: 'separator', name: 'Reference' },
    {
      type: 'folder',
      name: 'Components',
      children: [
        { type: 'separator', name: 'Actions' },
        { type: 'page', name: 'Button', url: '/en/docs/components/button' },
      ],
    },
    {
      type: 'folder',
      name: 'Tokens',
      children: [
        { type: 'page', name: 'Colors', url: '/en/docs/tokens/colors' },
      ],
    },
    {
      type: 'folder',
      name: 'Guides',
      children: [
        { type: 'page', name: 'Presets', url: '/en/docs/guides/presets' },
      ],
    },
  ],
};

describe('docs navigation sections', () => {
  it('makes the source page tree into native section roots without changing the source', () => {
    const grouped = groupDocsTree(tree);
    expect(grouped.children.map((node) => node.name)).toEqual([
      'Get Started',
      'Components',
      'Tokens',
      'Guides',
    ]);
    expect(
      grouped.children.every((node) => node.type === 'folder' && node.root)
    ).toBe(true);
    expect(grouped.children[0]).toMatchObject({
      children: tree.children.slice(1, 3),
    });
    expect(grouped.children[1]).toMatchObject({
      children:
        tree.children[4]?.type === 'folder' ? tree.children[4].children : [],
    });
    expect(tree.children[0]).toEqual({
      type: 'separator',
      name: 'Get Started',
    });
    expect(tree.children[4]).not.toHaveProperty('root');
  });

  it('keeps translated labels and handles an empty tree', () => {
    expect(groupDocsTree({ name: 'Docs', children: [] }).children).toEqual([]);
    const translated = groupDocsTree({
      name: 'Dokumentasi',
      children: [
        { type: 'separator', name: 'Mulai' },
        { type: 'page', name: 'Pendahuluan', url: '/id/docs/introduction' },
      ],
    });
    expect(translated.children[0]).toMatchObject({ name: 'Mulai' });
  });
});
