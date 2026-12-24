import { isDeepStrictEqual } from "node:util";

import { withSourceFile } from "../../../mandarin-writing/scripts/lib/contracts.mjs";
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const objectField = Symbol("object");
const arrayField = Symbol("array");

const MAX_AST_DEPTH = 256;
const ALLOWED_AUTONYM_FILE = /^apps\/docs\/src\/lib\/(?:constants\/)?site-translations\.ts$/;
const ALLOWED_AUTONYM_FIELD = '["localeNames","cn"]';

function visit(rootNode, fn) {
  const stack = [rootNode];
  while (stack.length > 0) {
    const node = stack.pop();
    fn(node);
    const children = [];
    node.forEachChild((child) => {
      children.push(child);
    });
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
}

function property(ts, member) {
  if (
    ts.isPropertyAssignment(member) &&
    (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
  ) {
    return member.name.text;
  }
}

function regex(node, source, shape, flags = "") {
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

function pathMatcher(ts, source, node, pathName, depth = 0) {
  if (depth > MAX_AST_DEPTH) {
    throw new Error(
      "Unsupported allowsChineseUtf8 expression depth in canonical test",
    );
  }
  if (ts.isParenthesizedExpression(node)) {
    return pathMatcher(ts, source, node.expression, pathName, depth + 1);
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.BarBarToken
  ) {
    const left = pathMatcher(ts, source, node.left, pathName, depth + 1);
    const right = pathMatcher(ts, source, node.right, pathName, depth + 1);
    return (path) => left(path) || right(path);
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
    ts.isIdentifier(node.left) &&
    node.left.text === pathName &&
    ts.isStringLiteral(node.right)
  ) {
    return (path) => path === node.right.text;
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
      ts.isStringLiteral(argument)
    ) {
      return (path) => path.startsWith(argument.text);
    }
    if (
      name.text === "test" &&
      ts.isRegularExpressionLiteral(target) &&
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

function charsetRules(ts, source) {
  const allow = source.statements.find(
    (node) =>
      ts.isFunctionDeclaration(node) && node.name?.text === "allowsChineseUtf8",
  );
  const name = allow?.parameters[0]?.name;
  const statement = allow?.body?.statements[0];
  if (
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
}

function placeholderPattern(ts, source) {
  const declaration = source.statements.find(
    (node) =>
      ts.isFunctionDeclaration(node) && node.name?.text === "formatMessage",
  );
  const matches = [];
  if (declaration) {
    visit(declaration, (node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "replace" &&
        node.arguments.length
      ) {
        matches.push(node.arguments[0]);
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
}

export async function readContracts(api, ts, charsetText, formatterText) {
  const { allows, excludes } = await withSourceFile(
    api, "ascii-purity.test.ts", charsetText, (source) => charsetRules(ts, source),
  );
  const placeholders = await withSourceFile(
    api, "format-message.ts", formatterText, (source) => placeholderPattern(ts, source),
  );
  const checkEncoding = (file, bytes, report, path) => {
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
      const point = bad[0]
        .codePointAt(0)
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

function unwrap(ts, node) {
  let depth = 0;
  while (
    node &&
    (ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isParenthesizedExpression(node))
  ) {
    if (++depth > MAX_AST_DEPTH) throw new RangeError("Dictionary nesting depth exceeded");
    node = node.expression;
  }
  return node;
}

function localeTables(ts, source) {
  const tables = [];
  visit(source, (node) => {
    if (!ts.isObjectLiteralExpression(node)) return;
    const objects = new Map(
      node.properties
        .filter((member) => ts.isPropertyAssignment(member))
        .map((member) => [property(ts, member), unwrap(ts, member.initializer)])
        .filter(([, initializer]) => ts.isObjectLiteralExpression(initializer)),
    );
    if (objects.has("en") && (objects.has("id") || objects.has("cn"))) {
      const keys = node.properties.map((member) => property(ts, member));
      if (keys.includes(undefined) || new Set(keys).size !== keys.length) {
        throw new Error("Unsupported or duplicate locale property");
      }
      tables.push(objects);
    }
  });
  return tables;
}

function flatten(ts, rootNode, target, file, report) {
  const stack = [{ node: rootNode, path: [], depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current.depth > MAX_AST_DEPTH) {
      report(
        "FAIL",
        file,
        `Dictionary AST nesting depth exceeds ${MAX_AST_DEPTH}`,
      );
      return false;
    }
    const value = unwrap(ts, current.node);
    const field = JSON.stringify(current.path);
    if (
      ts.isStringLiteral(value) ||
      ts.isNoSubstitutionTemplateLiteral(value)
    ) {
      target.set(field, value.text);
      continue;
    }
    if (ts.isArrayLiteralExpression(value)) {
      target.set(field, arrayField);
      for (let i = value.elements.length - 1; i >= 0; i--) {
        stack.push({
          node: value.elements[i],
          path: [...current.path, i],
          depth: current.depth + 1,
        });
      }
      continue;
    }
    if (!ts.isObjectLiteralExpression(value))
      throw new Error(`Unsupported dictionary value at ${field}`);
    target.set(field, objectField);
    const used = new Set();
    for (let i = value.properties.length - 1; i >= 0; i--) {
      const member = value.properties[i];
      const key = property(ts, member);
      if (key === undefined || used.has(key))
        throw new Error("Unsupported or duplicate dictionary property");
      used.add(key);
      stack.push({
        node: member.initializer,
        path: [...current.path, key],
        depth: current.depth + 1,
      });
    }
  }
  return true;
}

function comparePeer(
  enFields,
  peerFields,
  sibling,
  placeholders,
  partialEnglish,
  file,
  report,
) {
  const tokens = (value) =>
    typeof value === "string"
      ? (value.match(placeholders) ?? []).sort()
      : value;
  for (const field of new Set([...enFields.keys(), ...peerFields.keys()])) {
    if (!enFields.has(field)) {
      if (!partialEnglish)
        report(
          "FAIL",
          file,
          `Missing dictionary field ${field} in en (present in ${sibling})`,
        );
    } else if (!peerFields.has(field)) {
      report("FAIL", file, `Missing dictionary field ${field} in ${sibling}`);
    } else if (
      !isDeepStrictEqual(
        tokens(enFields.get(field)),
        tokens(peerFields.get(field)),
      )
    ) {
      report(
        "FAIL",
        file,
        `Changed field shape or placeholder counts at ${field} between en and ${sibling}`,
      );
    }
  }
}

export async function auditDictionary(
  { api, ts, placeholders },
  file,
  text,
  partialEnglish,
  report,
) {
  try {
    const { diagnostics } = await api.transpileModule(text, { fileName: file, reportDiagnostics: true });
    if (diagnostics?.length) {
      report("FAIL", file, "Invalid TypeScript in dictionary");
      return [];
    }
    return await withSourceFile(api, file, text, (source) =>
      auditDictionarySource(ts, source, placeholders, file, partialEnglish, report));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    report("FAIL", file, "Dictionary nesting depth exceeded");
    return [];
  }
}

function auditDictionarySource(ts, source, placeholders, file, partialEnglish, report) {
  const tables = localeTables(ts, source);
  if (tables.length !== 1)
    throw new Error("Expected one supported locale dictionary");
  const table = tables[0];
  const enFields = new Map();
  if (!flatten(ts, table.get("en"), enFields, file, report)) return [];
  for (const sibling of ["id", "cn"]) {
    if (!table.has(sibling)) continue;
    const peerFields = new Map();
    if (!flatten(ts, table.get(sibling), peerFields, file, report)) return [];
    comparePeer(
      enFields,
      peerFields,
      sibling,
      placeholders,
      partialEnglish,
      file,
      report,
    );
  }
  const entries = [];
  for (const [field, value] of enFields.entries()) {
    if (typeof value !== "string") continue;
    if (
      /\P{ASCII}/u.test(value) &&
      !(ALLOWED_AUTONYM_FILE.test(file) && field === ALLOWED_AUTONYM_FIELD)
    ) {
      report(
        "FAIL",
        file,
        `Non-ASCII character in en dictionary field ${field}`,
      );
    }
    entries.push({ field, text: value });
  }
  return entries;
}
