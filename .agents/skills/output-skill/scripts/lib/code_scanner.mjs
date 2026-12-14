/**
 * Comment placeholder, deferred-marker, and runtime stub auditing for code.
 */

import {
  extractCStyle,
  extractHashStyle,
  extractHtmlComments,
  extractSqlStyle,
} from "./lexers.mjs";
import { lineIndexOffsets, makeFinding, offsetToLineCol } from "./unicode.mjs";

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

const TICKET_REF = /^(?:\s*\(\s*(?:#\d+|[A-Z][A-Z0-9_-]{1,15}-\d+)\s*\)|\s*#\d+)/;
const DEFERRED_MARKER = /\b(TODO|FIXME|TBD|XXX)\b/g;

export { extractHtmlComments };

function trimCommentBody(body) {
  let start = 0;
  let end = body.length;
  const isEdge = (ch) => ch === "*" || ch === "/" || ch === "!" || ch === "-" || ch.trim() === "";
  while (start < end && isEdge(body[start])) start++;
  while (end > start && isEdge(body[end - 1])) end--;
  return body.slice(start, end);
}

export function auditComments(comments, starts, file, baseLine, findings) {
  for (const comment of comments) {
    const cleaned = trimCommentBody(comment.body);
    const { line, column } = offsetToLineCol(starts, comment.offset);
    if (PLACEHOLDER_COMMENT_PATTERNS.some((re) => re.test(cleaned))) {
      findings.push(
        makeFinding("FAIL", "placeholder-comment", file, baseLine + line - 1, column, "Placeholder or omission comment found", cleaned),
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
          ticketed ? `Ticketed deferred marker ${match[1]}` : `Unticketed deferred marker ${match[1]} without issue reference`,
          cleaned,
        ),
      );
    }
  }
}

function leadingSpaces(line) {
  let count = 0;
  while (count < line.length && (line[count] === " " || line[count] === "\t")) count++;
  return count;
}

function findEnclosingDefLine(lines, index, stmtIndent) {
  for (let k = index - 1; k >= 0; k--) {
    const trimmed = lines[k].trim();
    if (!trimmed) continue;
    const indent = leadingSpaces(lines[k]);
    if (indent < stmtIndent && /^class\s/.test(trimmed)) return -1;
    if (indent < stmtIndent && /^(?:async\s+)?def\s+\w+/.test(trimmed)) return k;
  }
  return -1;
}

function hasAbstractDecorator(lines, defLine) {
  const defIndent = leadingSpaces(lines[defLine]);
  for (let k = defLine - 1; k >= 0; k--) {
    const trimmed = lines[k].trim();
    if (!trimmed) continue;
    if (leadingSpaces(lines[k]) !== defIndent || !trimmed.startsWith("@")) break;
    if (/^@(?:overload|abstractmethod)\b/.test(trimmed)) return true;
  }
  return false;
}

function isPythonAbstractContext(lines, index) {
  const stmtIndent = leadingSpaces(lines[index]);
  const defLine = findEnclosingDefLine(lines, index, stmtIndent);
  if (defLine !== -1 && hasAbstractDecorator(lines, defLine)) return true;
  const memberIndent = defLine !== -1 ? leadingSpaces(lines[defLine]) : stmtIndent;
  for (let k = (defLine !== -1 ? defLine : index) - 1; k >= 0; k--) {
    const trimmed = lines[k].trim();
    if (!trimmed) continue;
    const indent = leadingSpaces(lines[k]);
    if (indent < memberIndent && /^class\s+\w+/.test(trimmed)) {
      return /^class\s+\w+\([^)]*\b(?:Protocol|ABC)\b/.test(trimmed);
    }
    if (indent === 0 && !trimmed.startsWith("@")) return false;
  }
  return false;
}

function auditCodeLine(lineText, lines, idx, family, file, lineNum, findings) {
  if (/^\s*\.\.\.\s*$/.test(lineText)) {
    const allowStub = family === "python-stub" || (family === "python" && isPythonAbstractContext(lines, idx));
    if (!allowStub) {
      findings.push(makeFinding("FAIL", "bare-ellipsis-line", file, lineNum, 1, "Bare ellipsis placeholder in code", lineText));
    }
    return;
  }
  if (family === "rust" && /\b(?:todo|unimplemented)!\s*\(/.test(lineText)) {
    findings.push(makeFinding("FAIL", "runtime-stub", file, lineNum, 1, "Unimplemented Rust stub macro", lineText));
  }
  if (/\bUnimplementedError\s*\(/.test(lineText)) {
    findings.push(makeFinding("FAIL", "runtime-stub", file, lineNum, 1, "Dart UnimplementedError stub", lineText));
  }
  if (family === "python" && /\braise\s+NotImplementedError\b/.test(lineText) && !isPythonAbstractContext(lines, idx)) {
    findings.push(makeFinding("FAIL", "runtime-stub", file, lineNum, 1, "Python NotImplementedError stub", lineText));
  }
}

function auditCodeLines(code, family, file, baseLine, findings) {
  const lines = code.split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx++) {
    auditCodeLine(lines[idx], lines, idx, family, file, baseLine + idx, findings);
  }
}

export function scanCode(text, family, file, baseLine, findings) {
  const starts = lineIndexOffsets(text);
  let extracted;
  if (family === "c" || family === "rust" || family === "dart") {
    extracted = extractCStyle(text, family);
  } else if (family === "python" || family === "python-stub" || family === "toml" || family === "hash") {
    extracted = extractHashStyle(text, family !== "hash");
  } else if (family === "sql") {
    extracted = extractSqlStyle(text);
  } else {
    extracted = extractHtmlComments(text);
  }
  for (const hit of extracted.rawThrows) {
    const { line, column } = offsetToLineCol(starts, hit.offset);
    findings.push(makeFinding("FAIL", "runtime-stub", file, baseLine + line - 1, column, "JS/TS not-implemented Error stub", hit.excerpt));
  }
  auditComments(extracted.comments, starts, file, baseLine, findings);
  auditCodeLines(extracted.code, family, file, baseLine, findings);
}
