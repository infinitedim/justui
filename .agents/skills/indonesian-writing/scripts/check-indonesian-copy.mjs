#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { readContracts } from '../../english-writing/scripts/lib/contracts.mjs';
import { loadMdxParser } from '../../english-writing/scripts/lib/mdx.mjs';
import { auditDictionary } from './lib/dictionary.mjs';
import { auditMdx } from './lib/mdx.mjs';

const docs = 'apps/docs';
const content = `${docs}/content/docs`;
const layout = `${docs}/src/lib/layout.shared.tsx`;
const charsetTest = `${docs}/test/ascii-purity.test.ts`;
const formatter = `${docs}/src/lib/format-message.ts`;
const scope = [`${content}/en`, `${content}/id`, `${docs}/src/lib`, charsetTest];
const usage = 'Usage: node check-indonesian-copy.mjs --changed | --ref <commit> [--strict]';
const isDictionary = (file) =>
  file === layout || /^apps\/docs\/src\/lib\/[a-z-]+-translations\.ts$/.test(file);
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

function worktreeReader(root) {
  return (file) => {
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
      return readFileSync(fullPath);
    } catch (error) {
      if ((error.code === 'ENOENT' || error.code === 'ENOTDIR') && verifyWorktreeSegments(root, file) !== 'ok') {
        return null;
      }
      throw error;
    }
  };
}

function selectInputs(root, ref) {
  if (ref) {
    const paths = new Map(nulPaths(git(root, ['ls-tree', '-r', '-z', ref, '--', ...scope]))
      .map((entry) => {
        const tab = entry.indexOf('\t');
        return [entry.slice(tab + 1), entry.slice(0, tab).split(' ')];
      }));
    const read = (file) => {
      const [mode, type, object] = paths.get(file) ?? [];
      if (!mode) return null;
      if (type !== 'blob' || !['100644', '100755'].includes(mode)) {
        throw new Error('Expected a regular file in the snapshot');
      }
      return git(root, ['cat-file', 'blob', object]);
    };
    return { files: [...paths.keys()], read };
  }
  const read = worktreeReader(root);
  const diff = ['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--no-textconv'];
  const staged = nulPaths(git(root, [...diff, '--cached', 'HEAD', '--', ...scope]));
  const unstaged = nulPaths(git(root, [...diff, '--', ...scope]));
  const untracked = nulPaths(git(root, ['ls-files', '--others', '--exclude-standard', '-z', '--', ...scope]));
  const files = new Set([...staged, ...unstaged, ...untracked]);
  if (files.has(charsetTest) || files.has(formatter)) {
    for (const file of nulPaths(git(root, ['ls-files', '--cached', '-z', '--', ...scope]))) {
      files.add(file);
    }
  }
  return { files: [...files], read };
}

function tryCheck(report, file, check) {
  if (/[^\x20-\x7e]/.test(file)) {
    report('FAIL', file, 'File path contains non-ASCII or control characters');
    return;
  }
  try {
    check();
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

function inspectDictionary(file, read, contracts, report) {
  const bytes = read(file);
  if (!bytes) return;
  contracts.checkEncoding(file.slice(docs.length + 1), bytes, report, file);
  auditDictionary(contracts, file, bytes.toString('utf8'), file === layout, report);
}

function inspectPair(page, read, contracts, parser, report) {
  const enFile = `${content}/en/${page}`;
  const idFile = `${content}/id/${page}`;
  const en = read(enFile);
  const id = read(idFile);
  if (!en && !id) return;
  if (!en || !id) report('FAIL', idFile, `Missing ${en ? 'id' : 'en'} MDX peer`);
  if (en) contracts.checkEncoding(enFile.slice(docs.length + 1), en, report, enFile);
  if (id) contracts.checkEncoding(idFile.slice(docs.length + 1), id, report, idFile);
  if (en && id && parser) auditMdx(parser, enFile, idFile, en.toString('utf8'), id.toString('utf8'), read, report);
}

function inspect(files, read, contracts, parser, report) {
  const pairs = new Set(files.filter(isPage).map((file) => file.slice(content.length + 4)));
  const dictionaries = files.filter(isDictionary);
  for (const file of dictionaries) {
    tryCheck(report, file, () => inspectDictionary(file, read, contracts, report));
  }
  for (const page of pairs) {
    tryCheck(report, `${content}/id/${page}`, () => inspectPair(page, read, contracts, parser, report));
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
  const { files, read } = selectInputs(root, ref);
  const required = (file) => {
    const bytes = read(file);
    if (!bytes) throw new Error(`Missing ${file}`);
    return bytes.toString('utf8');
  };
  const diagnostics = [];
  const report = (status, file, message) =>
    diagnostics.push({ status: parsed.strict && status === 'WARN' ? 'FAIL' : status, file, message });
  const packageRequire = createRequire(join(root, docs, 'package.json'));
  const contracts = readContracts(packageRequire('typescript'), required(charsetTest), required(formatter));
  let parser;
  if (files.some(isPage)) {
    try {
      parser = await loadMdxParser(packageRequire);
    } catch {
      // Missing docs MDX dependencies surface as an UNAVAILABLE diagnostic instead of crashing.
      report('UNAVAILABLE', 'MDX parser', 'Install the repository docs dependencies to check MDX structure.');
    }
  }
  const { pairs, dictionaries } = inspect(files, read, contracts, parser, report);
  return emitSummary(diagnostics, pairs, dictionaries);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`UNAVAILABLE ${diagnosticText(error.message)}`);
  process.exitCode = 1;
}
