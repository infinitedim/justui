/**
 * JSON, JSONL, Markdown, and prose completeness scanner helpers.
 */

import {
  auditComments,
  extractHtmlComments,
  scanCode,
} from "./code_scanner.mts";
import type { Family } from "./scanner.mts";
import { errorMessage, lineIndexOffsets, makeFinding } from "./unicode.mts";
import type { Finding } from "./unicode.mts";

type ProseLine = { line: number; text: string };
type Fence = { char: string; len: number; lang: string; startLine: number };

const FENCE_LANG_EXT: Partial<Record<string, string>> = {
  rust: ".rs",
  rs: ".rs",
  dart: ".dart",
  typescript: ".ts",
  ts: ".ts",
  tsx: ".tsx",
  javascript: ".js",
  js: ".js",
  jsx: ".jsx",
  mjs: ".mjs",
  python: ".py",
  py: ".py",
  sh: ".sh",
  bash: ".sh",
  zsh: ".sh",
  shell: ".sh",
  yaml: ".yaml",
  yml: ".yaml",
  toml: ".toml",
  sql: ".sql",
  json: ".json",
  jsonl: ".jsonl",
  ndjson: ".ndjson",
  html: ".html",
  xml: ".xml",
  css: ".css",
  diff: ".diff",
  patch: ".patch",
  text: ".txt",
  txt: ".txt",
  md: ".md",
  markdown: ".md",
};

const PROSE_TRUNCATION_PATTERNS = [
  /\blet me know if you want me to continue\b/i,
  /\bi can provide more details if needed\b/i,
  /\bomitted for brevity\b/i,
  /\bfor brevity\b/i,
  /\bthe rest follows the same pattern\b/i,
  /\bsimilarly for the remaining\b/i,
  /\b(?:i(?:'ll| will) )?leave (?:that|the rest|this) as an exercise\b/i,
];

const PAUSE_MARKER =
  /^\[PAUSED - (\d+) of (\d+) complete\. Send "continue" to resume from: (.+)\]$/;

export function scanJson(
  text: string,
  isLines: boolean,
  file: string,
  baseLine: number,
  findings: Finding[],
) {
  if (!isLines) {
    try {
      JSON.parse(text);
    } catch (error) {
      findings.push(
        makeFinding(
          "FAIL",
          "invalid-json",
          file,
          baseLine,
          1,
          `Invalid JSON: ${errorMessage(error)}`,
          "",
        ),
      );
    }
    return;
  }
  const lines = text.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      JSON.parse(trimmed);
    } catch (error) {
      findings.push(
        makeFinding(
          "FAIL",
          "invalid-jsonl",
          file,
          baseLine + i,
          1,
          `Invalid JSONL record: ${errorMessage(error)}`,
          trimmed,
        ),
      );
    }
  }
}

function stripInlineCodeAndQuotes(line: string) {
  return line
    .replace(/`[^`\n]*`/g, " ")
    .replace(/"[^"\n]*"/g, " ")
    .replace(/(^|[\s(>])'[^'\n]{2,}'/g, "$1 ");
}

function checkPauseLine(
  trimmed: string,
  lineNum: number,
  isLastNonEmpty: boolean,
  file: string,
  findings: Finding[],
) {
  const match = PAUSE_MARKER.exec(trimmed);
  if (!match) {
    findings.push(
      makeFinding(
        "FAIL",
        "pause-marker-invalid",
        file,
        lineNum,
        1,
        "Malformed PAUSED checkpoint marker",
        trimmed,
      ),
    );
    return;
  }
  const done = Number(match[1]);
  const total = Number(match[2]);
  const target = match[3]?.trim();
  if (
    !Number.isSafeInteger(done) ||
    !Number.isSafeInteger(total) ||
    done < 1 ||
    done >= total ||
    !target
  ) {
    findings.push(
      makeFinding(
        "FAIL",
        "pause-marker-invalid",
        file,
        lineNum,
        1,
        "PAUSED counts must satisfy 1 <= X < Y with a resume target",
        trimmed,
      ),
    );
    return;
  }
  if (!isLastNonEmpty) {
    findings.push(
      makeFinding(
        "FAIL",
        "pause-marker-not-at-end",
        file,
        lineNum,
        1,
        "PAUSED marker must be the final non-empty line",
        trimmed,
      ),
    );
  }
}

function validatePauseMarkers(
  proseLines: ProseLine[],
  file: string,
  findings: Finding[],
) {
  let lastNonEmptyIndex = -1;
  for (let i = proseLines.length - 1; i >= 0; i--) {
    if (proseLines[i]?.text.trim()) {
      lastNonEmptyIndex = i;
      break;
    }
  }
  for (const [i, { line, text }] of proseLines.entries()) {
    const trimmed = text.trim();
    if (/^\[PAUSED\b/.test(trimmed)) {
      checkPauseLine(trimmed, line, i === lastNonEmptyIndex, file, findings);
    }
  }
}

export function scanProseLines(
  proseLines: ProseLine[],
  file: string,
  findings: Finding[],
) {
  validatePauseMarkers(proseLines, file, findings);
  for (const { line, text } of proseLines) {
    const stripped = stripInlineCodeAndQuotes(text);
    if (/^\s*\|(?:\s*\.\.\.\s*\|)+\s*$/.test(stripped)) {
      findings.push(
        makeFinding(
          "FAIL",
          "table-ellipsis-row",
          file,
          line,
          1,
          "Placeholder ellipsis row in table",
          text,
        ),
      );
      continue;
    }
    if (/^\s*(?:[-*+]|\d+\.)\s+\.\.\.\s*$/.test(stripped)) {
      findings.push(
        makeFinding(
          "FAIL",
          "list-ellipsis-item",
          file,
          line,
          1,
          "Placeholder ellipsis item in list",
          text,
        ),
      );
      continue;
    }
    for (const pattern of PROSE_TRUNCATION_PATTERNS) {
      const match = pattern.exec(stripped);
      if (match) {
        findings.push(
          makeFinding(
            "FAIL",
            "prose-truncation-phrase",
            file,
            line,
            match.index + 1,
            `Truncation phrase "${match[0]}"`,
            text,
          ),
        );
      }
    }
  }
}

function matchFenceOpen(rawLine: string) {
  const match = /^\s*(`{3,}|~{3,})(.*)$/.exec(rawLine);
  const opening = match?.[1];
  if (!opening) return null;
  const suffix = match[2] ?? "";
  if (opening.startsWith("`") && suffix.includes("`")) return null;
  const lang =
    suffix
      .trim()
      .split(/[\s,{]+/)[0]
      ?.toLowerCase() ?? "";
  return { char: opening.charAt(0), len: opening.length, lang };
}

function scanFencedBlock(
  fence: Fence,
  blockLines: string[],
  file: string,
  extFamily: (extension: string) => Family | null,
  findings: Finding[],
) {
  const mappedExt = FENCE_LANG_EXT[fence.lang];
  if (!mappedExt || mappedExt === ".md" || mappedExt === ".txt") return;
  const family = extFamily(mappedExt);
  const inner = blockLines.join("\n");
  if (family === "json" || family === "jsonl") {
    scanJson(inner, family === "jsonl", file, fence.startLine + 1, findings);
  } else if (family) {
    scanCode(inner, family, file, fence.startLine + 1, findings);
  }
}

export function scanMarkdown(
  text: string,
  file: string,
  extFamily: (extension: string) => Family | null,
  findings: Finding[],
) {
  const lines = text.split(/\r?\n/);
  const proseLines = [];
  const proseMask = [];
  let fence: Fence | null = null;
  let blockLines = [];

  for (const [i, rawLine] of lines.entries()) {
    const lineNum = i + 1;
    const opened: ReturnType<typeof matchFenceOpen> = fence
      ? null
      : matchFenceOpen(rawLine);
    if (opened) {
      fence = { ...opened, startLine: lineNum };
      blockLines = [];
      proseMask.push("");
      continue;
    }
    if (fence) {
      proseMask.push("");
      if (new RegExp(`^\\s*${fence.char}{${fence.len},}\\s*$`).test(rawLine)) {
        scanFencedBlock(fence, blockLines, file, extFamily, findings);
        fence = null;
        blockLines = [];
      } else {
        blockLines.push(rawLine);
      }
      continue;
    }
    proseLines.push({ line: lineNum, text: rawLine });
    proseMask.push(
      rawLine.replace(/`[^`\n]*`/g, (span) => " ".repeat(span.length)),
    );
  }

  if (fence) {
    findings.push(
      makeFinding(
        "FAIL",
        "unclosed-code-fence",
        file,
        fence.startLine,
        1,
        "Unclosed fenced code block reaches EOF",
        "",
      ),
    );
  }
  scanProseLines(proseLines, file, findings);
  const maskedText = proseMask.join("\n");
  const { comments } = extractHtmlComments(maskedText);
  auditComments(comments, lineIndexOffsets(maskedText), file, 1, findings);
}
