/**
 * Unified content scanning entry point routing extensions to specialized scanners.
 */

import { scanCode } from "./code_scanner.mjs";
import { scanJson, scanMarkdown, scanProseLines } from "./markdown_scanner.mjs";
import { scanUnicode } from "./unicode.mjs";

const FAMILY_BY_EXT = {
  ".rs": "rust",
  ".dart": "c",
  ".ts": "c",
  ".tsx": "c",
  ".mts": "c",
  ".cts": "c",
  ".js": "c",
  ".jsx": "c",
  ".mjs": "c",
  ".cjs": "c",
  ".java": "c",
  ".go": "c",
  ".c": "c",
  ".cpp": "c",
  ".h": "c",
  ".hpp": "c",
  ".css": "c",
  ".scss": "c",
  ".py": "python",
  ".pyi": "python-stub",
  ".sh": "hash",
  ".bash": "hash",
  ".zsh": "hash",
  ".yaml": "hash",
  ".yml": "hash",
  ".toml": "hash",
  ".sql": "sql",
  ".lua": "sql",
  ".html": "html",
  ".xml": "html",
  ".svg": "html",
  ".md": "markdown",
  ".mdx": "markdown",
  ".txt": "text",
  ".json": "json",
  ".jsonl": "jsonl",
  ".ndjson": "jsonl",
  ".diff": "diff",
  ".patch": "diff",
};

export function extFamily(ext) {
  const normalized = ext.startsWith(".")
    ? ext.toLowerCase()
    : `.${ext.toLowerCase()}`;
  return FAMILY_BY_EXT[normalized] ?? null;
}

export function scanContent(text, ext, file, options = {}) {
  const findings = scanUnicode(text, file, Boolean(options.ascii));
  const family = extFamily(ext);
  if (family === "json" || family === "jsonl") {
    scanJson(text, family === "jsonl", file, 1, findings);
  } else if (family === "markdown") {
    scanMarkdown(text, file, extFamily, findings);
  } else if (family === "text" || family === null) {
    const proseLines = text
      .split(/\r?\n/)
      .map((lineText, idx) => ({ line: idx + 1, text: lineText }));
    scanProseLines(proseLines, file, findings);
  } else if (family !== "diff") {
    scanCode(text, family, file, 1, findings);
  }
  return findings;
}
