import { createRequire } from "node:module";
import { posix } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  attribute,
  attributeExpression,
  diagnosticLine,
  isFrontmatter,
  isJsx,
} from "./mdx-types.mts";
import type {
  JsxNode,
  MdxParser,
  MdxNode,
  Prose,
  ReadFile,
  Report,
} from "./mdx-types.mts";

const docsRoot = "apps/docs/content/docs/en";
export const catalogPage = "apps/docs/src/app/[lang]/docs/components/page.tsx";
const MAX_MDX_DEPTH = 256;
const skippedBlockTypes = new Set([
  "code",
  "mdxjsEsm",
  "mdxFlowExpression",
  "mdxTextExpression",
  "definition",
  "html",
]);
const skippedInlineTypes = new Set([
  "code",
  "mdxjsEsm",
  "mdxFlowExpression",
  "mdxTextExpression",
  "definition",
  "image",
  "imageReference",
  "html",
]);

export async function loadMdxParser(
  packageRequire: NodeJS.Require,
): Promise<MdxParser> {
  const fumadocsRequire = createRequire(packageRequire.resolve("fumadocs-mdx"));
  const load = (name: string) =>
    import(pathToFileURL(fumadocsRequire.resolve(name)).href);
  const config = pathToFileURL(
    packageRequire.resolve("fumadocs-core/source/schema"),
  ).href;
  const [
    { createProcessor },
    { default: remarkGfm },
    { parseDocument },
    { pageSchema },
  ]: [
    {
      createProcessor(options: {
        remarkPlugins: unknown[];
      }): Pick<MdxParser, "parse">;
    },
    { default: unknown },
    Pick<MdxParser, "parseDocument">,
    { pageSchema: MdxParser["frontmatterSchema"] },
  ] = await Promise.all([
    load("@mdx-js/mdx"),
    load("remark-gfm"),
    load("yaml"),
    import(config),
  ]);
  const parser = createProcessor({ remarkPlugins: [remarkGfm] });
  return {
    parse: (source: string) => parser.parse(source),
    parseDocument,
    frontmatterSchema: pageSchema,
  };
}

function frontmatter(
  parseDocument: MdxParser["parseDocument"],
  source: string,
) {
  if (!/^---[ \t]*\r?\n/.test(source)) return { data: {}, body: source };
  const match = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match || match.index !== 0) throw new Error("Unclosed MDX frontmatter");
  const parsed = parseDocument(match[1] ?? "");
  if (parsed.errors.length) throw new Error("Invalid MDX frontmatter");
  const data = parsed.toJS({ maxAliasCount: 0 }) ?? {};
  if (!isFrontmatter(data)) throw new Error("Expected frontmatter mapping");
  const body = match[0].replace(/[^\r\n]/g, "") + source.slice(match[0].length);
  return { data, body };
}

function tabsMatch(node: JsxNode) {
  const items = attributeExpression(attribute(node, "items"));
  if (
    items?.type !== "ArrayExpression" ||
    !items.elements?.every(
      (element) =>
        element?.type === "Literal" && typeof element.value === "string",
    )
  ) {
    return false;
  }
  const labels = items.elements.map((element) => element?.value);
  const values = (node.children ?? [])
    .filter((child): child is JsxNode => isJsx(child) && child.name === "Tab")
    .map((child) => attribute(child, "value"));
  return (
    labels.length > 0 &&
    new Set(labels).size === labels.length &&
    isDeepStrictEqual(labels, values)
  );
}

function walk(
  rootNode: MdxNode,
  callback: (node: MdxNode) => void,
  onDepthExceeded: () => void,
) {
  const stack = [{ node: rootNode, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    const { node, depth } = current;
    if (depth > MAX_MDX_DEPTH) {
      onDepthExceeded?.();
      return false;
    }
    callback(node);
    const children = node.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child) stack.push({ node: child, depth: depth + 1 });
    }
  }
  return true;
}

function checkRelativeTarget(
  file: string,
  url: string | undefined,
  line: number,
  isAsset: boolean,
  read: ReadFile,
  report: Report,
) {
  if (!url || url.startsWith("#") || url.startsWith("?") || url.startsWith("/"))
    return;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return;
  const clean = url.split(/[?#]/, 1)[0];
  if (!clean) return;
  const normalized = posix
    .normalize(posix.join(posix.dirname(file), clean))
    .replace(/\/+$/, "");
  if (normalized !== docsRoot && !normalized.startsWith(`${docsRoot}/`)) {
    report(
      "FAIL",
      file,
      `Local relative link escapes English docs root "${url}" at line ${line}`,
    );
    return;
  }
  let found;
  if (normalized === docsRoot) {
    found = !isAsset && read(`${docsRoot}/index.mdx`) !== null;
  } else if (isAsset || posix.extname(normalized)) {
    found = read(normalized) !== null;
  } else {
    found =
      read(`${normalized}.mdx`) !== null ||
      read(`${normalized}/index.mdx`) !== null ||
      (normalized === `${docsRoot}/components` && read(catalogPage) !== null);
  }
  if (!found)
    report("FAIL", file, `Broken local relative link "${url}" at line ${line}`);
}

function inspectStructure(
  ast: MdxNode,
  file: string,
  read: ReadFile,
  report: Report,
) {
  const definitions = new Map<string, string>();
  let exceeded = false;
  const onExceed = () => {
    exceeded = true;
  };
  walk(
    ast,
    (node) => {
      if (
        node.type === "definition" &&
        node.identifier &&
        node.url !== undefined &&
        !definitions.has(node.identifier)
      ) {
        definitions.set(node.identifier, node.url);
      }
    },
    onExceed,
  );
  if (exceeded) {
    report("FAIL", file, `MDX nesting depth exceeds ${MAX_MDX_DEPTH}`);
    return;
  }
  const invalidTabs: number[] = [];
  walk(
    ast,
    (node) => {
      const line = node.position?.start?.line ?? 1;
      if (isJsx(node)) {
        if (node.name === "Tabs" && !tabsMatch(node)) invalidTabs.push(line);
        const href = attribute(node, "href");
        if (typeof href === "string")
          checkRelativeTarget(file, href, line, false, read, report);
      } else if (node.type === "link" || node.type === "image") {
        checkRelativeTarget(
          file,
          node.url,
          line,
          node.type === "image",
          read,
          report,
        );
      } else if (
        node.type === "linkReference" ||
        node.type === "imageReference"
      ) {
        const url =
          node.identifier === undefined
            ? undefined
            : definitions.get(node.identifier);
        if (url !== undefined)
          checkRelativeTarget(
            file,
            url,
            line,
            node.type === "imageReference",
            read,
            report,
          );
      }
    },
    onExceed,
  );
  if (exceeded)
    report("FAIL", file, `MDX nesting depth exceeds ${MAX_MDX_DEPTH}`);
  if (invalidTabs.length) {
    report(
      "FAIL",
      file,
      `Unmatched Tabs.items and Tab.value at line(s) ${invalidTabs.join(", ")}`,
    );
  }
}

function collectText(rootNode: MdxNode, includeInlineCode: boolean) {
  const parts = [];
  const stack = [rootNode];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || (!includeInlineCode && skippedInlineTypes.has(node.type)))
      continue;
    if (node.type === "inlineCode") {
      parts.push(includeInlineCode ? node.value : " ");
      continue;
    }
    if (node.type === "break") {
      parts.push(" ");
      continue;
    }
    if (node.type === "text") {
      parts.push(node.value);
      continue;
    }
    if (
      !includeInlineCode &&
      node.type === "link" &&
      node.children?.length === 1 &&
      node.children[0]?.type === "text" &&
      node.children[0].value === node.url
    ) {
      parts.push(" ");
      continue;
    }
    const children = node.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child) stack.push(child);
    }
  }
  return parts.join("");
}

function extractBlocks(rootAst: MdxNode, result: Prose) {
  const stack = [rootAst];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || skippedBlockTypes.has(node.type)) continue;
    const line = node.position?.start?.line ?? 1;
    if (node.type === "heading") {
      result.headings.push({
        depth: node.depth ?? 1,
        text: collectText(node, true).trim(),
        line,
      });
      const text = collectText(node, false).trim();
      if (text) result.segments.push({ line, text });
      continue;
    }
    if (node.type === "paragraph" || node.type === "tableCell") {
      const text = collectText(node, false).trim();
      if (text) result.segments.push({ line, text });
      continue;
    }
    if (isJsx(node)) {
      const inlineOnly = (node.children ?? []).filter((child) =>
        [
          "text",
          "emphasis",
          "strong",
          "delete",
          "link",
          "linkReference",
          "inlineCode",
        ].includes(child.type),
      );
      const text = inlineOnly
        .map((child) => collectText(child, false))
        .join("")
        .trim();
      if (text) result.segments.push({ line, text });
    }
    const children = node.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child) stack.push(child);
    }
  }
}

export function auditMdx(
  parser: MdxParser,
  file: string,
  source: string,
  read: ReadFile,
  report: Report,
) {
  let parsed;
  let ast;
  try {
    parsed = frontmatter(parser.parseDocument, source);
    if (!parser.frontmatterSchema.safeParse(parsed.data).success) {
      report("FAIL", file, "Invalid MDX frontmatter schema");
      return null;
    }
    ast = parser.parse(parsed.body);
  } catch (error) {
    if (error instanceof RangeError) {
      report("FAIL", file, "MDX nesting depth exceeded");
      return null;
    }
    report("FAIL", file, `Invalid MDX or frontmatter${diagnosticLine(error)}`);
    return null;
  }
  const title =
    typeof parsed.data.title === "string" ? parsed.data.title.trim() : "";
  const description =
    typeof parsed.data.description === "string"
      ? parsed.data.description.trim()
      : "";
  if (!title) report("FAIL", file, "Empty MDX frontmatter title");
  if (!description) report("FAIL", file, "Empty MDX frontmatter description");
  inspectStructure(ast, file, read, report);
  const extracted: Prose = { title, headings: [], segments: [] };
  extractBlocks(ast, extracted);
  return extracted;
}
