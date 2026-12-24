#!/usr/bin/env bun
import type { Diagnostic, ReadFile, Report } from "./lib/mdx-types.mts";
import type { WritingContracts } from "./lib/contracts.mts";
import type { MdxParser } from "./lib/mdx-types.mts";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { loadTypeScriptParser } from "../../mandarin-writing/scripts/lib/contracts.mts";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { auditDictionary, readContracts } from "./lib/contracts.mts";
import { auditMdx, catalogPage, loadMdxParser } from "./lib/mdx.mts";
import { auditDictionaryProse, auditMdxProse } from "./lib/prose.mts";

const docs = "apps/docs";
const content = `${docs}/content/docs`;
const layouts = [
  `${docs}/src/lib/constants/layout-translations.ts`,
  `${docs}/src/lib/layout.shared.tsx`,
];
const charsetTest = `${docs}/test/ascii-purity.test.ts`;
const formatters = [
  `${docs}/src/lib/helpers/format-message.ts`,
  `${docs}/src/lib/format-message.ts`,
];
const scope = [`${content}/en`, `${docs}/src/lib`, charsetTest];
const usage =
  "Usage: bun check-english-copy.mts --changed | --ref <commit> [--strict]";
const isDictionary = (file: string) =>
  layouts.includes(file) ||
  /^apps\/docs\/src\/lib\/(?:constants\/)?[a-z-]+-translations\.ts$/.test(file);
const isPage = (file: string) =>
  /^apps\/docs\/content\/docs\/en\/.+\.mdx$/s.test(file);
const nulPaths = (value: Buffer) =>
  value.toString("utf8").split("\0").filter(Boolean);
const diagnosticText = (value: unknown) =>
  JSON.stringify(String(value ?? "")).replace(
    /[^\x20-\x7e]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

function git(cwd: string, args: string[]) {
  const options = [
    "--no-optional-locks",
    "-c",
    "core.fsmonitor=false",
    "-c",
    "diff.autoRefreshIndex=false",
  ];
  return execFileSync("git", [...options, ...args], {
    cwd,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function verifyWorktreeSegments(root: string, file: string) {
  const parts = file.split("/").filter(Boolean);
  let cur = root;
  for (const [i, part] of parts.entries()) {
    cur = join(cur, part);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return "missing";
    if (st.isSymbolicLink())
      throw new Error("Expected a regular file without symlinks");
    if (i < parts.length - 1 && !st.isDirectory()) return "notdir";
  }
  return "ok";
}

function worktreeReader(root: string): ReadFile {
  return (file: string) => {
    const status = verifyWorktreeSegments(root, file);
    if (status === "missing" || status === "notdir") return null;
    const fullPath = join(root, file);
    try {
      const stat = lstatSync(fullPath, { throwIfNoEntry: false });
      if (!stat) return null;
      if (!stat.isFile())
        throw new Error("Expected a regular file without symlinks");
      const resolved = realpathSync(fullPath);
      if (resolved !== fullPath || relative(root, resolved).startsWith("..")) {
        throw new Error("Expected a regular file without symlinks");
      }
      return readFileSync(fullPath);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error.code === "ENOENT" || error.code === "ENOTDIR") &&
        verifyWorktreeSegments(root, file) !== "ok"
      ) {
        return null;
      }
      throw error;
    }
  };
}

function selectInputs(root: string, ref?: string) {
  if (ref) {
    const paths = new Map(
      nulPaths(
        git(root, [
          "ls-tree",
          "-r",
          "-z",
          ref,
          "--",
          ...scope,
          ":(literal)" + catalogPage,
        ]),
      ).map((entry) => {
        const tab = entry.indexOf("\t");
        return [entry.slice(tab + 1), entry.slice(0, tab).split(" ")];
      }),
    );
    const read = (file: string) => {
      const [mode, type, object] = paths.get(file) ?? [];
      if (!mode) return null;
      if (!object || type !== "blob" || !["100644", "100755"].includes(mode)) {
        throw new Error("Expected a regular file in the snapshot");
      }
      return git(root, ["cat-file", "blob", object]);
    };
    return { files: [...paths.keys()], read };
  }
  const read = worktreeReader(root);
  const changed = nulPaths(
    git(root, [
      "diff",
      "--name-only",
      "-z",
      "--no-renames",
      "--no-ext-diff",
      "--no-textconv",
      "HEAD",
      "--",
      ...scope,
    ]),
  );
  const untracked = nulPaths(
    git(root, [
      "ls-files",
      "--others",
      "--exclude-standard",
      "-z",
      "--",
      ...scope,
    ]),
  );
  const files = new Set([...changed, ...untracked]);
  if (
    files.has(charsetTest) ||
    formatters.some((file: string) => files.has(file))
  ) {
    for (const file of nulPaths(
      git(root, ["ls-files", "--cached", "-z", "--", ...scope]),
    )) {
      files.add(file);
    }
  }
  return { files: [...files], read };
}

async function tryCheck(
  report: Report,
  file: string,
  check: () => void | Promise<void>,
) {
  try {
    await check();
  } catch (error) {
    report(
      "UNAVAILABLE",
      file,
      error instanceof Error ? error.message : String(error),
    );
  }
}

function parseArgs(args: string[]) {
  if (args.length === 1 && args[0] === "--help") return { help: true };
  let mode: "changed" | "ref" | null = null;
  let refArg: string | null = null;
  let strict = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--changed") {
      if (mode) return null;
      mode = "changed";
    } else if (arg === "--strict") {
      if (strict) return null;
      strict = true;
    } else if (arg === "--ref") {
      const next = args[i + 1];
      if (mode || !next || next.startsWith("-")) return null;
      mode = "ref";
      refArg = next;
      i++;
    } else {
      return null;
    }
  }
  return mode ? { help: false, mode, refArg, strict } : null;
}

async function inspect(
  files: string[],
  read: ReadFile,
  contracts: WritingContracts,
  parser: MdxParser | undefined,
  report: Report,
) {
  const pages = files.filter(isPage);
  const dictionaries = files.filter(isDictionary);
  for (const file of dictionaries) {
    await tryCheck(report, file, async () => {
      if (/[^\x20-\x7e]/.test(file))
        report(
          "FAIL",
          file,
          "File path contains non-ASCII or control characters",
        );
      const bytes = read(file);
      if (!bytes) return;
      contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
      const enEntries = await auditDictionary(
        contracts,
        file,
        bytes.toString("utf8"),
        layouts.includes(file),
        report,
      );
      auditDictionaryProse(file, enEntries, report);
    });
  }
  for (const file of pages) {
    await tryCheck(report, file, () => {
      if (/[^\x20-\x7e]/.test(file))
        report(
          "FAIL",
          file,
          "File path contains non-ASCII or control characters",
        );
      const bytes = read(file);
      if (!bytes) return;
      contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
      if (!parser) return;
      const extracted = auditMdx(
        parser,
        file,
        bytes.toString("utf8"),
        read,
        report,
      );
      if (extracted) auditMdxProse(file, extracted, report);
    });
  }
  return { pages: pages.length, dictionaries: dictionaries.length };
}

function emitSummary(
  diagnostics: Diagnostic[],
  pages: number,
  dictionaries: number,
) {
  const totals = { FAIL: 0, WARN: 0, UNAVAILABLE: 0 };
  for (const { status, file, message } of diagnostics) {
    totals[status]++;
    if (totals[status] <= 8)
      console.log(
        `${status} ${diagnosticText(file)} ${diagnosticText(message)}`,
      );
  }
  for (const status of ["FAIL", "WARN", "UNAVAILABLE"] as const) {
    if (totals[status] > 8)
      console.log(
        `... ${totals[status] - 8} more ${status} diagnostic(s) omitted`,
      );
  }
  console.log(
    `Checked ${pages} English MDX page(s), ${dictionaries} dictionary candidate(s): ` +
      `${totals.FAIL} FAIL, ${totals.WARN} WARN, ${totals.UNAVAILABLE} UNAVAILABLE`,
  );
  return totals.FAIL || totals.UNAVAILABLE ? 1 : 0;
}

async function main(args: string[]) {
  const parsed = parseArgs(args);
  if (!parsed) {
    console.error(usage);
    return 2;
  }
  if (parsed.help) {
    console.log(usage);
    return 0;
  }
  const root = realpathSync(
    git(process.cwd(), ["rev-parse", "--show-toplevel"])
      .toString("utf8")
      .replace(/\n$/, ""),
  );
  let ref;
  if (parsed.mode === "ref") {
    try {
      ref = git(root, [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        `${parsed.refArg}^{commit}`,
      ])
        .toString("ascii")
        .trim();
    } catch {
      // Invalid git commit references map cleanly to CLI exit code 2.
      console.error("Invalid Git commit reference.");
      return 2;
    }
  }
  const { files, read } = selectInputs(root, ref);
  const required = (...paths: string[]) => {
    for (const file of paths) {
      const bytes = read(file);
      if (bytes) return bytes.toString("utf8");
    }
    throw new Error(`Missing ${paths.join(" or ")}`);
  };
  const diagnostics: Diagnostic[] = [];
  const report: Report = (status, file, message) =>
    diagnostics.push({
      status: parsed.strict && status === "WARN" ? "FAIL" : status,
      file,
      message,
    });
  const packageRequire = createRequire(join(root, docs, "package.json"));
  const { api, ast } = await loadTypeScriptParser(packageRequire);
  try {
    const contracts = await readContracts(
      api,
      ast,
      required(charsetTest),
      required(...formatters),
    );
    let parser;
    if (files.some(isPage)) {
      try {
        parser = await loadMdxParser(packageRequire);
      } catch {
        // Missing docs MDX dependencies surface as an UNAVAILABLE diagnostic instead of crashing.
        report(
          "UNAVAILABLE",
          "MDX parser",
          "Install the repository docs dependencies to check MDX structure.",
        );
      }
    }
    const { pages, dictionaries } = await inspect(
      files,
      read,
      contracts,
      parser,
      report,
    );
    return emitSummary(diagnostics, pages, dictionaries);
  } finally {
    await api[Symbol.asyncDispose]();
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(
    `UNAVAILABLE ${diagnosticText(error instanceof Error ? error.message : String(error))}`,
  );
  process.exitCode = 1;
}
