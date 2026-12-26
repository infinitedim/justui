/**
 * Bounded regular-file, directory, stdin, and git snapshot readers.
 */

import { execFileSync } from "node:child_process";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readdirSync,
  readSync,
  realpathSync,
} from "node:fs";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import type { Manifest } from "./manifest.mts";
import { scanContent } from "./scanner.mts";
import { errorMessage, safeText } from "./unicode.mts";

export type ScanResult = {
  scanned: number;
  findings: ReturnType<typeof scanContent>;
};

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_MANIFEST_BYTES = 1024 * 1024;
const MAX_DIR_FILES = 5000;
const MAX_DIR_DEPTH = 64;
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "target",
  ".dart_tool",
  ".next",
  "build",
  "dist",
  ".source",
  ".fvm",
]);
const BINARY_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".webp",
  ".zip",
  ".gz",
  ".tar",
  ".tgz",
  ".wasm",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".pdf",
  ".exe",
  ".bin",
  ".so",
  ".dylib",
]);
const GIT_BASE_OPTS = [
  "--no-optional-locks",
  "-c",
  "core.fsmonitor=false",
  "-c",
  "diff.autoRefreshIndex=false",
  "-c",
  "diff.external=",
  "-c",
  "core.pager=cat",
];
const GIT_FILTER_REGEXP =
  "^(filter\\..*\\.(clean|smudge|process|required)|diff\\..*\\.(textconv|command))$";

export function readBoundedRegularBytes(
  filePath: string,
  flag: string,
  maxBytes = MAX_TEXT_BYTES,
) {
  let fd = -1;
  try {
    const linkInfo = lstatSync(filePath);
    if (linkInfo.isSymbolicLink() || !linkInfo.isFile())
      throw new Error("expected a regular non-symlink file");
    const flags =
      constants.O_RDONLY |
      (constants.O_NONBLOCK ?? 0) |
      (constants.O_NOFOLLOW ?? 0);
    fd = openSync(filePath, flags);
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.dev !== linkInfo.dev ||
      stat.ino !== linkInfo.ino
    ) {
      throw new Error("file changed before reading");
    }
    if (stat.size > maxBytes)
      throw new Error(`file exceeds ${maxBytes} byte limit`);
    const buf = Buffer.allocUnsafe(stat.size);
    let offset = 0;
    while (offset < stat.size) {
      const n = readSync(fd, buf, offset, stat.size - offset, null);
      if (n === 0) throw new Error("file shrank while reading");
      offset += n;
    }
    if (readSync(fd, Buffer.allocUnsafe(1), 0, 1, null) !== 0)
      throw new Error("file grew while reading");
    return buf;
  } catch (error) {
    throw new Error(
      `--${flag}: ${error instanceof Error && "code" in error ? (error.code ?? error.message) : errorMessage(error)}`,
      {
        cause: error,
      },
    );
  } finally {
    if (fd !== -1) closeSync(fd);
  }
}

export function decodeUtf8Strict(
  buf: Buffer,
  label: string,
  { ignoreBOM = false } = {},
) {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM });
  try {
    return decoder.decode(buf);
  } catch (error) {
    throw new Error(`${label}: invalid UTF-8`, { cause: error });
  }
}

export function readRegularUtf8(
  filePath: string,
  flag: string,
  maxBytes = MAX_TEXT_BYTES,
) {
  return decodeUtf8Strict(
    readBoundedRegularBytes(filePath, flag, maxBytes),
    `--${flag}`,
  );
}

export async function readBoundedStdin() {
  const chunks = [];
  let total = 0;
  for await (const chunk of process.stdin as AsyncIterable<Buffer | string>) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_TEXT_BYTES) {
      process.stdin.destroy();
      throw new Error(`--stdin: exceeds ${MAX_TEXT_BYTES} byte limit`);
    }
    chunks.push(buf);
  }
  return decodeUtf8Strict(Buffer.concat(chunks), "--stdin");
}

export function collectDirectoryFiles(dirPath: string) {
  const rootStat = lstatSync(dirPath, { throwIfNoEntry: false });
  if (!rootStat || rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error("--dir: expected a regular non-symlink directory");
  }
  const rootReal = realpathSync(dirPath);
  const files: { display: string; path: string }[] = [];
  const walk = (cur: string, depth: number) => {
    if (depth > MAX_DIR_DEPTH)
      throw new Error(`--dir: exceeds ${MAX_DIR_DEPTH} directory depth limit`);
    const entries = readdirSync(cur, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const full = join(cur, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory() && !SKIP_DIRS.has(entry.name)) {
        walk(full, depth + 1);
      } else if (
        st.isFile() &&
        !BINARY_EXTS.has(extname(entry.name).toLowerCase())
      ) {
        if (files.length >= MAX_DIR_FILES)
          throw new Error(`--dir: exceeds ${MAX_DIR_FILES} file limit`);
        files.push({
          display: relative(rootReal, full) || entry.name,
          path: full,
        });
      }
    }
  };
  walk(rootReal, 0);
  return files;
}

function isGitStatusOne(error: unknown) {
  return error instanceof Error && "status" in error && error.status === 1;
}

function gitErrorDetail(error: unknown) {
  if (
    error instanceof Error &&
    "stderr" in error &&
    Buffer.isBuffer(error.stderr)
  ) {
    const detail = error.stderr.toString("utf8").trim();
    if (detail) return detail;
  }
  return errorMessage(error);
}

function readDisabledGitOverrides(root: string) {
  let raw;
  try {
    raw = execFileSync(
      "git",
      [...GIT_BASE_OPTS, "config", "--null", "--get-regexp", GIT_FILTER_REGEXP],
      { cwd: root, maxBuffer: 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] },
    ).toString("utf8");
  } catch (error) {
    // `git config --get-regexp` exits 1 when zero matching keys exist.
    if (isGitStatusOne(error)) return [];
    const detail = gitErrorDetail(error);
    throw new Error(`git config failed: ${detail}`, { cause: error });
  }
  const args = [];
  for (const entry of raw.split("\0")) {
    if (!entry) continue;
    const [key = ""] = entry.split("\n");
    args.push("-c", key.endsWith(".required") ? `${key}=false` : `${key}=`);
  }
  return args;
}

function runGit(root: string, args: string[], extraOverrides: string[] = []) {
  try {
    return execFileSync("git", [...GIT_BASE_OPTS, ...extraOverrides, ...args], {
      cwd: root,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_PAGER: "cat" },
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const detail = gitErrorDetail(error);
    throw new Error(`git failed: ${detail}`, { cause: error });
  }
}

export function resolveGitRoot(rootArg?: string) {
  const candidate = resolve(rootArg ?? process.cwd());
  const st = lstatSync(candidate, { throwIfNoEntry: false });
  if (!st || st.isSymbolicLink() || !st.isDirectory()) {
    throw new Error("--root: expected a regular non-symlink directory");
  }
  const candidateReal = realpathSync(candidate);
  const top = runGit(candidateReal, ["rev-parse", "--show-toplevel"])
    .toString("utf8")
    .trim();
  const topStat = lstatSync(top, { throwIfNoEntry: false });
  if (!topStat || topStat.isSymbolicLink() || !topStat.isDirectory()) {
    throw new Error("--root: git worktree root cannot be a symlink");
  }
  const topReal = realpathSync(top);
  const rel = relative(topReal, candidateReal);
  if (rel === ".." || rel.startsWith("../") || isAbsolute(rel)) {
    throw new Error("--root: git worktree escapes requested root");
  }
  return topReal;
}

function resolveGitWorktreeFile(root: string, rel: string) {
  const segments = rel.split("/").filter(Boolean);
  let cur = root;
  for (const [i, segment] of segments.entries()) {
    if (segment === "." || segment === "..")
      throw new Error(`--changed: invalid worktree path ${safeText(rel)}`);
    cur = join(cur, segment);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return null;
    if (st.isSymbolicLink())
      throw new Error(`--changed: symlink disallowed at ${safeText(rel)}`);
    if (i < segments.length - 1 && !st.isDirectory()) return null;
    if (i === segments.length - 1 && !st.isFile()) return null;
  }
  const realTarget = realpathSync(cur);
  const relFromRoot = relative(root, realTarget);
  if (
    !relFromRoot ||
    relFromRoot === ".." ||
    relFromRoot.startsWith("../") ||
    isAbsolute(relFromRoot)
  ) {
    throw new Error(`--changed: path escapes git root at ${safeText(rel)}`);
  }
  return realTarget;
}

function hasGitHead(root: string, overrides: string[]) {
  try {
    execFileSync(
      "git",
      [
        ...GIT_BASE_OPTS,
        ...overrides,
        "rev-parse",
        "--verify",
        "--quiet",
        "HEAD",
      ],
      {
        cwd: root,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_PAGER: "cat" },
        stdio: ["ignore", "ignore", "ignore"],
      },
    );
    return true;
  } catch (error) {
    // Exit 1 means an unborn repository without HEAD; anything else is fatal.
    if (isGitStatusOne(error)) return false;
    throw new Error(`git rev-parse failed: ${errorMessage(error)}`, {
      cause: error,
    });
  }
}

function parseGitList(bytes: Buffer, flag: string, strictPaths: boolean) {
  // Preserve a leading BOM when it is part of a filename.
  const text = strictPaths
    ? decodeUtf8Strict(bytes, `--${flag} path list`, { ignoreBOM: true })
    : bytes.toString("utf8");
  return text.split("\0").filter(Boolean);
}

export function scanGitChanged(
  root: string,
  ascii: boolean,
  manifest: Manifest | null,
): ScanResult {
  const overrides = readDisabledGitOverrides(root);
  const nulList = (args: string[]) =>
    parseGitList(runGit(root, args, overrides), "changed", Boolean(manifest));
  const trackedArgs = hasGitHead(root, overrides)
    ? [
        "diff",
        "--name-only",
        "-z",
        "--no-renames",
        "--no-ext-diff",
        "--no-textconv",
        "HEAD",
      ]
    : ["diff", "--cached", "--name-only", "-z", "--no-renames"];
  const tracked = nulList(trackedArgs);
  const untracked = nulList([
    "ls-files",
    "--others",
    "--exclude-standard",
    "-z",
  ]);
  const findings = [];
  let scanned = 0;
  for (const rel of [...new Set([...tracked, ...untracked])].sort()) {
    if (BINARY_EXTS.has(extname(rel).toLowerCase())) continue;
    const target = resolveGitWorktreeFile(root, rel);
    if (!target) continue;
    const bytes = readBoundedRegularBytes(target, "changed");
    if (bytes.includes(0)) continue;
    if (++scanned > MAX_DIR_FILES)
      throw new Error(`--changed: exceeds ${MAX_DIR_FILES} file limit`);
    const text = decodeUtf8Strict(bytes, rel);
    findings.push(...scanContent(text, extname(rel), rel, { ascii }));
    manifest?.checkFile(target, text);
  }
  return { scanned, findings };
}

export function scanGitRef(
  root: string,
  ref: string,
  ascii: boolean,
  manifest: Manifest | null,
): ScanResult {
  if (ref.startsWith("-")) throw new Error("--ref cannot start with '-'");
  const overrides = readDisabledGitOverrides(root);
  const entries = runGit(root, ["ls-tree", "-r", "-z", ref, "--"], overrides);
  const findings = [];
  let scanned = 0;
  for (const entry of parseGitList(entries, "ref", Boolean(manifest))) {
    const tab = entry.indexOf("\t");
    if (tab === -1) continue;
    const [mode, type, oid = ""] = entry.slice(0, tab).split(" ");
    const rel = entry.slice(tab + 1);
    if (type !== "blob" || (mode !== "100644" && mode !== "100755")) continue;
    if (!/^[0-9a-f]{40,64}$/i.test(oid)) continue;
    manifest?.markPresent(rel);
    if (BINARY_EXTS.has(extname(rel).toLowerCase())) continue;
    const bytes = runGit(root, ["cat-file", "blob", oid], overrides);
    if (bytes.length > MAX_TEXT_BYTES)
      throw new Error(
        `--ref: ${safeText(rel)} exceeds ${MAX_TEXT_BYTES} byte limit`,
      );
    if (bytes.includes(0)) continue;
    if (++scanned > MAX_DIR_FILES)
      throw new Error(`--ref: exceeds ${MAX_DIR_FILES} file limit`);
    const text = decodeUtf8Strict(bytes, rel);
    findings.push(...scanContent(text, extname(rel), rel, { ascii }));
    manifest?.checkFile(rel, text);
  }
  return { scanned, findings };
}
