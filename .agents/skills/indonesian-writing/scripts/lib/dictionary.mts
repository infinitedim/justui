import type { Report } from "../../../english-writing/scripts/lib/mdx-types.mts";
import type { TypeScriptAst } from "../../../mandarin-writing/scripts/lib/contracts.mts";
import type { WritingContracts } from "../../../english-writing/scripts/lib/contracts.mts";
import type {
  Node,
  Expression,
  SourceFile,
  ObjectLiteralExpression,
} from "typescript/ast";
import { isDeepStrictEqual } from "node:util";
import { withSourceFile } from "../../../mandarin-writing/scripts/lib/contracts.mts";
import { auditProse } from "./prose.mts";

const objectField = Symbol("object");
const arrayField = Symbol("array");
type Field = string | typeof objectField | typeof arrayField;
type Fields = Map<string, Field>;
const MAX_AST_DEPTH = 256;
const autonymFile =
  /^apps\/docs\/src\/lib\/(?:constants\/)?site-translations\.ts$/;
const autonymField = '["localeNames","cn"]';

function visit(rootNode: Node, fn: (node: Node) => void) {
  const stack: Node[] = [rootNode];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node) break;
    fn(node);
    const children: Node[] = [];
    node.forEachChild((child) => {
      children.push(child);
    });
    for (const child of children.reverse()) stack.push(child);
  }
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

function localeTables(ts: TypeScriptAst, source: SourceFile) {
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
    if (
      ["en", "id", "cn"].filter((locale) => objects.has(locale)).length >= 2
    ) {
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
  rootNode: Expression,
  target: Fields,
  file: string,
  report: Report,
) {
  const stack: {
    node: Expression;
    path: (string | number)[];
    depth: number;
  }[] = [{ node: rootNode, path: [], depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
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
        const element = value.elements[i];
        if (!element) continue;
        stack.push({
          node: element,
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
      if (!member || !ts.isPropertyAssignment(member))
        throw new Error("Unsupported or duplicate dictionary property");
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

function compareFields(
  source: Fields,
  target: Fields,
  {
    sourceLocale,
    partial = false,
    placeholders,
    file,
    report,
  }: {
    sourceLocale: string;
    partial?: boolean;
    placeholders: RegExp;
    file: string;
    report: Report;
  },
) {
  const tokens = (value: Field | undefined) =>
    typeof value === "string"
      ? (value.match(placeholders) ?? []).sort()
      : value;
  const fields = partial
    ? source.keys()
    : new Set([...source.keys(), ...target.keys()]);
  for (const field of fields) {
    if (!source.has(field) || !target.has(field)) {
      report(
        "FAIL",
        file,
        `Missing dictionary field ${field} in ${source.has(field) ? "id" : sourceLocale}`,
      );
    } else if (
      !isDeepStrictEqual(tokens(source.get(field)), tokens(target.get(field)))
    ) {
      report(
        "FAIL",
        file,
        `Changed field shape or placeholder counts at ${field} between ${sourceLocale} and id`,
      );
    }
  }
}

export async function auditDictionary(
  { api, ts, placeholders }: WritingContracts,
  file: string,
  text: string,
  partialEnglish: boolean,
  report: Report,
) {
  try {
    const { diagnostics } = await api.transpileModule(text, {
      fileName: file,
      reportDiagnostics: true,
    });
    if (diagnostics?.length) {
      report("FAIL", file, "Invalid TypeScript in dictionary");
      return;
    }
    await withSourceFile(api, file, text, (source) =>
      auditDictionarySource(
        ts,
        source,
        placeholders,
        file,
        partialEnglish,
        report,
      ),
    );
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    report("FAIL", file, "Dictionary nesting depth exceeded");
  }
}

function auditDictionarySource(
  ts: TypeScriptAst,
  source: SourceFile,
  placeholders: RegExp,
  file: string,
  partialEnglish: boolean,
  report: Report,
) {
  const tables = localeTables(ts, source);
  if (tables.length !== 1 || !tables[0])
    throw new Error("Expected one supported locale dictionary");
  const [table] = tables;
  const sourceLocale = partialEnglish ? "cn" : "en";
  const en = table?.get("en");
  const sourceTable = table?.get(sourceLocale);
  const id = table?.get("id");
  if (!en || !sourceTable || !id) {
    report(
      "FAIL",
      file,
      `Expected dictionary entries for ${partialEnglish ? "en, cn, and id" : "en and id"}`,
    );
    return;
  }
  const sourceFields: Fields = new Map();
  const idFields: Fields = new Map();
  if (
    !flatten(ts, sourceTable, sourceFields, file, report) ||
    !flatten(ts, id, idFields, file, report)
  )
    return;
  compareFields(sourceFields, idFields, {
    sourceLocale,
    placeholders,
    file,
    report,
  });
  if (partialEnglish) {
    const enFields: Fields = new Map();
    if (!flatten(ts, en, enFields, file, report)) return;
    compareFields(enFields, idFields, {
      sourceLocale: "en",
      partial: true,
      placeholders,
      file,
      report,
    });
  }
  for (const [field, value] of idFields) {
    if (typeof value !== "string") continue;
    const isAutonym = autonymFile.test(file) && field === autonymField;
    if (isAutonym) continue;
    if (/\P{ASCII}/u.test(value))
      report(
        "FAIL",
        file,
        `Non-ASCII character in id dictionary field ${field}`,
      );
    auditProse(file, value, field, report);
  }
}
