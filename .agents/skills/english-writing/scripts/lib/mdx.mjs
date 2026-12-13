import { createRequire } from 'node:module';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const docsRoot = 'apps/docs/content/docs/en';
const isJsx = ({ type }) => type === 'mdxJsxFlowElement' || type === 'mdxJsxTextElement';
const attribute = (node, name) => node.attributes.find((item) => item.name === name)?.value;
const skippedBlockTypes = new Set([
  'code', 'mdxjsEsm', 'mdxFlowExpression', 'mdxTextExpression', 'definition', 'html',
]);
const skippedInlineTypes = new Set([
  'code', 'mdxjsEsm', 'mdxFlowExpression', 'mdxTextExpression', 'definition', 'image', 'imageReference', 'html',
]);

export async function loadMdxParser(packageRequire) {
  const fumadocsRequire = createRequire(packageRequire.resolve('fumadocs-mdx'));
  const load = (name) => import(pathToFileURL(fumadocsRequire.resolve(name)).href);
  const config = pathToFileURL(packageRequire.resolve('fumadocs-mdx/config')).href;
  const [{ createProcessor }, { default: remarkGfm }, { parseDocument }, { frontmatterSchema }] =
    await Promise.all([load('@mdx-js/mdx'), load('remark-gfm'), load('yaml'), import(config)]);
  const parser = createProcessor({ remarkPlugins: [remarkGfm] });
  return { parse: (source) => parser.parse(source), parseDocument, frontmatterSchema };
}

function frontmatter(parseDocument, source) {
  if (!/^---[ \t]*\r?\n/.test(source)) return { data: {}, body: source };
  const match = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match || match.index !== 0) throw new Error('Unclosed MDX frontmatter');
  const parsed = parseDocument(match[1]);
  if (parsed.errors.length) throw new Error('Invalid MDX frontmatter');
  const data = parsed.toJS({ maxAliasCount: 0 }) ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected frontmatter mapping');
  const body = match[0].replace(/[^\r\n]/g, '') + source.slice(match[0].length);
  return { data, body };
}

function tabsMatch(node) {
  const items = attribute(node, 'items')?.data?.estree?.body[0]?.expression;
  if (items?.type !== 'ArrayExpression' ||
      !items.elements.every((element) => element?.type === 'Literal' && typeof element.value === 'string')) {
    return false;
  }
  const labels = items.elements.map(({ value }) => value);
  const values = node.children
    .filter((child) => isJsx(child) && child.name === 'Tab')
    .map((child) => attribute(child, 'value'));
  return labels.length > 0 && new Set(labels).size === labels.length && isDeepStrictEqual(labels, values);
}

function walk(node, callback) {
  callback(node);
  for (const child of node.children ?? []) walk(child, callback);
}

function checkRelativeTarget(file, url, line, isAsset, read, report) {
  if (!url || url.startsWith('#') || url.startsWith('?') || url.startsWith('/')) return;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return;
  const clean = url.split(/[?#]/, 1)[0];
  if (!clean) return;
  const normalized = posix.normalize(posix.join(posix.dirname(file), clean)).replace(/\/+$/, '');
  if (normalized !== docsRoot && !normalized.startsWith(`${docsRoot}/`)) {
    report('FAIL', file, `Local relative link escapes English docs root "${url}" at line ${line}`);
    return;
  }
  const found = isAsset || posix.extname(normalized)
    ? read(normalized) !== null
    : read(`${normalized}.mdx`) !== null || read(`${normalized}/index.mdx`) !== null;
  if (!found) report('FAIL', file, `Broken local relative link "${url}" at line ${line}`);
}

function inspectStructure(ast, file, read, report) {
  const definitions = new Map();
  walk(ast, (node) => {
    if (node.type === 'definition' && !definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url);
    }
  });
  const invalidTabs = [];
  walk(ast, (node) => {
    const line = node.position?.start?.line ?? 1;
    if (isJsx(node)) {
      if (node.name === 'Tabs' && !tabsMatch(node)) invalidTabs.push(line);
      const href = attribute(node, 'href');
      if (typeof href === 'string') checkRelativeTarget(file, href, line, false, read, report);
    } else if (node.type === 'link' || node.type === 'image') {
      checkRelativeTarget(file, node.url, line, node.type === 'image', read, report);
    } else if (node.type === 'linkReference' || node.type === 'imageReference') {
      const url = definitions.get(node.identifier);
      if (url !== undefined) checkRelativeTarget(file, url, line, node.type === 'imageReference', read, report);
    }
  });
  if (invalidTabs.length) {
    report('FAIL', file, `Unmatched Tabs.items and Tab.value at line(s) ${invalidTabs.join(', ')}`);
  }
}

function plainText(node) {
  if (!node || skippedInlineTypes.has(node.type)) return '';
  if (node.type === 'inlineCode' || node.type === 'break') return ' ';
  if (node.type === 'text') return node.value;
  if (node.type === 'link' && node.children?.length === 1 &&
      node.children[0].type === 'text' && node.children[0].value === node.url) {
    return ' ';
  }
  return (node.children ?? []).map(plainText).join('');
}

function rawHeadingText(node) {
  if (!node) return '';
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (node.type === 'break') return ' ';
  return (node.children ?? []).map(rawHeadingText).join('');
}

function extractBlocks(node, result) {
  if (!node || skippedBlockTypes.has(node.type)) return;
  const line = node.position?.start?.line ?? 1;
  if (node.type === 'heading') {
    const headingText = rawHeadingText(node).trim();
    result.headings.push({ depth: node.depth, text: headingText, line });
    const text = plainText(node).trim();
    if (text) result.segments.push({ line, text });
    return;
  }
  if (node.type === 'paragraph' || node.type === 'tableCell') {
    const text = plainText(node).trim();
    if (text) result.segments.push({ line, text });
    return;
  }
  if (isJsx(node)) {
    const inlineOnly = (node.children ?? []).filter((child) =>
      ['text', 'emphasis', 'strong', 'delete', 'link', 'linkReference', 'inlineCode'].includes(child.type));
    const text = inlineOnly.map(plainText).join('').trim();
    if (text) result.segments.push({ line, text });
  }
  for (const child of node.children ?? []) extractBlocks(child, result);
}

export function auditMdx(parser, file, source, read, report) {
  let parsed;
  let ast;
  try {
    parsed = frontmatter(parser.parseDocument, source);
    if (!parser.frontmatterSchema.safeParse(parsed.data).success) {
      report('FAIL', file, 'Invalid MDX frontmatter schema');
      return null;
    }
    ast = parser.parse(parsed.body);
  } catch (error) {
    const line = Number.isInteger(error.line) ? ` at line ${error.line}` : '';
    report('FAIL', file, `Invalid MDX or frontmatter${line}`);
    return null;
  }
  const title = typeof parsed.data.title === 'string' ? parsed.data.title.trim() : '';
  const description = typeof parsed.data.description === 'string' ? parsed.data.description.trim() : '';
  if (!title) report('FAIL', file, 'Empty MDX frontmatter title');
  if (!description) report('FAIL', file, 'Empty MDX frontmatter description');
  inspectStructure(ast, file, read, report);
  const extracted = { title, headings: [], segments: [] };
  extractBlocks(ast, extracted);
  return extracted;
}
