import type { Report } from "../../../english-writing/scripts/lib/mdx-types.mts";
import type { API } from "typescript/async";
import type {
  Node,
  Expression,
  SourceFile,
  ObjectLiteralExpression,
} from "typescript/ast";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

export type TypeScriptAst = typeof import("typescript/ast");

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const objectField = Symbol("object");
const arrayField = Symbol("array");
type Field = string | typeof objectField | typeof arrayField;
type Fields = Map<string, Field>;

export async function loadTypeScriptParser(packageRequire: NodeJS.Require) {
  const { API }: typeof import("typescript/async") = await import(
    pathToFileURL(packageRequire.resolve("typescript/async")).href
  );
  const ast: TypeScriptAst = await import(
    pathToFileURL(packageRequire.resolve("typescript/ast")).href
  );
  return { api: new API(), ast };
}

export async function withSourceFile<T>(
  api: API,
  file: string,
  text: string,
  read: (source: SourceFile) => T,
) {
  const lease = await api.createSourceFile(file, text);
  try {
    return read(lease.sourceFile);
  } finally {
    await lease.dispose();
  }
}

function visit(node: Node, fn: (node: Node) => void) {
  fn(node);
  node.forEachChild((child) => visit(child, fn));
}

function property(ts: TypeScriptAst, member: Node | undefined) {
  if (
    member &&
    ts.isPropertyAssignment(member) &&
    (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
  ) {
    return member.name.text;
  }
}

function regex(
  node: Node | undefined,
  source: SourceFile,
  shape: RegExp,
  flags = "",
) {
  const literal = node?.getText(source) ?? "";
  const end = literal.lastIndexOf("/");
  const pattern = literal.slice(1, end);
  if (
    !literal.startsWith("/") ||
    !shape.test(pattern) ||
    literal.slice(end + 1) !== flags
  ) {
    throw new Error(`Unsupported regex shape in ${source.fileName}`);
  }
  return new RegExp(pattern, flags);
}

function pathMatcher(
  ts: TypeScriptAst,
  source: SourceFile,
  node: Node,
  pathName: string,
): (path: string) => boolean {
  if (ts.isParenthesizedExpression(node)) {
    return pathMatcher(ts, source, node.expression, pathName);
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.BarBarToken
  ) {
    const left = pathMatcher(ts, source, node.left, pathName);
    const right = pathMatcher(ts, source, node.right, pathName);
    return (path) => left(path) || right(path);
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
    ts.isIdentifier(node.left) &&
    node.left.text === pathName &&
    ts.isStringLiteral(node.right)
  ) {
    const { text } = node.right;
    return (path) => path === text;
  }
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.arguments.length === 1
  ) {
    const { name, expression: target } = node.expression;
    const [argument] = node.arguments;
    if (
      name.text === "startsWith" &&
      ts.isIdentifier(target) &&
      target.text === pathName &&
      argument &&
      ts.isStringLiteral(argument)
    ) {
      const { text } = argument;
      return (path) => path.startsWith(text);
    }
    if (
      name.text === "test" &&
      ts.isRegularExpressionLiteral(target) &&
      argument &&
      ts.isIdentifier(argument) &&
      argument.text === pathName
    ) {
      const pattern = regex(
        target,
        source,
        /^\^(?:[a-z0-9_-]|\\[/.])+(?:\[[a-z-]+\]\+(?:[a-z0-9_-]|\\[/.])*)?\$$/,
      );
      return (path) => pattern.test(path);
    }
  }
  throw new Error(
    "Unsupported allowsChineseUtf8 expression in the canonical test",
  );
}

function charsetRules(api: API, ts: TypeScriptAst, text: string) {
  return withSourceFile(api, "ascii-purity.test.ts", text, (source) => {
    const allow = source.statements
      .filter(ts.isFunctionDeclaration)
      .find((node) => node.name?.text === "allowsChineseUtf8");
    const name = allow?.parameters[0]?.name;
    const statement = allow?.body?.statements[0];
    if (
      !allow?.body ||
      !name ||
      !ts.isIdentifier(name) ||
      !statement ||
      allow.body.statements.length !== 1 ||
      !ts.isReturnStatement(statement) ||
      !statement.expression
    ) {
      throw new Error(
        "Missing or unsupported allowsChineseUtf8 in the canonical test",
      );
    }
    const declarations = source.statements
      .filter(ts.isVariableStatement)
      .flatMap((node) => [...node.declarationList.declarations]);
    const disallowed = declarations.find(
      (node) => node.name.getText(source) === "DISALLOWED_UNICODE",
    );
    return {
      allows: pathMatcher(ts, source, statement.expression, name.text),
      excludes: regex(
        disallowed?.initializer,
        source,
        /^\[(?:\\u[0-9a-fA-F]{4}(?:-\\u[0-9a-fA-F]{4})?)+\]$/,
      ),
    };
  });
}

function placeholderPattern(api: API, ts: TypeScriptAst, text: string) {
  return withSourceFile(api, "format-message.ts", text, (source) => {
    const declaration = source.statements.find(
      (node) =>
        ts.isFunctionDeclaration(node) && node.name?.text === "formatMessage",
    );
    const matches: Node[] = [];
    if (declaration) {
      visit(declaration, (node) => {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === "replace" &&
          node.arguments.length
        ) {
          const [argument] = node.arguments;
          if (argument) matches.push(argument);
        }
      });
    }
    if (matches.length !== 1)
      throw new Error("Missing or ambiguous formatMessage replacement pattern");
    return regex(
      matches[0],
      source,
      /^\\\{\((?:\\w|\[[a-zA-Z0-9_-]+\])\+\)\\\}$/,
      "g",
    );
  });
}

export async function readContracts(
  api: API,
  ts: TypeScriptAst,
  charsetText: string,
  formatterText: string,
) {
  const { allows, excludes } = await charsetRules(api, ts, charsetText);
  const placeholders = await placeholderPattern(api, ts, formatterText);
  const checkEncoding = (
    file: string,
    bytes: Buffer,
    report: Report,
    path: string,
  ) => {
    if (!allows(file)) {
      if (bytes.some((byte) => byte > 127))
        report("FAIL", path, "Contains non-ASCII bytes");
      return;
    }
    let decoded;
    try {
      decoded = utf8.decode(bytes);
    } catch {
      report("FAIL", path, "Contains invalid UTF-8");
      return;
    }
    const bad = excludes.exec(decoded);
    if (bad) {
      const point = (bad[0].codePointAt(0) ?? 0)
        .toString(16)
        .toUpperCase()
        .padStart(4, "0");
      report(
        "FAIL",
        path,
        `Disallowed Unicode U+${point} at offset ${bad.index}`,
      );
    }
  };
  return { api, ts, placeholders, checkEncoding };
}

function unwrap(ts: TypeScriptAst, node: Expression) {
  while (
    node &&
    (ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isParenthesizedExpression(node))
  ) {
    node = node.expression;
  }
  return node;
}

function localeTables(ts: TypeScriptAst, source: SourceFile, primary: string) {
  const tables: Map<string | undefined, ObjectLiteralExpression>[] = [];
  visit(source, (node) => {
    if (!ts.isObjectLiteralExpression(node)) return;
    const objects = new Map<string | undefined, ObjectLiteralExpression>();
    for (const member of node.properties) {
      if (!ts.isPropertyAssignment(member)) continue;
      const value = unwrap(ts, member.initializer);
      if (ts.isObjectLiteralExpression(value))
        objects.set(property(ts, member), value);
    }
    if (objects.has(primary) && objects.has("cn")) {
      const keys = node.properties.map((member) => property(ts, member));
      if (keys.includes(undefined) || new Set(keys).size !== keys.length) {
        throw new Error("Unsupported or duplicate locale property");
      }
      tables.push(objects);
    }
  });
  return tables;
}

function flatten(
  ts: TypeScriptAst,
  node: Expression,
  target: Fields,
  path: (string | number)[] = [],
) {
  const value = unwrap(ts, node);
  const field = JSON.stringify(path);
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
    target.set(field, value.text);
    return;
  }
  if (ts.isArrayLiteralExpression(value)) {
    target.set(field, arrayField);
    value.elements.forEach((element, index) =>
      flatten(ts, element, target, [...path, index]),
    );
    return;
  }
  if (!ts.isObjectLiteralExpression(value))
    throw new Error(`Unsupported dictionary value at ${field}`);
  target.set(field, objectField);
  const used = new Set();
  for (const member of value.properties) {
    if (!ts.isPropertyAssignment(member))
      throw new Error("Unsupported or duplicate dictionary property");
    const key = property(ts, member);
    if (key === undefined || used.has(key))
      throw new Error("Unsupported or duplicate dictionary property");
    used.add(key);
    flatten(ts, member.initializer, target, [...path, key]);
  }
}

export async function auditDictionary(
  { api, ts, placeholders }: WritingContracts,
  file: string,
  text: string,
  partialEnglish: boolean,
  report: Report,
) {
  const { diagnostics } = await api.transpileModule(text, {
    fileName: file,
    reportDiagnostics: true,
  });
  if (diagnostics?.length) {
    report("FAIL", file, "Invalid TypeScript in dictionary");
    return;
  }
  const [from, to] = await withSourceFile(api, file, text, (source) => {
    const tables = localeTables(ts, source, partialEnglish ? "id" : "en");
    if (tables.length !== 1 || !tables[0])
      throw new Error("Expected one supported locale dictionary");
    const table = tables[0];
    const primary = table?.get(partialEnglish ? "id" : "en");
    const chinese = table?.get("cn");
    if (!primary || !chinese)
      throw new Error("Expected one supported locale dictionary");
    const fieldMaps = [primary, chinese].map((node) => {
      const fields: Fields = new Map();
      flatten(ts, node, fields);
      return fields;
    });
    const [from, to] = fieldMaps;
    if (!from || !to) throw new Error("Expected two dictionary field maps");
    return [from, to] as const;
  });

  const tokens = (value: Field | undefined) =>
    typeof value === "string"
      ? (value.match(placeholders) ?? []).sort()
      : value;
  for (const field of new Set([...from.keys(), ...to.keys()])) {
    if (!from.has(field) || !to.has(field)) {
      report(
        "FAIL",
        file,
        `Missing dictionary field ${field} in ${to.has(field) ? "source" : "cn"}`,
      );
    } else if (
      !isDeepStrictEqual(tokens(from.get(field)), tokens(to.get(field)))
    ) {
      report(
        "FAIL",
        file,
        `Changed field shape or placeholder counts at ${field}`,
      );
    }
  }
}

export type WritingContracts = Awaited<ReturnType<typeof readContracts>>;
