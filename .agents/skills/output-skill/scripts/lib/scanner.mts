/**
 * Unified content scanning entry point routing extensions to specialized scanners.
 */

import { scanCode } from "./code_scanner.mts";
import type { CodeFamily } from "./code_scanner.mts";
import { scanJson, scanMarkdown, scanProseLines } from "./markdown_scanner.mts";
import { scanUnicode } from "./unicode.mts";

export type Family = CodeFamily | "json" | "jsonl";

const FAMILY_BY_EXT: Partial<Record<string, Family>> = {
  ".rs": "rust",
  ".dart": "dart",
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
  ".toml": "toml",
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

export function extFamily(ext: string) {
  const normalized = ext.startsWith(".")
    ? ext.toLowerCase()
    : `.${ext.toLowerCase()}`;
  return FAMILY_BY_EXT[normalized] ?? null;
}

export function scanContent(
  text: string,
  ext: string,
  file: string,
  options: { ascii?: boolean } = {},
) {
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
