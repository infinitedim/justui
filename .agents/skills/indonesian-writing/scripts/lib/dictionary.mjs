import { isDeepStrictEqual } from 'node:util';
import { withSourceFile } from '../../../mandarin-writing/scripts/lib/contracts.mjs';
import { auditProse } from './prose.mjs';

const objectField = Symbol('object');
const arrayField = Symbol('array');
const MAX_AST_DEPTH = 256;
const autonymFile = /^apps\/docs\/src\/lib\/(?:constants\/)?site-translations\.ts$/;
const autonymField = '["localeNames","cn"]';

function visit(rootNode, fn) {
  const stack = [rootNode];
  while (stack.length > 0) {
    const node = stack.pop();
    fn(node);
    const children = [];
    node.forEachChild((child) => { children.push(child); });
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
}

function property(ts, member) {
  if (ts.isPropertyAssignment(member) &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) {
    return member.name.text;
  }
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

function localeTables(ts, source) {
  const tables = [];
  visit(source, (node) => {
    if (!ts.isObjectLiteralExpression(node)) return;
    const objects = new Map(node.properties
      .filter((member) => ts.isPropertyAssignment(member))
      .map((member) => [property(ts, member), unwrap(ts, member.initializer)])
      .filter(([, initializer]) => ts.isObjectLiteralExpression(initializer)));
    if (['en', 'id', 'cn'].filter((locale) => objects.has(locale)).length >= 2) {
      const keys = node.properties.map((member) => property(ts, member));
      if (keys.includes(undefined) || new Set(keys).size !== keys.length) {
        throw new Error('Unsupported or duplicate locale property');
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
      report('FAIL', file, `Dictionary AST nesting depth exceeds ${MAX_AST_DEPTH}`);
      return false;
    }
    const value = unwrap(ts, current.node);
    const field = JSON.stringify(current.path);
    if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
      target.set(field, value.text);
      continue;
    }
    if (ts.isArrayLiteralExpression(value)) {
      target.set(field, arrayField);
      for (let i = value.elements.length - 1; i >= 0; i--) {
        stack.push({ node: value.elements[i], path: [...current.path, i], depth: current.depth + 1 });
      }
      continue;
    }
    if (!ts.isObjectLiteralExpression(value)) throw new Error(`Unsupported dictionary value at ${field}`);
    target.set(field, objectField);
    const used = new Set();
    for (let i = value.properties.length - 1; i >= 0; i--) {
      const member = value.properties[i];
      const key = property(ts, member);
      if (key === undefined || used.has(key)) throw new Error('Unsupported or duplicate dictionary property');
      used.add(key);
      stack.push({ node: member.initializer, path: [...current.path, key], depth: current.depth + 1 });
    }
  }
  return true;
}

function compareFields(source, target, { sourceLocale, partial = false, placeholders, file, report }) {
  const tokens = (value) => typeof value === 'string' ? (value.match(placeholders) ?? []).sort() : value;
  const fields = partial ? source.keys() : new Set([...source.keys(), ...target.keys()]);
  for (const field of fields) {
    if (!source.has(field) || !target.has(field)) {
      report('FAIL', file, `Missing dictionary field ${field} in ${source.has(field) ? 'id' : sourceLocale}`);
    } else if (!isDeepStrictEqual(tokens(source.get(field)), tokens(target.get(field)))) {
      report('FAIL', file, `Changed field shape or placeholder counts at ${field} between ${sourceLocale} and id`);
    }
  }
}

export async function auditDictionary({ api, ts, placeholders }, file, text, partialEnglish, report) {
  try {
    const { diagnostics } = await api.transpileModule(text, { fileName: file, reportDiagnostics: true });
    if (diagnostics?.length) {
      report('FAIL', file, 'Invalid TypeScript in dictionary');
      return;
    }
    await withSourceFile(api, file, text, (source) =>
      auditDictionarySource(ts, source, placeholders, file, partialEnglish, report));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    report('FAIL', file, 'Dictionary nesting depth exceeded');
  }
}

function auditDictionarySource(ts, source, placeholders, file, partialEnglish, report) {
  const tables = localeTables(ts, source);
  if (tables.length !== 1) throw new Error('Expected one supported locale dictionary');
  const table = tables[0];
  const sourceLocale = partialEnglish ? 'cn' : 'en';
  if (!table.has('en') || !table.has(sourceLocale) || !table.has('id')) {
    report('FAIL', file, `Expected dictionary entries for ${partialEnglish ? 'en, cn, and id' : 'en and id'}`);
    return;
  }
  const sourceFields = new Map();
  const idFields = new Map();
  if (!flatten(ts, table.get(sourceLocale), sourceFields, file, report) ||
      !flatten(ts, table.get('id'), idFields, file, report)) return;
  compareFields(sourceFields, idFields, { sourceLocale, placeholders, file, report });
  if (partialEnglish) {
    const enFields = new Map();
    if (!flatten(ts, table.get('en'), enFields, file, report)) return;
    compareFields(enFields, idFields, { sourceLocale: 'en', partial: true, placeholders, file, report });
  }
  for (const [field, value] of idFields) {
    if (typeof value !== 'string') continue;
    const isAutonym = autonymFile.test(file) && field === autonymField;
    if (isAutonym) continue;
    if (/\P{ASCII}/u.test(value)) report('FAIL', file, `Non-ASCII character in id dictionary field ${field}`);
    auditProse(file, value, field, report);
  }
}
