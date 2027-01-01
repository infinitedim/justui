export type Status = "FAIL" | "WARN" | "UNAVAILABLE";

export interface Diagnostic {
  status: Status;
  file: string;
  message: string;
}

export type Report = (status: Status, file: string, message: string) => void;
export type ReadFile = (file: string) => Buffer | null;
export type Exists = (file: string) => boolean;

export interface MdxNode {
  type: string;
  name?: string | null;
  children?: MdxNode[];
  attributes?: MdxAttribute[];
  value?: string;
  url?: string;
  identifier?: string;
  depth?: number;
  lang?: string | null;
  meta?: string | null;
  position?: { start: { line: number } };
}

export interface JsxNode extends MdxNode {
  attributes: MdxAttribute[];
}

export interface MdxAttribute {
  type: string;
  name?: string;
  value:
    | string
    | null
    | {
        value: string;
        data?: { estree?: { body: { expression?: MdxExpression }[] } };
      };
}

export interface MdxExpression {
  type: string;
  name?: string;
  value?: unknown;
  elements?: (MdxExpression | null)[];
  properties?: MdxProperty[];
}

interface MdxProperty {
  type: string;
  kind?: string;
  computed?: boolean;
  shorthand?: boolean;
  method?: boolean;
  key?: MdxExpression;
  value?: MdxExpression;
}

export interface MdxParser {
  parse(source: string): MdxNode;
  parseDocument(source: string): {
    errors: readonly unknown[];
    toJS(options: { maxAliasCount: number }): unknown;
  };
  frontmatterSchema: { safeParse(value: unknown): { success: boolean } };
}

export interface Heading {
  text: string;
  depth: number;
  line: number;
}

export interface Prose {
  title: string;
  headings: Heading[];
  segments: { line: number | string; text: string }[];
}

export function attribute(node: JsxNode, name: string) {
  return node.attributes.find((item) => item.name === name)?.value;
}

export function attributeExpression(value: MdxAttribute["value"] | undefined) {
  return value && typeof value === "object"
    ? value.data?.estree?.body[0]?.expression
    : undefined;
}

export function isJsx(node: MdxNode): node is JsxNode {
  return (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    Array.isArray(node.attributes)
  );
}

export function isFrontmatter(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function diagnosticLine(error: unknown) {
  if (typeof error !== "object" || error === null || !("line" in error))
    return "";
  return typeof error.line === "number" && Number.isInteger(error.line)
    ? ` at line ${error.line}`
    : "";
}
