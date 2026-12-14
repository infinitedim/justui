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
import { scanContent } from "./scanner.mjs";
import { safeText } from "./unicode.mjs";

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_MANIFEST_BYTES = 1024 * 1024;
const MAX_DIR_FILES = 5000;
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
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".zip", ".gz", ".tar",
  ".tgz", ".wasm", ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".exe",
  ".bin", ".so", ".dylib",
]);

export function readBoundedRegularBytes(filePath, flag, maxBytes = MAX_TEXT_BYTES) {
  let fd = -1;
  try {
    const linkInfo = lstatSync(filePath);
    if (linkInfo.isSymbolicLink() || !linkInfo.isFile()) {
      throw new Error("expected a regular non-symlink file");
    }
    fd = openSync(filePath, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.dev !== linkInfo.dev || stat.ino !== linkInfo.ino) {
      throw new Error("file changed before reading");
    }
    if (stat.size > maxBytes) throw new Error(`file exceeds ${maxBytes} byte limit`);
    const buf = Buffer.allocUnsafe(stat.size);
    let offset = 0;
    while (offset < stat.size) {
      const n = readSync(fd, buf, offset, stat.size - offset, null);
      if (n === 0) throw new Error("file shrank while reading");
      offset += n;
    }
    if (readSync(fd, Buffer.allocUnsafe(1), 0, 1, null) !== 0) {
      throw new Error("file grew while reading");
    }
    return buf;
  } catch (error) {
    throw new Error(`--${flag}: ${error.code ?? error.message}`, { cause: error });
  } finally {
    if (fd !== -1) closeSync(fd);
  }
}

export function decodeUtf8Strict(buf, label) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    return decoder.decode(buf);
  } catch (error) {
    throw new Error(`${label}: invalid UTF-8`, { cause: error });
  }
}

export function readRegularUtf8(filePath, flag, maxBytes = MAX_TEXT_BYTES) {
  return decodeUtf8Strict(readBoundedRegularBytes(filePath, flag, maxBytes), `--${flag}`);
}

export async function readBoundedStdin() {
  const chunks = [];
  let total = 0;
  for await (const chunk of process.stdin) {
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

export function collectDirectoryFiles(dirPath) {
  const rootStat = lstatSync(dirPath, { throwIfNoEntry: false });
  if (!rootStat || rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error("--dir: expected a regular non-symlink directory");
  }
  const rootReal = realpathSync(dirPath);
  const files = [];
  const walk = (cur) => {
    const entries = readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = join(cur, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(full);
      } else if (st.isFile() && !BINARY_EXTS.has(extname(entry.name).toLowerCase())) {
        if (files.length >= MAX_DIR_FILES) throw new Error(`--dir: exceeds ${MAX_DIR_FILES} file limit`);
        files.push({ display: relative(rootReal, full) || entry.name, path: full });
      }
    }
  };
  walk(rootReal);
  return files;
}

function runGit(root, args) {
  const prefix = ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "diff.autoRefreshIndex=false"];
  try {
    return execFileSync("git", [...prefix, ...args], {
      cwd: root,
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const detail = error.stderr?.toString("utf8").trim() || error.message;
    throw new Error(`git failed: ${detail}`, { cause: error });
  }
}

export function resolveGitRoot(rootArg) {
  const candidate = resolve(rootArg ?? process.cwd());
  const st = lstatSync(candidate, { throwIfNoEntry: false });
  if (!st || st.isSymbolicLink() || !st.isDirectory()) {
    throw new Error("--root: expected a regular non-symlink directory");
  }
  const top = runGit(realpathSync(candidate), ["rev-parse", "--show-toplevel"]).toString("utf8").trim();
  return realpathSync(top);
}

function resolveGitWorktreeFile(root, rel) {
  const segments = rel.split("/").filter(Boolean);
  let cur = root;
  for (let i = 0; i < segments.length; i++) {
    if (segments[i] === "." || segments[i] === "..") {
      throw new Error(`--changed: invalid worktree path ${safeText(rel)}`);
    }
    cur = join(cur, segments[i]);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return null;
    if (st.isSymbolicLink()) throw new Error(`--changed: symlink disallowed at ${safeText(rel)}`);
    if (i < segments.length - 1 && !st.isDirectory()) return null;
    if (i === segments.length - 1 && !st.isFile()) return null;
  }
  const realTarget = realpathSync(cur);
  const relFromRoot = relative(root, realTarget);
  if (!relFromRoot || relFromRoot === ".." || relFromRoot.startsWith("../") || isAbsolute(relFromRoot)) {
    throw new Error(`--changed: path escapes git root at ${safeText(rel)}`);
  }
  return realTarget;
}

export function scanGitChanged(root, ascii) {
  const nulList = (args) => runGit(root, args).toString("utf8").split("\0").filter(Boolean);
  const tracked = nulList(["diff", "--name-only", "-z", "--no-renames", "--no-ext-diff", "--no-textconv", "HEAD"]);
  const untracked = nulList(["ls-files", "--others", "--exclude-standard", "-z"]);
  const findings = [];
  let scanned = 0;
  for (const rel of [...new Set([...tracked, ...untracked])].sort()) {
    if (BINARY_EXTS.has(extname(rel).toLowerCase())) continue;
    const target = resolveGitWorktreeFile(root, rel);
    if (!target) continue;
    const bytes = readBoundedRegularBytes(target, "changed");
    if (bytes.includes(0)) continue;
    scanned++;
    findings.push(...scanContent(decodeUtf8Strict(bytes, rel), extname(rel), rel, { ascii }));
  }
  return { scanned, findings };
}

export function scanGitRef(root, ref, ascii) {
  if (ref.startsWith("-")) throw new Error("--ref cannot start with '-'");
  const raw = runGit(root, ["ls-tree", "-r", "-z", ref, "--"]).toString("utf8").split("\0").filter(Boolean);
  const findings = [];
  let scanned = 0;
  for (const entry of raw) {
    const tab = entry.indexOf("\t");
    if (tab === -1) continue;
    const [mode, type, oid] = entry.slice(0, tab).split(" ");
    const rel = entry.slice(tab + 1);
    if (type !== "blob" || (mode !== "100644" && mode !== "100755")) continue;
    if (!/^[0-9a-f]{40,64}$/i.test(oid) || BINARY_EXTS.has(extname(rel).toLowerCase())) continue;
    const bytes = runGit(root, ["cat-file", "blob", oid]);
    if (bytes.length > MAX_TEXT_BYTES) throw new Error(`--ref: ${safeText(rel)} exceeds ${MAX_TEXT_BYTES} byte limit`);
    if (bytes.includes(0)) continue;
    scanned++;
    findings.push(...scanContent(decodeUtf8Strict(bytes, rel), extname(rel), rel, { ascii }));
  }
  return { scanned, findings };
}
