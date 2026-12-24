import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const objectField = Symbol('object');
const arrayField = Symbol('array');

export async function loadTypeScriptParser(packageRequire) {
  const { API } = await import(pathToFileURL(packageRequire.resolve('typescript/async')).href);
  const ast = await import(pathToFileURL(packageRequire.resolve('typescript/ast')).href);
  return { api: new API(), ast };
}

export async function withSourceFile(api, file, text, read) {
  const lease = await api.createSourceFile(file, text);
  try {
    return read(lease.sourceFile);
  } finally {
    await lease.dispose();
  }
}

function visit(node, fn) {
  fn(node);
  node.forEachChild((child) => visit(child, fn));
}

function property(ts, member) {
  if (ts.isPropertyAssignment(member) &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) {
    return member.name.text;
  }
}

function regex(node, source, shape, flags = '') {
  const literal = node?.getText(source) ?? '';
  const end = literal.lastIndexOf('/');
  const pattern = literal.slice(1, end);
  if (!literal.startsWith('/') || !shape.test(pattern) || literal.slice(end + 1) !== flags) {
    throw new Error(`Unsupported regex shape in ${source.fileName}`);
  }
  return new RegExp(pattern, flags);
}

function pathMatcher(ts, source, node, pathName) {
  if (ts.isParenthesizedExpression(node)) {
    return pathMatcher(ts, source, node.expression, pathName);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
    const left = pathMatcher(ts, source, node.left, pathName);
    const right = pathMatcher(ts, source, node.right, pathName);
    return (path) => left(path) || right(path);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
      ts.isIdentifier(node.left) && node.left.text === pathName && ts.isStringLiteral(node.right)) {
    const { text } = node.right;
    return (path) => path === text;
  }
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.arguments.length === 1) {
    const { name, expression: target } = node.expression;
    const [argument] = node.arguments;
    if (name.text === 'startsWith' && ts.isIdentifier(target) && target.text === pathName && ts.isStringLiteral(argument)) {
      const { text } = argument;
      return (path) => path.startsWith(text);
    }
    if (name.text === 'test' && ts.isRegularExpressionLiteral(target) && ts.isIdentifier(argument) && argument.text === pathName) {
      const pattern = regex(target, source, /^\^(?:[a-z0-9_-]|\\[/.])+(?:\[[a-z-]+\]\+(?:[a-z0-9_-]|\\[/.])*)?\$$/);
      return (path) => pattern.test(path);
    }
  }
  throw new Error('Unsupported allowsChineseUtf8 expression in the canonical test');
}

function charsetRules(api, ts, text) {
  return withSourceFile(api, 'ascii-purity.test.ts', text, (source) => {
    const allow = source.statements.find((node) =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'allowsChineseUtf8');
    const name = allow?.parameters[0]?.name;
    const statement = allow?.body?.statements[0];
    if (!name || !ts.isIdentifier(name) || !statement || allow.body.statements.length !== 1 ||
        !ts.isReturnStatement(statement) || !statement.expression) {
      throw new Error('Missing or unsupported allowsChineseUtf8 in the canonical test');
    }
    const declarations = source.statements.filter(ts.isVariableStatement)
      .flatMap((node) => [...node.declarationList.declarations]);
    const disallowed = declarations.find((node) => node.name.getText(source) === 'DISALLOWED_UNICODE');
    return {
      allows: pathMatcher(ts, source, statement.expression, name.text),
      excludes: regex(disallowed?.initializer, source, /^\[(?:\\u[0-9a-fA-F]{4}(?:-\\u[0-9a-fA-F]{4})?)+\]$/),
    };
  });
}

function placeholderPattern(api, ts, text) {
  return withSourceFile(api, 'format-message.ts', text, (source) => {
    const declaration = source.statements.find((node) =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'formatMessage');
    const matches = [];
    if (declaration) {
      visit(declaration, (node) => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === 'replace' && node.arguments.length) {
          matches.push(node.arguments[0]);
        }
      });
    }
    if (matches.length !== 1) throw new Error('Missing or ambiguous formatMessage replacement pattern');
    return regex(matches[0], source, /^\\\{\((?:\\w|\[[a-zA-Z0-9_-]+\])\+\)\\\}$/, 'g');
  });
}

export async function readContracts(api, ts, charsetText, formatterText) {
  const { allows, excludes } = await charsetRules(api, ts, charsetText);
  const placeholders = await placeholderPattern(api, ts, formatterText);
  const checkEncoding = (file, bytes, report, path) => {
    if (!allows(file)) {
      if (bytes.some((byte) => byte > 127)) report('FAIL', path, 'Contains non-ASCII bytes');
      return;
    }
    let decoded;
    try {
      decoded = utf8.decode(bytes);
    } catch {
      report('FAIL', path, 'Contains invalid UTF-8');
      return;
    }
    const bad = excludes.exec(decoded);
    if (bad) {
      const point = bad[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
      report('FAIL', path, `Disallowed Unicode U+${point} at offset ${bad.index}`);
    }
  };
  return { api, ts, placeholders, checkEncoding };
}

function unwrap(ts, node) {
  while (
    node &&
    (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node))
  ) {
    node = node.expression;
  }
  return node;
}

function localeTables(ts, source, primary) {
  const tables = [];
  visit(source, (node) => {
    if (!ts.isObjectLiteralExpression(node)) return;
    const objects = new Map(node.properties
      .filter((member) => ts.isPropertyAssignment(member))
      .map((member) => [property(ts, member), unwrap(ts, member.initializer)])
      .filter(([, initializer]) => ts.isObjectLiteralExpression(initializer)));
    if (objects.has(primary) && objects.has('cn')) {
      const keys = node.properties.map((member) => property(ts, member));
      if (keys.includes(undefined) || new Set(keys).size !== keys.length) {
        throw new Error('Unsupported or duplicate locale property');
      }
      tables.push([objects.get(primary), objects.get('cn')]);
    }
  });
  return tables;
}

function flatten(ts, node, target, path = []) {
  const value = unwrap(ts, node);
  const field = JSON.stringify(path);
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
    target.set(field, value.text);
    return;
  }
  if (ts.isArrayLiteralExpression(value)) {
    target.set(field, arrayField);
    value.elements.forEach((element, index) => flatten(ts, element, target, [...path, index]));
    return;
  }
  if (!ts.isObjectLiteralExpression(value)) throw new Error(`Unsupported dictionary value at ${field}`);
  target.set(field, objectField);
  const used = new Set();
  for (const member of value.properties) {
    const key = property(ts, member);
    if (key === undefined || used.has(key)) throw new Error('Unsupported or duplicate dictionary property');
    used.add(key);
    flatten(ts, member.initializer, target, [...path, key]);
  }
}

export async function auditDictionary({ api, ts, placeholders }, file, text, partialEnglish, report) {
  const { diagnostics } = await api.transpileModule(text, { fileName: file, reportDiagnostics: true });
  if (diagnostics?.length) {
    report('FAIL', file, 'Invalid TypeScript in dictionary');
    return;
  }
  const [from, to] = await withSourceFile(api, file, text, (source) => {
    const tables = localeTables(ts, source, partialEnglish ? 'id' : 'en');
    if (tables.length !== 1) throw new Error('Expected one supported locale dictionary');
    return tables[0].map((node) => {
      const fields = new Map();
      flatten(ts, node, fields);
      return fields;
    });
  });

  const tokens = (value) => typeof value === 'string' ? (value.match(placeholders) ?? []).sort() : value;
  for (const field of new Set([...from.keys(), ...to.keys()])) {
    if (!from.has(field) || !to.has(field)) {
      report('FAIL', file, `Missing dictionary field ${field} in ${to.has(field) ? 'source' : 'cn'}`);
    } else if (!isDeepStrictEqual(tokens(from.get(field)), tokens(to.get(field)))) {
      report('FAIL', file, `Changed field shape or placeholder counts at ${field}`);
    }
  }
}
