#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { loadTypeScriptParser } from '../../mandarin-writing/scripts/lib/contracts.mjs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { readContracts } from '../../english-writing/scripts/lib/contracts.mjs';
import { loadMdxParser } from '../../english-writing/scripts/lib/mdx.mjs';
import { auditDictionary } from './lib/dictionary.mjs';
import { auditMdx, catalogPage } from './lib/mdx.mjs';

const docs = 'apps/docs';
const content = `${docs}/content/docs`;
const layouts = [`${docs}/src/lib/constants/layout-translations.ts`, `${docs}/src/lib/layout.shared.tsx`];
const charsetTest = `${docs}/test/ascii-purity.test.ts`;
const formatters = [`${docs}/src/lib/helpers/format-message.ts`, `${docs}/src/lib/format-message.ts`];
const inputLimitMiB = 8;
const inputLimit = inputLimitMiB * 1024 * 1024;
const scope = [`${content}/en`, `${content}/id`, `${docs}/src/lib`, charsetTest];
const usage = 'Usage: node check-indonesian-copy.mjs --changed | --ref <commit> [--strict]';
const isDictionary = (file) =>
  layouts.includes(file) || /^apps\/docs\/src\/lib\/(?:constants\/)?[a-z-]+-translations\.ts$/.test(file);
const isPage = (file) => /^apps\/docs\/content\/docs\/(?:en|id)\/.+\.mdx$/s.test(file);
const nulPaths = (value) => value.toString('utf8').split('\0').filter(Boolean);
const diagnosticText = (value) => JSON.stringify(String(value ?? '')).replace(
  /[^\x20-\x7e]/g,
  (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
);

function git(cwd, args) {
  const options = ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'diff.autoRefreshIndex=false'];
  return execFileSync('git', [...options, ...args], {
    cwd,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function verifyWorktreeSegments(root, file) {
  const parts = file.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Expected a path inside the repository');
  }
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    cur = join(cur, parts[i]);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return 'missing';
    if (st.isSymbolicLink()) throw new Error('Expected a regular file without symlinks');
    if (i < parts.length - 1 && !st.isDirectory()) return 'notdir';
  }
  return 'ok';
}

function checkInputSize(size) {
  if (!Number.isSafeInteger(size) || size < 0) throw new Error('Invalid input size');
  if (size > inputLimit) throw new Error(`File exceeds the ${inputLimitMiB} MiB input limit`);
}

function readWorktreeFile(path) {
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  const fd = openSync(path, flags);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error('Expected a regular file without symlinks');
    checkInputSize(stat.size);
    // One extra byte detects growth without allocating beyond the checked size.
    const bytes = Buffer.allocUnsafe(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    if (offset !== stat.size) throw new Error('File size changed while checking');
    return bytes.subarray(0, offset);
  } finally {
    closeSync(fd);
  }
}

function worktreeReaders(root) {
  const regularPath = (file) => {
    const status = verifyWorktreeSegments(root, file);
    if (status === 'missing' || status === 'notdir') return null;
    const fullPath = join(root, file);
    try {
      const stat = lstatSync(fullPath, { throwIfNoEntry: false });
      if (!stat) return null;
      if (!stat.isFile()) throw new Error('Expected a regular file without symlinks');
      const resolved = realpathSync(fullPath);
      if (resolved !== fullPath || relative(root, resolved).startsWith('..')) {
        throw new Error('Expected a regular file without symlinks');
      }
      return fullPath;
    } catch (error) {
      if ((error.code === 'ENOENT' || error.code === 'ENOTDIR') && verifyWorktreeSegments(root, file) !== 'ok') {
        return null;
      }
      throw error;
    }
  };
  return {
    exists: (file) => regularPath(file) !== null,
    read: (file) => {
      const path = regularPath(file);
      return path === null ? null : readWorktreeFile(path);
    },
  };
}

function snapshotReaders(root, ref) {
  const paths = new Map(nulPaths(git(root, ['ls-tree', '-r', '-z', ref, '--', ...scope, catalogPage]))
    .map((entry) => {
      const tab = entry.indexOf('\t');
      return [entry.slice(tab + 1), entry.slice(0, tab).split(' ')];
    }));
  const regularBlob = (file) => {
    const [mode, type, object] = paths.get(file) ?? [];
    if (!mode) return null;
    if (type !== 'blob' || !['100644', '100755'].includes(mode)) {
      throw new Error('Expected a regular file in the snapshot');
    }
    return object;
  };
  return {
    files: [...paths.keys()],
    exists: (file) => regularBlob(file) !== null,
    read: (file) => {
      const object = regularBlob(file);
      if (object === null) return null;
      const size = git(root, ['cat-file', '-s', object]).toString('ascii').trim();
      checkInputSize(Number(size));
      return git(root, ['cat-file', 'blob', object]);
    },
  };
}

function selectInputs(root, ref) {
  if (ref) return snapshotReaders(root, ref);
  const diff = ['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--no-textconv'];
  const staged = nulPaths(git(root, [...diff, '--cached', 'HEAD', '--', ...scope]));
  const unstaged = nulPaths(git(root, [...diff, '--', ...scope]));
  const untracked = nulPaths(git(root, ['ls-files', '--others', '--exclude-standard', '-z', '--', ...scope]));
  const files = new Set([...staged, ...unstaged, ...untracked]);
  if (files.has(charsetTest) || formatters.some((file) => files.has(file))) {
    for (const file of nulPaths(git(root, ['ls-files', '--cached', '-z', '--', ...scope]))) {
      files.add(file);
    }
  }
  return { files: [...files], ...worktreeReaders(root) };
}

async function tryCheck(report, file, check) {
  if (/[^\x20-\x7e]/.test(file)) {
    report('FAIL', file, 'File path contains non-ASCII or control characters');
    return;
  }
  try {
    await check();
  } catch (error) {
    report('UNAVAILABLE', file, error.message);
  }
}

function parseArgs(args) {
  if (args.length === 1 && args[0] === '--help') return { help: true };
  let mode = null;
  let refArg = null;
  let strict = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--changed') {
      if (mode) return null;
      mode = 'changed';
    } else if (arg === '--strict') {
      if (strict) return null;
      strict = true;
    } else if (arg === '--ref') {
      const next = args[i + 1];
      if (mode || !next || next.startsWith('-')) return null;
      mode = 'ref';
      refArg = next;
      i++;
    } else {
      return null;
    }
  }
  return mode ? { help: false, mode, refArg, strict } : null;
}

async function inspectDictionary(file, read, contracts, report) {
  const bytes = read(file);
  if (!bytes) return;
  contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
  await auditDictionary(contracts, file, bytes.toString('utf8'), layouts.includes(file), report);
}

function inspectPair(page, { read, exists }, contracts, parser, report) {
  const enFile = `${content}/en/${page}`;
  const idFile = `${content}/id/${page}`;
  const en = read(enFile);
  const id = read(idFile);
  if (!en && !id) return;
  if (!en || !id) report('FAIL', idFile, `Missing ${en ? 'id' : 'en'} MDX peer`);
  if (en) contracts.checkEncoding(enFile.slice(docs.length + 1), en, report, enFile);
  if (id) contracts.checkEncoding(idFile.slice(docs.length + 1), id, report, idFile);
  if (en && id && parser) auditMdx(parser, enFile, idFile, en.toString('utf8'), id.toString('utf8'), exists, report);
}

async function inspect(inputs, contracts, parser, report) {
  const { files, read } = inputs;
  const pairs = new Set(files.filter(isPage).map((file) => file.slice(content.length + 4)));
  const dictionaries = files.filter(isDictionary);
  for (const file of dictionaries) {
    await tryCheck(report, file, () => inspectDictionary(file, read, contracts, report));
  }
  for (const page of pairs) {
    await tryCheck(report, `${content}/id/${page}`, () => inspectPair(page, inputs, contracts, parser, report));
  }
  return { pairs: pairs.size, dictionaries: dictionaries.length };
}

function emitSummary(diagnostics, pairs, dictionaries) {
  const totals = { FAIL: 0, WARN: 0, UNAVAILABLE: 0 };
  for (const { status, file, message } of diagnostics) {
    totals[status]++;
    if (totals[status] <= 8) console.log(`${status} ${diagnosticText(file)} ${diagnosticText(message)}`);
  }
  for (const status of ['FAIL', 'WARN', 'UNAVAILABLE']) {
    if (totals[status] > 8) console.log(`... ${totals[status] - 8} more ${status} diagnostic(s) omitted`);
  }
  console.log(`Checked ${pairs} en/id MDX pair(s), ${dictionaries} dictionary candidate(s): ` +
    `${totals.FAIL} FAIL, ${totals.WARN} WARN, ${totals.UNAVAILABLE} UNAVAILABLE`);
  return totals.FAIL || totals.UNAVAILABLE ? 1 : 0;
}

async function main(args) {
  const parsed = parseArgs(args);
  if (!parsed) {
    console.error(usage);
    return 2;
  }
  if (parsed.help) {
    console.log(usage);
    return 0;
  }
  const root = realpathSync(git(process.cwd(), ['rev-parse', '--show-toplevel']).toString('utf8').replace(/\n$/, ''));
  let ref;
  if (parsed.mode === 'ref') {
    try {
      ref = git(root, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${parsed.refArg}^{commit}`])
        .toString('ascii')
        .trim();
    } catch {
      // Invalid git commit references map cleanly to CLI exit code 2.
      console.error('Invalid Git commit reference.');
      return 2;
    }
  }
  const inputs = selectInputs(root, ref);
  const required = (...paths) => {
    for (const file of paths) {
      const bytes = inputs.read(file);
      if (bytes) return bytes.toString('utf8');
    }
    throw new Error(`Missing ${paths.join(' or ')}`);
  };
  const diagnostics = [];
  const report = (status, file, message) =>
    diagnostics.push({ status: parsed.strict && status === 'WARN' ? 'FAIL' : status, file, message });
  const packageRequire = createRequire(join(root, docs, 'package.json'));
  const { api, ast } = await loadTypeScriptParser(packageRequire);
  try {
    const contracts = await readContracts(api, ast, required(charsetTest), required(...formatters));
    let parser;
    if (inputs.files.some(isPage)) {
      try {
        parser = await loadMdxParser(packageRequire);
      } catch {
        // Missing docs MDX dependencies surface as an UNAVAILABLE diagnostic instead of crashing.
        report('UNAVAILABLE', 'MDX parser', 'Install the repository docs dependencies to check MDX structure.');
      }
    }
    const { pairs, dictionaries } = await inspect(inputs, contracts, parser, report);
    return emitSummary(diagnostics, pairs, dictionaries);
  } finally {
    await api[Symbol.asyncDispose]();
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`UNAVAILABLE ${diagnosticText(error.message)}`);
  process.exitCode = 1;
}
