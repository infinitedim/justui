/**
 * Comment placeholder, deferred-marker, and runtime stub auditing for code.
 */

import {
  extractCStyle,
  extractHashStyle,
  extractHtmlComments,
  extractSqlStyle,
} from "./lexers.mts";
import type { CStyle, LexicalComment } from "./lexers.mts";
import { lineIndexOffsets, makeFinding, offsetToLineCol } from "./unicode.mts";
import type { Finding } from "./unicode.mts";

export type CodeFamily =
  | CStyle
  | "python"
  | "python-stub"
  | "toml"
  | "hash"
  | "sql"
  | "html"
  | "markdown"
  | "text"
  | "diff";
type PythonScope = {
  kind: "class" | "def";
  indent: number;
  isAbstract: boolean;
};

const PLACEHOLDER_COMMENT_PATTERNS = [
  /^\.{3,}(?:\s+(?:rest|more|remaining|existing|unchanged|etc|code|logic|implementation|handlers?|fields?|methods?|variants?|items?|lines?))?\.?$/i,
  /\brest of (?:the )?(?:code|file|function|implementation|logic|methods?|handlers?)\b/i,
  /\bimplement (?:here|this|later|me)\b/i,
  /\bsimilar(?:ly)? (?:to above|for (?:the )?(?:rest|remaining|others))\b/i,
  /\bcontinue (?:the )?pattern\b/i,
  /\badd more (?:cases?|handlers?|items?|as needed)\b/i,
  /\bomitted for brevity\b/i,
  /\bremaining (?:items?|cases?|code|fields?|lines?) (?:unchanged|omitted)\b/i,
  /\bexisting (?:code|implementation|imports?) (?:here|unchanged|omitted)\b/i,
  /\b(?:placeholder|stub) implementation\b/i,
];

const TICKET_REF =
  /^(?:\s*\(\s*(?:#\d+|[A-Z][A-Z0-9_-]{1,15}-\d+)\s*\)|\s*#\d+)/;
const DEFERRED_MARKER = /\b(TODO|FIXME|TBD|XXX)\b/g;

export { extractHtmlComments };

function trimCommentBody(body: string) {
  let start = 0;
  let end = body.length;
  const isEdge = (ch: string) =>
    ch === "*" || ch === "/" || ch === "!" || ch === "-" || ch.trim() === "";
  while (start < end && isEdge(body.charAt(start))) start++;
  while (end > start && isEdge(body.charAt(end - 1))) end--;
  return body.slice(start, end);
}

export function auditComments(
  comments: LexicalComment[],
  starts: ReturnType<typeof lineIndexOffsets>,
  file: string,
  baseLine: number,
  findings: Finding[],
) {
  for (const comment of comments) {
    const cleaned = trimCommentBody(comment.body);
    const { line, column } = offsetToLineCol(starts, comment.offset);
    if (PLACEHOLDER_COMMENT_PATTERNS.some((re) => re.test(cleaned))) {
      findings.push(
        makeFinding(
          "FAIL",
          "placeholder-comment",
          file,
          baseLine + line - 1,
          column,
          "Placeholder or omission comment found",
          cleaned,
        ),
      );
    }
    DEFERRED_MARKER.lastIndex = 0;
    let match;
    while ((match = DEFERRED_MARKER.exec(comment.body)) !== null) {
      const tail = comment.body.slice(match.index + match[0].length);
      const ticketed = TICKET_REF.test(tail);
      const pos = offsetToLineCol(starts, comment.offset + match.index);
      findings.push(
        makeFinding(
          ticketed ? "WARN" : "FAIL",
          ticketed ? "tracked-deferred-marker" : "untracked-deferred-marker",
          file,
          baseLine + pos.line - 1,
          pos.column,
          ticketed
            ? `Ticketed deferred marker ${match[1]}`
            : `Unticketed deferred marker ${match[1]} without issue reference`,
          cleaned,
        ),
      );
    }
  }
}

function leadingSpaces(line: string) {
  let count = 0;
  while (count < line.length && (line[count] === " " || line[count] === "\t"))
    count++;
  return count;
}

function popScopesForLine(
  scopes: PythonScope[],
  indent: number,
  trimmed: string,
) {
  while (true) {
    const top = scopes.at(-1);
    if (!top) break;
    const closesDefHeader =
      top.kind === "def" && indent === top.indent && /^[)\]]/.test(trimmed);
    if (indent > top.indent || closesDefHeader) break;
    scopes.pop();
  }
}

function computePythonAbstractMask(lines: readonly string[]) {
  const mask = new Uint8Array(lines.length);
  const scopes: PythonScope[] = [];
  let decIndent = -1;
  let decAbstract = false;
  for (const [idx, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const indent = leadingSpaces(line);
    if (trimmed.startsWith("@")) {
      decAbstract =
        indent === decIndent
          ? decAbstract || /^@(?:overload|abstractmethod)\b/.test(trimmed)
          : /^@(?:overload|abstractmethod)\b/.test(trimmed);
      decIndent = indent;
      continue;
    }
    popScopesForLine(scopes, indent, trimmed);
    if (/^class\s+\w+/.test(trimmed)) {
      scopes.push({
        kind: "class",
        indent,
        isAbstract: /^class\s+\w+\([^)]*\b(?:Protocol|ABC)\b/.test(trimmed),
      });
      decIndent = -1;
      decAbstract = false;
      continue;
    }
    if (/^(?:async\s+)?def\s+\w+/.test(trimmed)) {
      const parent = scopes[scopes.length - 1];
      const classAbstract = parent?.kind === "class" && parent.isAbstract;
      scopes.push({
        kind: "def",
        indent,
        isAbstract: (decAbstract && decIndent === indent) || classAbstract,
      });
      decIndent = -1;
      decAbstract = false;
      continue;
    }
    if (indent <= decIndent) {
      decIndent = -1;
      decAbstract = false;
    }
    mask[idx] = scopes[scopes.length - 1]?.isAbstract ? 1 : 0;
  }
  return mask;
}

const LINE_STUB_RULES: ReadonlyArray<{
  match: (line: string, family: CodeFamily, isAbstractPy: boolean) => boolean;
  rule: string;
  message: string;
}> = [
  {
    match: (line, family) =>
      family === "rust" && /\b(?:todo|unimplemented)!\s*\(/.test(line),
    rule: "runtime-stub",
    message: "Unimplemented Rust stub macro",
  },
  {
    match: (line) => /\bUnimplementedError\s*\(/.test(line),
    rule: "runtime-stub",
    message: "Dart UnimplementedError stub",
  },
  {
    match: (line, family, isAbstractPy) =>
      family === "python" &&
      /\braise\s+NotImplementedError\b/.test(line) &&
      !isAbstractPy,
    rule: "runtime-stub",
    message: "Python NotImplementedError stub",
  },
];

function auditCodeLine(
  lineText: string,
  isAbstractPy: boolean,
  family: CodeFamily,
  file: string,
  lineNum: number,
  findings: Finding[],
) {
  if (/^\s*\.\.\.\s*$/.test(lineText)) {
    const allowStub =
      family === "python-stub" || (family === "python" && isAbstractPy);
    if (!allowStub) {
      findings.push(
        makeFinding(
          "FAIL",
          "bare-ellipsis-line",
          file,
          lineNum,
          1,
          "Bare ellipsis placeholder in code",
          lineText,
        ),
      );
    }
    return;
  }
  for (const check of LINE_STUB_RULES) {
    if (check.match(lineText, family, isAbstractPy)) {
      findings.push(
        makeFinding(
          "FAIL",
          check.rule,
          file,
          lineNum,
          1,
          check.message,
          lineText,
        ),
      );
    }
  }
}

function auditCodeLines(
  code: string,
  family: CodeFamily,
  file: string,
  baseLine: number,
  findings: Finding[],
) {
  const lines = code.split(/\r?\n/);
  const pyAbstract =
    family === "python" ? computePythonAbstractMask(lines) : null;
  for (const [idx, line] of lines.entries()) {
    auditCodeLine(
      line,
      Boolean(pyAbstract?.[idx]),
      family,
      file,
      baseLine + idx,
      findings,
    );
  }
}

export function scanCode(
  text: string,
  family: CodeFamily,
  file: string,
  baseLine: number,
  findings: Finding[],
) {
  const starts = lineIndexOffsets(text);
  let extracted;
  if (family === "c" || family === "rust" || family === "dart") {
    extracted = extractCStyle(text, family);
  } else if (
    family === "python" ||
    family === "python-stub" ||
    family === "toml" ||
    family === "hash"
  ) {
    extracted = extractHashStyle(text, family !== "hash");
  } else if (family === "sql") {
    extracted = extractSqlStyle(text);
  } else {
    extracted = extractHtmlComments(text);
  }
  for (const hit of extracted.rawThrows) {
    const { line, column } = offsetToLineCol(starts, hit.offset);
    findings.push(
      makeFinding(
        "FAIL",
        "runtime-stub",
        file,
        baseLine + line - 1,
        column,
        "JS/TS not-implemented Error stub",
        hit.excerpt,
      ),
    );
  }
  auditComments(extracted.comments, starts, file, baseLine, findings);
  auditCodeLines(extracted.code, family, file, baseLine, findings);
}
