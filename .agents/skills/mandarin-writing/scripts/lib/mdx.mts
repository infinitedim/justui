import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  attribute,
  attributeExpression,
  diagnosticLine,
  isFrontmatter,
  isJsx,
} from "../../../english-writing/scripts/lib/mdx-types.mts";
import type {
  JsxNode,
  MdxAttribute,
  MdxNode,
  MdxParser,
  Report,
} from "../../../english-writing/scripts/lib/mdx-types.mts";

type Locale = "en" | "cn";
type Visit = (
  node: MdxNode,
  parents: readonly number[],
) => number | undefined | void;
type JsxProp = [
  name: string | undefined,
  value: MdxAttribute["value"],
  expression?: string,
];

interface Summary {
  frontmatter: string[];
  fixedMeta: Record<string, unknown>;
  headings: (number | undefined)[];
  links: [string, string][];
  anchors: string[];
  fences: [MdxNode["lang"], MdxNode["meta"], MdxNode["value"]][];
  jsx: [readonly number[], ReturnType<typeof jsxShape>][];
  inline: (string | undefined)[];
  embedded: [string, string][];
  codeCells: (string | undefined | null)[][];
  invalidTabs: number[];
  invalidLocalizedProps: string[];
}

export async function loadMdxParser(
  packageRequire: NodeJS.Require,
): Promise<MdxParser> {
  const fumadocsRequire = createRequire(packageRequire.resolve("fumadocs-mdx"));
  const load = (name: string) =>
    import(pathToFileURL(fumadocsRequire.resolve(name)).href);
  const schema = pathToFileURL(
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
    import(schema),
  ]);
  const parser = createProcessor({ remarkPlugins: [remarkGfm] });
  return {
    parse: (source) => parser.parse(source),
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

function walk(node: MdxNode, callback: Visit, parents: readonly number[] = []) {
  const index = callback(node, parents);
  const ancestors = index === undefined ? parents : [...parents, index];
  for (const child of node.children ?? []) walk(child, callback, ancestors);
}

function tabsMatch(node: JsxNode) {
  const items = attributeExpression(attribute(node, "items"));
  if (
    items?.type !== "ArrayExpression" ||
    !items.elements ||
    !items.elements.every(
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

function translatedAttr(node: JsxNode, attr: MdxAttribute) {
  return (
    (node.name === "Callout" &&
      attr.name === "title" &&
      typeof attr.value === "string") ||
    (node.name === "Tabs" && attr.name === "items") ||
    (node.name === "Tab" &&
      attr.name === "value" &&
      typeof attr.value === "string") ||
    (node.name === "ComponentPlayground" && attr.name === "lang")
  );
}

const colorLabelKeys = new Set(["role", "light", "dark", "contrast", "noRule"]);

function validColorLabels(attr: MdxAttribute | undefined) {
  const expression = attributeExpression(attr?.value);
  if (
    expression?.type !== "ObjectExpression" ||
    expression.properties?.length !== colorLabelKeys.size
  ) {
    return false;
  }
  const keys = new Set<string>();
  for (const property of expression.properties) {
    if (
      property.type !== "Property" ||
      property.kind !== "init" ||
      property.computed ||
      property.shorthand ||
      property.method
    )
      return false;
    const key =
      property.key?.type === "Identifier"
        ? property.key.name
        : property.key?.value;
    const value = property.value?.value;
    if (
      typeof key !== "string" ||
      !colorLabelKeys.has(key) ||
      keys.has(key) ||
      property.value?.type !== "Literal" ||
      typeof value !== "string" ||
      !value.trim()
    )
      return false;
    keys.add(key);
  }
  return true;
}

function localizedPropError(node: JsxNode, locale: Locale) {
  const hasSpread = node.attributes.some(
    (attr) => attr.type === "mdxJsxExpressionAttribute",
  );
  if (node.name === "ComponentPlayground") {
    const langs = node.attributes.filter((attr) => attr.name === "lang");
    if (hasSpread || langs.length !== 1 || langs[0]?.value !== locale) {
      return `Invalid ComponentPlayground locale: expected lang="${locale}"`;
    }
  }
  if (node.name === "ColorRoleTable") {
    const labels = node.attributes.filter((attr) => attr.name === "labels");
    // English may use the component defaults. Translated tables need all five literal labels.
    const usesDefaults = locale === "en" && labels.length === 0;
    const hasLabels = labels.length === 1 && validColorLabels(labels[0]);
    if (hasSpread || (!usesDefaults && !hasLabels)) {
      return "Invalid ColorRoleTable labels: expected five nonempty literal strings";
    }
  }
}

function jsxShape(node: JsxNode): [JsxNode["name"], JsxProp[]] {
  // Label objects are checked separately from JSX structure because English can use defaults.
  const attrs = node.attributes.filter(
    (attr) => node.name !== "ColorRoleTable" || attr.name !== "labels",
  );
  const props = attrs.map((attr): JsxProp => {
    if (translatedAttr(node, attr)) return [attr.name, "localized"];
    if (attr.type === "mdxJsxExpressionAttribute")
      return ["spread", attr.value];
    if (attr.value && typeof attr.value === "object")
      return [attr.name, "expression", attr.value.value];
    return [attr.name, attr.value];
  });
  const names = new Set(attrs.map(({ name }) => name));
  const literalProps = attrs.every(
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

function recordLink(result: Summary, type: string, url: string) {
  const target = url.replace(
    /^\/(?:en|cn)(?=$|\/(?!\/)|[#?])/,
    (match: string, _offset: number, whole: string) =>
      whole[match.length] === "/" ? "" : "/",
  );
  const hash = target.indexOf("#");
  const local = !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target);
  result.links.push([
    type,
    local && hash >= 0 ? target.slice(0, hash) : target,
  ]);
  if (local && hash >= 0) result.anchors.push(target);
}

function summarize(parser: MdxParser, source: string, locale: Locale) {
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
  });
  const result: Summary = {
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
    embedded: [],
    codeCells: [],
    invalidTabs: [],
    invalidLocalizedProps: [],
  };
  const collect: Visit = (node, parents) => {
    if (isJsx(node)) {
      const index = result.jsx.push([parents, jsxShape(node)]) - 1;
      const invalidTabs = node.name === "Tabs" && !tabsMatch(node);
      const error = localizedPropError(node, locale);
      if (invalidTabs || error) {
        const line = node.position?.start.line;
        if (line === undefined) throw new Error("Missing MDX JSX position");
        if (invalidTabs) result.invalidTabs.push(line);
        if (error)
          result.invalidLocalizedProps.push(`${error} at line ${line}`);
      }
      return index;
    } else if (
      (node.type === "link" || node.type === "image") &&
      node.url !== undefined
    ) {
      recordLink(result, node.type, node.url);
    } else if (
      (node.type === "linkReference" || node.type === "imageReference") &&
      node.identifier !== undefined
    ) {
      const url = definitions.get(node.identifier);
      if (url !== undefined)
        recordLink(result, node.type.replace("Reference", ""), url);
    } else if (node.type === "heading") result.headings.push(node.depth);
    else if (node.type === "inlineCode") result.inline.push(node.value);
    else if (node.type === "code")
      result.fences.push([node.lang, node.meta, node.value]);
    else if (node.type === "tableRow") {
      result.codeCells.push(
        (node.children ?? []).map((cell) => {
          const children = cell.children ?? [];
          const [child] = children;
          return children.length === 1 && child?.type === "inlineCode"
            ? child.value
            : null;
        }),
      );
    } else if (
      ["mdxjsEsm", "mdxFlowExpression", "mdxTextExpression"].includes(node.type)
    ) {
      result.embedded.push([node.type, node.value?.trim() ?? ""]);
    }
  };
  walk(ast, collect);
  result.inline.sort();
  return result;
}

function parsePage(
  parser: MdxParser,
  source: string,
  file: string,
  locale: Locale,
  report: Report,
) {
  try {
    return summarize(parser, source, locale);
  } catch (error) {
    report("FAIL", file, `Invalid MDX or frontmatter${diagnosticLine(error)}`);
    return null;
  }
}

export function auditMdx(
  parser: MdxParser,
  file: string,
  en: string,
  cn: string,
  report: Report,
) {
  const sourceFile = file.replace("/content/docs/cn/", "/content/docs/en/");
  const from = parsePage(parser, en, sourceFile, "en", report);
  const to = parsePage(parser, cn, file, "cn", report);
  if (!from || !to) return;
  for (const [side, path] of [
    [from, sourceFile],
    [to, file],
  ] as const) {
    if (side.invalidTabs.length)
      report(
        "FAIL",
        path,
        `Unmatched Tabs.items and Tab.value at line(s) ${side.invalidTabs.join(", ")}`,
      );
    for (const error of side.invalidLocalizedProps) report("FAIL", path, error);
  }
  for (const key of [
    "frontmatter",
    "fixedMeta",
    "headings",
    "links",
    "fences",
    "jsx",
    "embedded",
    "codeCells",
  ] as const) {
    if (!isDeepStrictEqual(from[key], to[key]))
      report("FAIL", file, `Changed MDX ${key}`);
  }
  for (const key of ["inline", "anchors"] as const) {
    if (!isDeepStrictEqual(from[key], to[key]))
      report("WARN", file, `Review MDX ${key} differences`);
  }
}
