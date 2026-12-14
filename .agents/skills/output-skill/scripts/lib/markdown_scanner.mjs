/**
 * JSON, JSONL, Markdown, and prose completeness scanner helpers.
 */

import {
  auditComments,
  extractHtmlComments,
  scanCode,
} from "./code_scanner.mjs";
import { lineIndexOffsets, makeFinding } from "./unicode.mjs";

const FENCE_LANG_EXT = {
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

export function scanJson(text, isLines, file, baseLine, findings) {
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
          `Invalid JSON: ${error.message}`,
          "",
        ),
      );
    }
    return;
  }
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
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
          `Invalid JSONL record: ${error.message}`,
          trimmed,
        ),
      );
    }
  }
}

function stripInlineCodeAndQuotes(line) {
  return line
    .replace(/`[^`\n]*`/g, " ")
    .replace(/"[^"\n]*"/g, " ")
    .replace(/(^|[\s(>])'[^'\n]{2,}'/g, "$1 ");
}

function validatePauseMarkers(proseLines, file, findings) {
  let lastNonEmptyIndex = -1;
  for (let i = proseLines.length - 1; i >= 0; i--) {
    if (proseLines[i].text.trim() !== "") {
      lastNonEmptyIndex = i;
      break;
    }
  }
  for (let i = 0; i < proseLines.length; i++) {
    const trimmed = proseLines[i].text.trim();
    if (!/^\[PAUSED\b/.test(trimmed)) continue;
    const match = PAUSE_MARKER.exec(trimmed);
    if (!match) {
      findings.push(
        makeFinding(
          "FAIL",
          "pause-marker-invalid",
          file,
          proseLines[i].line,
          1,
          "Malformed PAUSED checkpoint marker",
          trimmed,
        ),
      );
      continue;
    }
    const done = Number(match[1]);
    const total = Number(match[2]);
    const target = match[3].trim();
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
          proseLines[i].line,
          1,
          "PAUSED counts must satisfy 1 <= X < Y with a resume target",
          trimmed,
        ),
      );
      continue;
    }
    if (i !== lastNonEmptyIndex) {
      findings.push(
        makeFinding(
          "FAIL",
          "pause-marker-not-at-end",
          file,
          proseLines[i].line,
          1,
          "PAUSED marker must be the final non-empty line",
          trimmed,
        ),
      );
    }
  }
}

export function scanProseLines(proseLines, file, findings) {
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

export function scanMarkdown(text, file, extFamily, findings) {
  const lines = text.split(/\r?\n/);
  const proseLines = [];
  const proseMask = [];
  let fence = null;
  let blockLines = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNum = i + 1;
    const openMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(rawLine);
    if (!fence && openMatch) {
      const lang =
        openMatch[2]
          .trim()
          .split(/[\s,{]+/)[0]
          ?.toLowerCase() ?? "";
      fence = {
        char: openMatch[1][0],
        len: openMatch[1].length,
        lang,
        startLine: lineNum,
      };
      blockLines = [];
      proseMask.push("");
      continue;
    }
    if (fence) {
      proseMask.push("");
      if (new RegExp(`^\\s*${fence.char}{${fence.len},}\\s*$`).test(rawLine)) {
        const mappedExt = FENCE_LANG_EXT[fence.lang];
        if (mappedExt && mappedExt !== ".md" && mappedExt !== ".txt") {
          const family = extFamily(mappedExt);
          const inner = blockLines.join("\n");
          if (family === "json" || family === "jsonl")
            scanJson(
              inner,
              family === "jsonl",
              file,
              fence.startLine + 1,
              findings,
            );
          else if (family)
            scanCode(inner, family, file, fence.startLine + 1, findings);
        }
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
