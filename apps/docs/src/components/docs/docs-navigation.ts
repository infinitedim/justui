import type { Folder, Root } from 'fumadocs-core/page-tree';

/** Isolate sections in the layout while leaving the source tree for search intact. */
export function groupDocsTree(tree: Root): Root {
  const pages = tree.children.filter((node) => node.type === 'page');
  const firstSeparator = tree.children.find(
    (node) => node.type === 'separator'
  );
  const sections: Folder[] = tree.children
    .filter((node) => node.type === 'folder')
    .map((folder) => ({ ...folder, root: true }));

  if (pages.length > 0) {
    sections.unshift({
      type: 'folder',
      name: firstSeparator?.name ?? tree.name,
      root: true,
      children: pages,
    });
  }

  return { ...tree, children: sections };
}
