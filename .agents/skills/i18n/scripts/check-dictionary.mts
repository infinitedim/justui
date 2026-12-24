#!/usr/bin/env bun
import type { Report } from "../../english-writing/scripts/lib/mdx-types.mts";
import { execFileSync } from "node:child_process";
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readSync,
  realpathSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  auditDictionary as auditEnglish,
  readContracts,
} from "../../english-writing/scripts/lib/contracts.mts";
import { auditDictionaryProse } from "../../english-writing/scripts/lib/prose.mts";
import { auditDictionary as auditIndonesian } from "../../indonesian-writing/scripts/lib/dictionary.mts";
import {
  auditDictionary as auditMandarin,
  loadTypeScriptParser,
} from "../../mandarin-writing/scripts/lib/contracts.mts";

const docs = "apps/docs";
const charsetTest = `${docs}/test/ascii-purity.test.ts`;
const formatter = `${docs}/src/lib/helpers/format-message.ts`;
const legacyFormatter = `${docs}/src/lib/format-message.ts`;
const layouts = [
  `${docs}/src/lib/constants/layout-translations.ts`,
  `${docs}/src/lib/layout.shared.tsx`,
];
const inputLimit = 8 * 1024 * 1024;
const usage =
  "Usage: bun check-dictionary.mts --file <repository-relative dictionary> [--ref <commit>]";

function git(root: string, args: string[]) {
  return execFileSync(
    "git",
    [
      "--no-optional-locks",
      "--literal-pathspecs",
      "-c",
      "core.fsmonitor=false",
      ...args,
    ],
    {
      cwd: root,
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
      maxBuffer: inputLimit + 1,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
}

function checkSize(size: number) {
  if (!Number.isSafeInteger(size) || size < 0)
    throw new Error("Invalid input size");
  if (size > inputLimit) throw new Error("File exceeds the 8 MiB input limit");
}

function readWorktree(root: string, file: string, allowMissing = false) {
  const path = join(root, file);
  try {
    if (realpathSync(path) !== path) {
      throw new Error(`Expected a regular file without symlinks: ${file}`);
    }
    const flags =
      constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0);
    const fd = openSync(path, flags);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile()) throw new Error(`Expected a regular file: ${file}`);
      checkSize(stat.size);
      const bytes = Buffer.allocUnsafe(stat.size + 1);
      let offset = 0;
      while (offset < bytes.length) {
        const count = readSync(fd, bytes, offset, bytes.length - offset, null);
        if (count === 0) break;
        offset += count;
      }
      if (offset !== stat.size)
        throw new Error(`File size changed while checking: ${file}`);
      return bytes.subarray(0, offset);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    ) {
      if (allowMissing) return null;
      throw new Error(`Missing ${file}`, { cause: error });
    }
    throw error;
  }
}

function readSnapshot(
  root: string,
  ref: string,
  file: string,
  allowMissing = false,
) {
  const entry = git(root, ["ls-tree", "-z", ref, "--", file]).toString("utf8");
  if (!entry) {
    if (allowMissing) return null;
    throw new Error(`Missing ${file} in the snapshot`);
  }
  const [mode, type, object] = entry.split("\t", 1)[0]?.split(" ") ?? [];
  if (
    !mode ||
    !object ||
    type !== "blob" ||
    !["100644", "100755"].includes(mode)
  ) {
    throw new Error(`Expected a regular file in the snapshot: ${file}`);
  }
  checkSize(
    Number(git(root, ["cat-file", "-s", object]).toString("ascii").trim()),
  );
  return git(root, ["cat-file", "blob", object]);
}

function diagnosticText(value: unknown) {
  return JSON.stringify(String(value)).replace(
    /[^\x20-\x7e]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

async function audit(root: string, file: string, ref?: string) {
  const totals = { FAIL: 0, WARN: 0, UNAVAILABLE: 0 };
  const report: Report = (status, path, message) => {
    totals[status]++;
    if (totals[status] <= 8)
      console.log(
        `${status} ${diagnosticText(path)} ${diagnosticText(message)}`,
      );
  };
  try {
    const read = (path: string, allowMissing = false) =>
      ref
        ? readSnapshot(root, ref, path, allowMissing)
        : readWorktree(root, path, allowMissing);
    const required = (path: string) => {
      const bytes = read(path);
      if (bytes === null) throw new Error(`Missing ${path}`);
      return bytes;
    };
    const bytes = required(file);
    const packageRequire = createRequire(join(root, docs, "package.json"));
    const formatterBytes =
      read(formatter, Boolean(ref)) ?? required(legacyFormatter);
    const { api, ast } = await loadTypeScriptParser(packageRequire);
    try {
      const contracts = await readContracts(
        api,
        ast,
        required(charsetTest).toString("utf8"),
        formatterBytes.toString("utf8"),
      );
      contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
      const source = bytes.toString("utf8");
      const partialEnglish = layouts.includes(file);
      const english = await auditEnglish(
        contracts,
        file,
        source,
        partialEnglish,
        report,
      );
      auditDictionaryProse(file, english, report);
      await auditIndonesian(contracts, file, source, partialEnglish, report);
      await auditMandarin(contracts, file, source, partialEnglish, report);
    } finally {
      await api[Symbol.asyncDispose]();
    }
  } catch (error) {
    report(
      "UNAVAILABLE",
      file,
      error instanceof Error ? error.message : String(error),
    );
  }
  console.log(
    `Checked 1 dictionary: ${totals.FAIL} FAIL, ${totals.WARN} WARN, ${totals.UNAVAILABLE} UNAVAILABLE`,
  );
  return totals.FAIL || totals.UNAVAILABLE ? 1 : 0;
}

function main(args: string[]) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }
  const [option, file, refOption, refArg] = args;
  const validFile =
    file !== undefined &&
    (layouts.includes(file) ||
      /^apps\/docs\/src\/lib\/(?:constants\/)?[a-z-]+-translations\.ts$/.test(
        file,
      ));
  const validRef =
    args.length === 4 &&
    refOption === "--ref" &&
    refArg &&
    !refArg.startsWith("-");
  if (
    option !== "--file" ||
    !validFile ||
    /[^\x20-\x7e]/.test(file) ||
    (args.length !== 2 && !validRef)
  ) {
    console.error(usage);
    return 2;
  }
  const root = realpathSync(
    git(process.cwd(), ["rev-parse", "--show-toplevel"])
      .toString("utf8")
      .replace(/\n$/, ""),
  );
  let ref;
  if (validRef) {
    try {
      ref = git(root, [
        "rev-parse",
        "--verify",
        "--quiet",
        "--end-of-options",
        `${refArg}^{commit}`,
      ])
        .toString("ascii")
        .trim();
    } catch {
      console.error("Invalid Git commit reference.");
      return 2;
    }
  }
  return audit(root, file, ref);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(
    `UNAVAILABLE ${diagnosticText(error instanceof Error ? error.message : String(error))}`,
  );
  process.exitCode = 1;
}
