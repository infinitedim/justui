#!/usr/bin/env node
/**
 * Deterministic completeness, placeholder, and encoding checker for output-skill.
 */

import { realpathSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  collectDirectoryFiles,
  decodeUtf8Strict,
  readBoundedRegularBytes,
  readBoundedStdin,
  readRegularUtf8,
  resolveGitRoot,
  scanGitChanged,
  scanGitRef,
} from "./lib/io.mjs";
import { prepareManifest } from "./lib/manifest.mjs";
import { scanContent } from "./lib/scanner.mjs";
import { safeText } from "./lib/unicode.mjs";

const SCHEMA_VERSION = 1;
const REPEATABLE_FLAGS = new Set(["file"]);

const OPTIONS = {
  file: { type: "string", multiple: true },
  dir: { type: "string" },
  stdin: { type: "boolean" },
  changed: { type: "boolean" },
  ref: { type: "string" },
  root: { type: "string" },
  ext: { type: "string" },
  manifest: { type: "string" },
  strict: { type: "boolean" },
  ascii: { type: "boolean" },
  json: { type: "boolean" },
  help: { type: "boolean" },
};

const USAGE = `Usage: node check_output.mjs <mode> [options]

Modes (select exactly one):
  --file <path>          Inspect an explicit regular file (repeatable)
  --dir <path>           Recursively inspect regular text files in directory
  --stdin                Inspect piped stdin text (use --ext to select syntax)
  --changed              Inspect git staged, unstaged, and untracked files
  --ref <commit>         Inspect tracked blobs in a git ref or commit

Options:
  --root <dir>           Git repository root for --changed or --ref
  --ext <ext>            Syntax extension for --stdin (default .md)
  --manifest <spec.json> Require all declared deliverables in the content scan
  --strict               Promote WARN findings to FAIL (exit 1)
  --ascii                Fail on any byte above 0x7F
  --json                 Write JSON (schemaVersion 1) to stdout
  --help                 Show usage

Exit codes: 0 passed, 1 violations or missing manifest item, 2 input or I/O error.
`;

function validateOptionValues(values) {
  const modes = [
    values.file?.length ? "file" : null,
    values.dir !== undefined ? "dir" : null,
    values.stdin ? "stdin" : null,
    values.changed ? "changed" : null,
    values.ref !== undefined ? "ref" : null,
  ].filter(Boolean);
  if (modes.length !== 1) {
    throw new Error("select exactly one mode: --file, --dir, --stdin, --changed, or --ref");
  }
  for (const name of ["dir", "ref", "root", "manifest", "ext"]) {
    if (values[name] !== undefined && values[name].trim() === "") {
      throw new Error(`--${name} requires a nonempty value`);
    }
  }
  if (values.file?.some((item) => item.trim() === "")) {
    throw new Error("--file requires a nonempty path");
  }
  if (values.ext !== undefined && !values.stdin) throw new Error("--ext is only valid with --stdin");
  if (values.ext !== undefined && !/^\.?[a-z0-9]{1,12}$/i.test(values.ext)) {
    throw new Error("--ext must be a simple file extension");
  }
  if (values.root !== undefined && !values.changed && values.ref === undefined) {
    throw new Error("--root is only valid with --changed or --ref");
  }
  return values;
}

function parseCli(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, tokens: true, allowPositionals: false });
  } catch (error) {
    throw new Error("invalid arguments, see --help", { cause: error });
  }
  const seen = new Set();
  for (const token of parsed.tokens) {
    if (token.kind !== "option") continue;
    if (seen.has(token.name) && !REPEATABLE_FLAGS.has(token.name)) {
      throw new Error(`--${token.name} was supplied more than once`);
    }
    seen.add(token.name);
  }
  if (parsed.values.help) return parsed.values;
  return validateOptionValues(parsed.values);
}

async function scanTargets(values, ascii, gitRoot, manifest) {
  if (values.file) {
    const findings = [];
    for (const fileArg of values.file) {
      let path = resolve(fileArg);
      if (manifest) path = join(realpathSync(dirname(path)), basename(path));
      const text = readRegularUtf8(path, "file");
      findings.push(...scanContent(text, extname(fileArg), fileArg, { ascii }));
      manifest?.checkFile(path, text);
    }
    return { scanned: values.file.length, findings };
  }
  if (values.dir !== undefined) {
    const findings = [];
    let scanned = 0;
    for (const item of collectDirectoryFiles(resolve(values.dir))) {
      const bytes = readBoundedRegularBytes(item.path, "dir");
      if (bytes.includes(0)) continue;
      scanned++;
      const text = decodeUtf8Strict(bytes, item.display);
      findings.push(...scanContent(text, extname(item.path), item.display, { ascii }));
      manifest?.checkFile(item.path, text);
    }
    return { scanned, findings };
  }
  if (values.stdin) {
    const ext = values.ext ? (values.ext.startsWith(".") ? values.ext : `.${values.ext}`) : ".md";
    return { scanned: 1, findings: scanContent(await readBoundedStdin(), ext, "<stdin>", { ascii }) };
  }
  if (values.changed) return scanGitChanged(gitRoot, ascii, manifest);
  return scanGitRef(gitRoot, values.ref, ascii, manifest);
}

async function evaluateRun(values) {
  const ascii = Boolean(values.ascii);
  const strict = Boolean(values.strict);
  const gitRoot = values.changed || values.ref !== undefined ? resolveGitRoot(values.root) : undefined;
  const manifest = values.manifest === undefined ? null : prepareManifest(resolve(values.manifest), {
    refRoot: values.ref === undefined ? undefined : gitRoot,
    stdin: values.stdin,
  });
  const { scanned, findings } = await scanTargets(values, ascii, gitRoot, manifest);
  const manifestReport = manifest?.report() ?? null;
  if (manifestReport) findings.push(...manifestReport.findings);

  const normalized = findings.map((item) =>
    strict && item.severity === "WARN" ? { ...item, severity: "FAIL" } : item,
  );
  const errors = normalized.filter((f) => f.severity === "FAIL").length;
  const warnings = normalized.filter((f) => f.severity === "WARN").length;
  return {
    schemaVersion: SCHEMA_VERSION,
    status: errors > 0 ? "FAIL" : warnings > 0 ? "WARN" : "PASS",
    strict,
    ascii,
    summary: { filesScanned: scanned, errors, warnings },
    findings: normalized,
    manifest: manifestReport ? { ...manifestReport, findings: undefined } : null,
  };
}

function renderMarkdown(report) {
  const lines = [
    "# Output completeness report",
    "",
    `Status: **${report.status}**`,
    `Files scanned: ${report.summary.filesScanned}`,
    `Errors: ${report.summary.errors}`,
    `Warnings: ${report.summary.warnings}`,
  ];
  if (report.findings.length > 0) {
    lines.push("", "| Severity | Rule | Location | Message |", "| --- | --- | --- | --- |");
    for (const f of report.findings) {
      lines.push(`| ${f.severity} | ${f.rule} | ${f.file}:${f.line}:${f.column} | ${f.message} |`);
    }
  }
  return `${lines.join("\n")}\n`;
}

try {
  const values = parseCli(process.argv.slice(2));
  if (values.help) {
    process.stdout.write(USAGE);
  } else {
    const report = await evaluateRun(values);
    const out = values.json ? `${JSON.stringify(report, null, 2)}\n` : renderMarkdown(report);
    process.stdout.write(out);
    process.exitCode = report.status === "FAIL" ? 1 : 0;
  }
} catch (error) {
  process.stderr.write(`check_output: ${safeText(error.message)}\n`);
  process.exitCode = 2;
}
