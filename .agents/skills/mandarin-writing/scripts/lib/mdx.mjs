import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export async function loadMdxParser(packageRequire) {
  const fumadocsRequire = createRequire(packageRequire.resolve('fumadocs-mdx'));
  const load = (name) => import(pathToFileURL(fumadocsRequire.resolve(name)).href);
  const schema = pathToFileURL(packageRequire.resolve('fumadocs-core/source/schema')).href;
  const [{ createProcessor }, { default: remarkGfm }, { parseDocument }, { pageSchema }] =
    await Promise.all([load('@mdx-js/mdx'), load('remark-gfm'), load('yaml'), import(schema)]);
  const parser = createProcessor({ remarkPlugins: [remarkGfm] });
  return { parse: (source) => parser.parse(source), parseDocument, frontmatterSchema: pageSchema };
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

const isJsx = ({ type }) => type === 'mdxJsxFlowElement' || type === 'mdxJsxTextElement';
const attribute = (node, name) => node.attributes.find((item) => item.name === name)?.value;

function walk(node, callback, parents = []) {
  const index = callback(node, parents);
  const ancestors = index === undefined ? parents : [...parents, index];
  for (const child of node.children ?? []) walk(child, callback, ancestors);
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

function translatedAttr(node, attr) {
  return (node.name === 'Callout' && attr.name === 'title' && typeof attr.value === 'string') ||
    (node.name === 'Tabs' && attr.name === 'items') ||
    (node.name === 'Tab' && attr.name === 'value' && typeof attr.value === 'string') ||
    (node.name === 'ComponentPlayground' && attr.name === 'lang');
}

const colorLabelKeys = new Set(['role', 'light', 'dark', 'contrast', 'noRule']);

function validColorLabels(attr) {
  const expression = attr.value?.data?.estree?.body?.[0]?.expression;
  if (expression?.type !== 'ObjectExpression' || expression.properties.length !== colorLabelKeys.size) {
    return false;
  }
  const keys = new Set();
  for (const property of expression.properties) {
    if (property.type !== 'Property' || property.kind !== 'init' ||
        property.computed || property.shorthand || property.method) return false;
    const key = property.key.type === 'Identifier' ? property.key.name : property.key.value;
    if (!colorLabelKeys.has(key) || keys.has(key) || property.value.type !== 'Literal' ||
        typeof property.value.value !== 'string' || !property.value.value.trim()) return false;
    keys.add(key);
  }
  return true;
}

function localizedPropError(node, locale) {
  const hasSpread = node.attributes.some((attr) => attr.type === 'mdxJsxExpressionAttribute');
  if (node.name === 'ComponentPlayground') {
    const langs = node.attributes.filter((attr) => attr.name === 'lang');
    if (hasSpread || langs.length !== 1 || langs[0].value !== locale) {
      return `Invalid ComponentPlayground locale: expected lang="${locale}"`;
    }
  }
  if (node.name === 'ColorRoleTable') {
    const labels = node.attributes.filter((attr) => attr.name === 'labels');
    // English may use the component defaults. Translated tables need all five literal labels.
    const usesDefaults = locale === 'en' && labels.length === 0;
    const hasLabels = labels.length === 1 && validColorLabels(labels[0]);
    if (hasSpread || (!usesDefaults && !hasLabels)) {
      return 'Invalid ColorRoleTable labels: expected five nonempty literal strings';
    }
  }
}

function jsxShape(node) {
  // Label objects are checked separately from JSX structure because English can use defaults.
  const attrs = node.attributes.filter((attr) => node.name !== 'ColorRoleTable' || attr.name !== 'labels');
  const props = attrs.map((attr) => {
    if (translatedAttr(node, attr)) return [attr.name, 'localized'];
    if (attr.type === 'mdxJsxExpressionAttribute') return ['spread', attr.value];
    if (attr.value && typeof attr.value === 'object') return [attr.name, 'expression', attr.value.value];
    return [attr.name, attr.value];
  });
  const names = new Set(attrs.map(({ name }) => name));
  const literalProps = attrs.every(({ type, value }) =>
    type === 'mdxJsxAttribute' && (value === null || typeof value === 'string'));
  if (literalProps && names.size === props.length) {
    props.sort(([left], [right]) => left.localeCompare(right, 'en'));
  }
  return [node.name, props];
}

function recordLink(result, type, url) {
  const target = url.replace(
    /^\/(?:en|cn)(?=$|\/(?!\/)|[#?])/,
    (match, _offset, whole) => (whole[match.length] === '/' ? '' : '/'),
  );
  const hash = target.indexOf('#');
  const local = !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target);
  result.links.push([type, local && hash >= 0 ? target.slice(0, hash) : target]);
  if (local && hash >= 0) result.anchors.push(target);
}

function summarize(parser, source, locale) {
  const { data, body } = frontmatter(parser.parseDocument, source);
  if (!parser.frontmatterSchema.safeParse(data).success) throw new Error('Invalid MDX frontmatter schema');
  const ast = parser.parse(body);
  const definitions = new Map();
  walk(ast, (node) => {
    if (node.type === 'definition' && !definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url);
    }
  });
  const result = {
    frontmatter: Object.keys(data).sort(),
    fixedMeta: Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'title' && key !== 'description')),
    headings: [], links: [], anchors: [], fences: [], jsx: [], inline: [], embedded: [], codeCells: [],
    invalidTabs: [], invalidLocalizedProps: [],
  };
  const collect = (node, parents) => {
    if (isJsx(node)) {
      const index = result.jsx.push([parents, jsxShape(node)]) - 1;
      if (node.name === 'Tabs' && !tabsMatch(node)) {
        result.invalidTabs.push(node.position.start.line);
      }
      const error = localizedPropError(node, locale);
      if (error) result.invalidLocalizedProps.push(`${error} at line ${node.position.start.line}`);
      return index;
    } else if (node.type === 'link' || node.type === 'image') {
      recordLink(result, node.type, node.url);
    } else if (node.type === 'linkReference' || node.type === 'imageReference') {
      const url = definitions.get(node.identifier);
      if (url !== undefined) recordLink(result, node.type.replace('Reference', ''), url);
    } else if (node.type === 'heading') result.headings.push(node.depth);
    else if (node.type === 'inlineCode') result.inline.push(node.value);
    else if (node.type === 'code') result.fences.push([node.lang, node.meta, node.value]);
    else if (node.type === 'tableRow') {
      result.codeCells.push(node.children.map((cell) =>
        cell.children.length === 1 && cell.children[0].type === 'inlineCode'
          ? cell.children[0].value
          : null));
    } else if (['mdxjsEsm', 'mdxFlowExpression', 'mdxTextExpression'].includes(node.type)) {
      result.embedded.push([node.type, node.value.trim()]);
    }
  };
  walk(ast, collect);
  result.inline.sort();
  return result;
}

function parsePage(parser, source, file, locale, report) {
  try {
    return summarize(parser, source, locale);
  } catch (error) {
    const line = Number.isInteger(error.line) ? ` at line ${error.line}` : '';
    report('FAIL', file, `Invalid MDX or frontmatter${line}`);
    return null;
  }
}

export function auditMdx(parser, file, en, cn, report) {
  const sourceFile = file.replace('/content/docs/cn/', '/content/docs/en/');
  const from = parsePage(parser, en, sourceFile, 'en', report);
  const to = parsePage(parser, cn, file, 'cn', report);
  if (!from || !to) return;
  for (const [side, path] of [[from, sourceFile], [to, file]]) {
    if (side.invalidTabs.length) report('FAIL', path, `Unmatched Tabs.items and Tab.value at line(s) ${side.invalidTabs.join(', ')}`);
    for (const error of side.invalidLocalizedProps) report('FAIL', path, error);
  }
  for (const key of ['frontmatter', 'fixedMeta', 'headings', 'links', 'fences', 'jsx', 'embedded', 'codeCells']) {
    if (!isDeepStrictEqual(from[key], to[key])) report('FAIL', file, `Changed MDX ${key}`);
  }
  for (const key of ['inline', 'anchors']) {
    if (!isDeepStrictEqual(from[key], to[key])) report('WARN', file, `Review MDX ${key} differences`);
  }
}
