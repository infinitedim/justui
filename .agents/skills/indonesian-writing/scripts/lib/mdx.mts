import { posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { auditPageProse } from "./prose.mts";
import {
  attribute,
  attributeExpression,
  diagnosticLine,
  isFrontmatter,
  isJsx,
} from "../../../english-writing/scripts/lib/mdx-types.mts";
import type {
  Exists,
  JsxNode,
  MdxAttribute,
  MdxNode,
  MdxParser,
  Prose,
  Report,
} from "../../../english-writing/scripts/lib/mdx-types.mts";

type LinkType = "image" | "link";
interface Destination {
  type: LinkType;
  url: string;
  line: number;
}

interface MdxSummary {
  frontmatter: string[];
  fixedMeta: Record<string, unknown>;
  headings: (number | undefined)[];
  links: [LinkType, string][];
  anchors: string[];
  fences: [number[], MdxNode["lang"], MdxNode["meta"], MdxNode["value"]][];
  jsx: [number[], ReturnType<typeof jsxShape>][];
  inline: string[];
  commands: string[];
  embedded: [string, string][];
  codeCells: (string | null | undefined)[][];
  invalidTabs: number[];
  destinations: Destination[];
  prose: Prose;
}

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

function frontmatter(
  parseDocument: MdxParser["parseDocument"],
  source: string,
): { data: Record<string, unknown>; body: string } {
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

function walk(
  root: MdxNode,
  callback: (node: MdxNode, ancestors: number[]) => number | undefined,
) {
  const stack: { node: MdxNode; ancestors: number[]; depth: number }[] = [
    { node: root, ancestors: [], depth: 0 },
  ];
  let entry;
  while ((entry = stack.pop()) !== undefined) {
    const { node, ancestors, depth } = entry;
    if (depth > MAX_MDX_DEPTH)
      throw new RangeError("MDX nesting depth exceeded");
    const index = callback(node, ancestors);
    const parents = index === undefined ? ancestors : [...ancestors, index];
    const children = node.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child)
        stack.push({ node: child, ancestors: parents, depth: depth + 1 });
    }
  }
}

function tabsMatch(node: JsxNode) {
  const items = attributeExpression(attribute(node, "items"));
  const elements = items?.elements;
  if (
    items?.type !== "ArrayExpression" ||
    !elements ||
    !elements.every(
      (element) =>
        element?.type === "Literal" && typeof element.value === "string",
    )
  ) {
    return false;
  }
  const labels = elements.map((element) => element?.value);
  const values = (node.children ?? [])
    .filter((child): child is JsxNode => isJsx(child) && child.name === "Tab")
    .map((child) => attribute(child, "value"));
  return (
    labels.length > 0 &&
    new Set(labels).size === labels.length &&
    isDeepStrictEqual(labels, values)
  );
}

function translatedAttr(node: JsxNode, attr: MdxAttribute) {
  return (
    (node.name === "Callout" &&
      attr.name === "title" &&
      typeof attr.value === "string") ||
    (node.name === "Tabs" && attr.name === "items") ||
    (node.name === "Tab" &&
      attr.name === "value" &&
      typeof attr.value === "string")
  );
}

function jsxShape(node: JsxNode) {
  const props = node.attributes.map(
    (attr): [string | undefined, MdxAttribute["value"], string?] => {
      if (translatedAttr(node, attr)) return [attr.name, "localized"];
      if (attr.type === "mdxJsxExpressionAttribute")
        return ["spread", attr.value];
      if (attr.value && typeof attr.value === "object")
        return [attr.name, "expression", attr.value.value];
      if (attr.name === "href" && typeof attr.value === "string")
        return [attr.name, "link"];
      return [attr.name, attr.value];
    },
  );
  const names = new Set(node.attributes.map(({ name }) => name));
  const literalProps = node.attributes.every(
    ({ type, value }) =>
      type === "mdxJsxAttribute" &&
      (value === null || typeof value === "string"),
  );
  if (literalProps && names.size === props.length) {
    props.sort(([left], [right]) =>
      (left ?? "").localeCompare(right ?? "", "en"),
    );
  }
  return [node.name, props];
}

function normalizedRoute(url: string) {
  return url.replace(
    /^\/(?:en|id)(?=$|\/(?!\/)|[#?])/,
    (match: string, _offset: number, whole: string) =>
      whole[match.length] === "/" ? "" : "/",
  );
}

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function recordLink(
  result: MdxSummary,
  type: LinkType,
  url: string,
  node: MdxNode,
) {
  const target = normalizedRoute(url);
  const hash = target.indexOf("#");
  const localAnchor = !external.test(target) && hash >= 0;
  result.links.push([type, localAnchor ? target.slice(0, hash) : target]);
  result.destinations.push({
    type,
    url,
    line: node.position?.start?.line ?? 1,
  });
  if (localAnchor) result.anchors.push(target);
}

function relativeLinkExists(
  root: string,
  path: string,
  type: LinkType,
  exists: Exists,
) {
  if (path === root) return type !== "image" && exists(`${root}/index.mdx`);
  if (type === "image" || posix.extname(path)) return exists(path);
  return exists(`${path}.mdx`) || exists(`${path}/index.mdx`);
}

function auditAbsoluteDocsLink(
  { type, url, line }: Destination,
  file: string,
  exists: Exists,
  report: Report,
) {
  if (type === "image") return;
  const match = /^\/(?:(en|id)\/)?docs(?:\/([^?#]*))?(?:[?#]|$)/.exec(url);
  if (!match) return;
  // The unprefixed docs redirect targets the default English locale.
  const [, locale = "en", rawSlug = ""] = match;
  const slug = rawSlug.replace(/\/+$/, "") || "introduction";
  if (slug === "components" && exists(catalogPage)) return;
  const root = `apps/docs/content/docs/${locale}`;
  const path = posix.normalize(posix.join(root, slug));
  if (
    !path.startsWith(`${root}/`) ||
    !relativeLinkExists(root, path, type, exists)
  ) {
    report("FAIL", file, `Broken locale docs link at line ${line}`);
  }
}

function auditLocalLinks(
  result: MdxSummary,
  file: string,
  exists: Exists,
  report: Report,
) {
  const root = file.split("/").slice(0, 5).join("/");
  for (const link of result.destinations) {
    const { type, url, line } = link;
    if (!url || /^[#?]/.test(url) || external.test(url)) continue;
    if (url.startsWith("/")) {
      auditAbsoluteDocsLink(link, file, exists, report);
      continue;
    }
    const clean = url.split(/[?#]/, 1)[0] ?? "";
    const path = posix
      .normalize(posix.join(posix.dirname(file), clean))
      .replace(/\/+$/, "");
    if (path !== root && !path.startsWith(`${root}/`)) {
      report(
        "FAIL",
        file,
        `Local relative link escapes locale docs root at line ${line}`,
      );
    } else if (!relativeLinkExists(root, path, type, exists)) {
      report("FAIL", file, `Broken local relative link at line ${line}`);
    }
  }
}

function summarize(
  parser: MdxParser,
  source: string,
  file: string,
  report: Report,
): MdxSummary {
  const { data, body } = frontmatter(parser.parseDocument, source);
  if (!parser.frontmatterSchema.safeParse(data).success)
    throw new Error("Invalid MDX frontmatter schema");
  const ast = parser.parse(body);
  const definitions = new Map<string, string>();
  walk(ast, (node) => {
    if (
      node.type === "definition" &&
      node.identifier !== undefined &&
      node.url !== undefined &&
      !definitions.has(node.identifier)
    ) {
      definitions.set(node.identifier, node.url);
    }
    return undefined;
  });
  const title = typeof data.title === "string" ? data.title : "";
  const description =
    typeof data.description === "string" ? data.description : "";
  const result: MdxSummary = {
    frontmatter: Object.keys(data).sort(),
    fixedMeta: Object.fromEntries(
      Object.entries(data).filter(
        ([key]) => key !== "title" && key !== "description",
      ),
    ),
    headings: [],
    links: [],
    anchors: [],
    fences: [],
    jsx: [],
    inline: [],
    commands: [],
    embedded: [],
    codeCells: [],
    invalidTabs: [],
    destinations: [],
    prose: { title, headings: [], segments: [] },
  };
  if (!title.trim()) report("FAIL", file, "Empty MDX frontmatter title");
  if (!description.trim())
    report("FAIL", file, "Empty MDX frontmatter description");
  if (description)
    result.prose.segments.push({
      line: "frontmatter description",
      text: description,
    });
  if (title)
    result.prose.segments.push({ line: "frontmatter title", text: title });
  const collect = (node: MdxNode, parents: number[]) => {
    if (isJsx(node)) {
      const index = result.jsx.push([parents, jsxShape(node)]) - 1;
      if (node.name === "Tabs" && !tabsMatch(node)) {
        result.invalidTabs.push(node.position?.start.line ?? 1);
      }
      const href = attribute(node, "href");
      if (typeof href === "string") recordLink(result, "link", href, node);
      const calloutTitle =
        node.name === "Callout" ? attribute(node, "title") : undefined;
      if (typeof calloutTitle === "string") {
        result.prose.segments.push({
          line: node.position?.start?.line ?? 1,
          text: calloutTitle,
        });
      }
      return index;
    } else if (
      (node.type === "link" || node.type === "image") &&
      node.url !== undefined
    ) {
      recordLink(result, node.type, node.url, node);
    } else if (
      (node.type === "linkReference" || node.type === "imageReference") &&
      node.identifier !== undefined
    ) {
      const url = definitions.get(node.identifier);
      if (url !== undefined) {
        recordLink(
          result,
          node.type === "linkReference" ? "link" : "image",
          url,
          node,
        );
      }
    } else if (node.type === "heading") result.headings.push(node.depth);
    else if (node.type === "inlineCode" && node.value !== undefined) {
      const target = /^justui[ \t]+\S/.test(node.value)
        ? result.commands
        : result.inline;
      target.push(node.value);
    } else if (node.type === "code")
      result.fences.push([parents, node.lang, node.meta, node.value]);
    else if (node.type === "tableRow") {
      result.codeCells.push(
        (node.children ?? []).map((cell) =>
          cell.children?.length === 1 && cell.children[0]?.type === "inlineCode"
            ? cell.children[0].value
            : null,
        ),
      );
    } else if (
      ["mdxjsEsm", "mdxFlowExpression", "mdxTextExpression"].includes(
        node.type,
      ) &&
      node.value !== undefined
    ) {
      result.embedded.push([node.type, node.value.trim()]);
    }
  };
  walk(ast, collect);
  extractBlocks(ast, result.prose);
  result.inline.sort();
  result.commands.sort();
  return result;
}

function parsePage(
  parser: MdxParser,
  source: string,
  file: string,
  report: Report,
) {
  try {
    return summarize(parser, source, file, report);
  } catch (error) {
    if (error instanceof RangeError) {
      report("FAIL", file, "MDX nesting depth exceeded");
      return null;
    }
    const line = diagnosticLine(error);
    report("FAIL", file, `Invalid MDX or frontmatter${line}`);
    return null;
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
      parts.push(includeInlineCode ? (node.value ?? "") : " ");
      continue;
    }
    if (node.type === "break") {
      parts.push(" ");
      continue;
    }
    if (node.type === "text") {
      parts.push(node.value ?? "");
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
        depth: node.depth ?? 0,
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
  enFile: string,
  idFile: string,
  en: string,
  id: string,
  exists: Exists,
  report: Report,
) {
  if (/\bAnda\b/i.test(id)) {
    report(
      "FAIL",
      idFile,
      'Use "kamu" when addressing the reader in JustUI id MDX',
    );
  }
  const source = parsePage(parser, en, enFile, report);
  const target = parsePage(parser, id, idFile, report);
  if (!source || !target) return;
  for (const [page, file] of [
    [source, enFile],
    [target, idFile],
  ] as const) {
    if (page.invalidTabs.length) {
      report(
        "FAIL",
        file,
        `Unmatched Tabs.items and Tab.value at line(s) ${page.invalidTabs.join(", ")}`,
      );
    }
    auditLocalLinks(page, file, exists, report);
  }
  for (const key of [
    "frontmatter",
    "fixedMeta",
    "headings",
    "links",
    "fences",
    "commands",
    "jsx",
    "embedded",
    "codeCells",
  ] as const) {
    if (!isDeepStrictEqual(source[key], target[key]))
      report("FAIL", idFile, `Changed MDX ${key}`);
  }
  for (const key of ["inline", "anchors"] as const) {
    if (!isDeepStrictEqual(source[key], target[key]))
      report("WARN", idFile, `Review MDX ${key} differences`);
  }
  auditPageProse(idFile, target.prose, report);
}
