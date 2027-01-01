#!/usr/bin/env bun
import type {
  Diagnostic,
  ReadFile,
  Report,
} from "../../english-writing/scripts/lib/mdx-types.mts";
import type { WritingContracts } from "./lib/contracts.mts";
import type { MdxParser } from "../../english-writing/scripts/lib/mdx-types.mts";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { auditMdx, loadMdxParser } from "./lib/mdx.mts";
import {
  auditDictionary,
  loadTypeScriptParser,
  readContracts,
} from "./lib/contracts.mts";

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
const scope = [
  `${content}/en`,
  `${content}/cn`,
  `${docs}/src/lib`,
  charsetTest,
];
const isDictionary = (file: string) =>
  layouts.includes(file) ||
  /^apps\/docs\/src\/lib\/(?:constants\/)?[a-z-]+-translations\.ts$/.test(file);
const isPage = (file: string) =>
  /^apps\/docs\/content\/docs\/(?:en|cn)\/.+\.mdx$/s.test(file);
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

function worktreeReader(root: string): ReadFile {
  return (file: string) => {
    const fullPath = join(root, file);
    try {
      const resolved = realpathSync(fullPath);
      if (resolved !== fullPath || !lstatSync(fullPath).isFile()) {
        throw new Error("Expected a regular file without symlinks");
      }
      return readFileSync(fullPath);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT" &&
        !lstatSync(fullPath, { throwIfNoEntry: false })
      )
        return null;
      throw error;
    }
  };
}

function selectInputs(root: string, ref?: string) {
  if (ref) {
    const paths = new Map(
      nulPaths(git(root, ["ls-tree", "-r", "-z", ref, "--", ...scope])).map(
        (entry) => {
          const tab = entry.indexOf("\t");
          return [entry.slice(tab + 1), entry.slice(0, tab).split(" ")];
        },
      ),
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

async function inspect(
  files: string[],
  read: ReadFile,
  contracts: WritingContracts,
  parser: MdxParser | undefined,
  report: Report,
) {
  const pairs = new Set(
    files.filter(isPage).map((file: string) => file.slice(content.length + 4)),
  );
  const dictionaries = files.filter(isDictionary);
  for (const file of dictionaries) {
    await tryCheck(report, file, async () => {
      const bytes = read(file);
      if (!bytes) return;
      contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
      await auditDictionary(
        contracts,
        file,
        bytes.toString("utf8"),
        layouts.includes(file),
        report,
      );
    });
  }
  for (const page of pairs) {
    const enPath = `${content}/en/${page}`;
    const cnPath = `${content}/cn/${page}`;
    await tryCheck(report, cnPath, () => {
      const en = read(enPath);
      const cn = read(cnPath);
      if (!en && !cn) return;
      if (!en || !cn)
        report("FAIL", cnPath, `Missing ${en ? "cn" : "en"} MDX peer`);
      if (en)
        contracts.checkEncoding(
          enPath.slice(docs.length + 1),
          en,
          report,
          enPath,
        );
      if (cn)
        contracts.checkEncoding(
          cnPath.slice(docs.length + 1),
          cn,
          report,
          cnPath,
        );
      if (en && cn && parser)
        auditMdx(
          parser,
          cnPath,
          en.toString("utf8"),
          cn.toString("utf8"),
          report,
        );
    });
  }
  return { pairs: pairs.size, dictionaries: dictionaries.length };
}

async function main(args: string[]) {
  const usage = "Usage: bun check-justui-copy.mts --changed | --ref <commit>";
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }
  const changed = args.length === 1 && args[0] === "--changed";
  const snapshot =
    args.length === 2 &&
    args[0] === "--ref" &&
    args[1] !== undefined &&
    !args[1].startsWith("-");
  if (!changed && !snapshot) {
    console.error(usage);
    return 2;
  }
  const cwd = process.cwd();
  const root = realpathSync(
    git(cwd, ["rev-parse", "--show-toplevel"])
      .toString("utf8")
      .replace(/\n$/, ""),
  );
  let ref;
  if (snapshot) {
    try {
      ref = git(root, [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        `${args[1]}^{commit}`,
      ])
        .toString("ascii")
        .trim();
    } catch {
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
    diagnostics.push({ status, file, message });
  const packageRequire = createRequire(join(root, docs, "package.json"));
  const { api, ast } = await loadTypeScriptParser(packageRequire);
  let inspected;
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
        report(
          "UNAVAILABLE",
          "MDX parser",
          "Install the repository docs dependencies to check MDX structure.",
        );
      }
    }
    inspected = await inspect(files, read, contracts, parser, report);
  } finally {
    await api[Symbol.asyncDispose]();
  }

  const { pairs, dictionaries } = inspected;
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
    `Checked ${pairs} MDX pair(s), ${dictionaries} dictionary candidate(s): ` +
      `${totals.FAIL} FAIL, ${totals.WARN} WARN, ${totals.UNAVAILABLE} UNAVAILABLE`,
  );
  return totals.FAIL || totals.UNAVAILABLE ? 1 : 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(
    `UNAVAILABLE ${diagnosticText(error instanceof Error ? error.message : String(error))}`,
  );
  process.exitCode = 1;
}
