#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const schemaVersion = 1;
const artifactNames = ['binary', 'archive'];
const maxConfigBytes = 1024 * 1024;
const budgetKeys = ['warnBytes', 'failBytes', 'warnGrowthPercent', 'failGrowthPercent'];
const statusOrder = ['FAIL', 'WARN', 'INCONCLUSIVE', 'UNAVAILABLE', 'PASS', 'SKIP'];
const options = {
  binary: { type: 'string' },
  archive: { type: 'string' },
  context: { type: 'string' },
  baseline: { type: 'string' },
  budgets: { type: 'string' },
  'fail-on': { type: 'string', default: 'none' },
  json: { type: 'boolean' },
  help: { type: 'boolean' },
};

const usage = `Usage: node analyze_rust_binary.mjs --binary FILE [options]

  --archive FILE           Measure the actual distribution archive too
  --context ID             Use the same build context ID for comparable reports
  --baseline REPORT.json   Compare with a previous JSON report
  --budgets BUDGETS.json    Apply optional binary and archive size policies
  --fail-on none|fail|warn  Select the budget exit gate (default none)
  --json                   Write JSON to stdout (default Markdown)
  --help                   Show usage

Exit codes: 0 report written, 1 budget gate, 2 input or I/O error,
3 required evidence missing.
`;

function readOptions(args) {
  let parsed;
  try {
    parsed = parseArgs({ args, options, tokens: true });
  } catch {
    throw new Error('invalid arguments, see --help');
  }
  const seen = new Set();
  for (const token of parsed.tokens) {
    if (seen.has(token.name)) throw new Error(`--${token.name} was supplied more than once`);
    seen.add(token.name);
  }

  const values = parsed.values;
  if (values.help) return values;
  if (!values.binary) throw new Error('--binary requires a file');
  for (const name of ['archive', 'baseline', 'budgets']) {
    if (values[name] === '') throw new Error(`--${name} requires a file`);
  }
  if (values.context !== undefined && values.context.trim() === '') {
    throw new Error('--context requires a nonempty ID');
  }
  if (!['none', 'fail', 'warn'].includes(values['fail-on'])) {
    throw new Error('--fail-on must be none, fail, or warn');
  }
  return values;
}

function sameSnapshot(first, second) {
  return first.dev === second.dev && first.ino === second.ino && first.size === second.size
    && first.mtimeNs === second.mtimeNs && first.ctimeNs === second.ctimeNs;
}

async function readChunks(file, size, consume) {
  const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, Math.max(size, 1)));
  let remaining = size;
  while (remaining > 0) {
    const { bytesRead } = await file.read(buffer, 0, Math.min(remaining, buffer.length));
    if (bytesRead === 0) throw new Error('file changed while reading');
    consume(buffer.subarray(0, bytesRead));
    remaining -= bytesRead;
  }
  const { bytesRead } = await file.read(buffer, 0, 1);
  if (bytesRead !== 0) throw new Error('file changed while reading');
}

async function readRegularFile(path, flag, inspect) {
  try {
    const found = await stat(path, { bigint: true });
    if (!found.isFile()) throw new Error('expected a regular file');

    // A replacement FIFO must not block open on hosts that support this flag.
    const file = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
    try {
      const before = await file.stat({ bigint: true });
      if (!before.isFile() || !sameSnapshot(found, before)) {
        throw new Error('file changed before reading');
      }
      const size = Number(before.size);
      if (!Number.isSafeInteger(size)) throw new Error('file size exceeds the supported integer range');
      const result = await inspect(file, size);
      if (!sameSnapshot(before, await file.stat({ bigint: true }))) {
        throw new Error('file changed while reading');
      }
      return result;
    } finally {
      await file.close();
    }
  } catch (error) {
    throw new Error(`--${flag}: ${error.code ?? error.message}`, { cause: error });
  }
}

async function measureArtifact(path, flag) {
  if (path === undefined) return { bytes: null, sha256: null };
  return readRegularFile(path, flag, async (file, size) => {
    const digest = createHash('sha256');
    await readChunks(file, size, (chunk) => digest.update(chunk));
    return { bytes: size, sha256: digest.digest('hex') };
  });
}

async function readJson(path, flag) {
  return readRegularFile(path, flag, async (file, size) => {
    if (size > maxConfigBytes) throw new Error('JSON exceeds 1 MiB');
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let contents = '';
    await readChunks(file, size, (chunk) => {
      contents += decoder.decode(chunk, { stream: true });
    });
    contents += decoder.decode();
    try {
      return JSON.parse(contents);
    } catch (error) {
      throw new Error('invalid JSON', { cause: error });
    }
  });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isByteCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function readBudgetEntry(value, name) {
  if (!isObject(value) || Object.keys(value).some((key) => !budgetKeys.includes(key))) {
    throw new Error(`--budgets: invalid ${name} policy object`);
  }
  for (const key of budgetKeys) {
    if (!Object.hasOwn(value, key)) continue;
    const limit = value[key];
    if (!(key.endsWith('Bytes') ? isByteCount(limit) : Number.isFinite(limit) && limit >= 0)) {
      throw new Error(`--budgets: invalid ${name}.${key} limit`);
    }
  }
  if (value.failBytes < value.warnBytes || value.failGrowthPercent < value.warnGrowthPercent) {
    throw new Error(`--budgets: ${name} fail limit must be at least its warn limit`);
  }
  return value;
}

async function readBudgets(path) {
  if (path === undefined) return {};
  const value = await readJson(path, 'budgets');
  if (!isObject(value) || Object.keys(value).some((name) => !artifactNames.includes(name))) {
    throw new Error('--budgets: expected an object with binary or archive policies');
  }
  return Object.fromEntries(
    Object.entries(value).map(([name, budget]) => [name, readBudgetEntry(budget, name)]),
  );
}

function readBaselineBytes(artifact, name) {
  if (isObject(artifact)) {
    if (name === 'archive' && artifact.bytes === null && artifact.sha256 === null) return null;
    if (isByteCount(artifact.bytes) && typeof artifact.sha256 === 'string' && artifact.sha256.length === 64
      && /^[a-f0-9]{64}$/.test(artifact.sha256)) return artifact.bytes;
  }
  throw new Error(`--baseline: invalid ${name} measurement`);
}

async function readBaseline(path) {
  if (path === undefined) return null;
  const value = await readJson(path, 'baseline');
  if (!isObject(value) || value.schemaVersion !== schemaVersion) {
    throw new Error('--baseline: expected a schemaVersion 1 JSON report');
  }
  if (value.context !== null && !(typeof value.context === 'string' && value.context.trim())) {
    throw new Error('--baseline: invalid context');
  }
  if (!isObject(value.artifacts)) throw new Error('--baseline: missing artifact measurements');
  const bytes = Object.fromEntries(
    artifactNames.map((name) => [name, readBaselineBytes(value.artifacts[name], name)]),
  );
  return { context: value.context, bytes };
}

function unavailableComparison(state, reason) {
  return { state, reason, baselineBytes: null, deltaBytes: null, growthPercent: null };
}

function compare(name, bytes, context, baseline) {
  if (bytes === null) return unavailableComparison('UNAVAILABLE', 'artifact-unavailable');
  if (baseline === null) return unavailableComparison('SKIP', 'baseline-not-provided');
  if (context === null || baseline.context === null) {
    return unavailableComparison('INCONCLUSIVE', 'context-unavailable');
  }
  if (context !== baseline.context) return unavailableComparison('INCONCLUSIVE', 'context-mismatch');
  const baselineBytes = baseline.bytes[name];
  if (baselineBytes === null) return unavailableComparison('UNAVAILABLE', 'baseline-artifact-unavailable');
  const deltaBytes = bytes - baselineBytes;
  if (baselineBytes === 0) {
    return { ...unavailableComparison('INCONCLUSIVE', 'baseline-zero-bytes'), baselineBytes, deltaBytes };
  }
  return {
    state: 'COMPARABLE',
    reason: 'matching-context',
    baselineBytes,
    deltaBytes,
    growthPercent: (deltaBytes * 100) / baselineBytes,
  };
}

function evaluateLimit(value, warn, fail, unavailableStatus, unavailableReason) {
  const limits = { warn: warn ?? null, fail: fail ?? null };
  if (warn === undefined && fail === undefined) {
    return { status: 'SKIP', reason: 'budget-not-configured', ...limits };
  }
  if (value === null) return { status: unavailableStatus, reason: unavailableReason, ...limits };
  if (fail !== undefined && value > fail) {
    return { status: 'FAIL', reason: 'failure-limit-exceeded', ...limits };
  }
  if (warn !== undefined && value > warn) {
    return { status: 'WARN', reason: 'warning-limit-exceeded', ...limits };
  }
  return { status: 'PASS', reason: 'within-limit', ...limits };
}

async function analyzeArtifact(name, path, context, baseline, budget = {}) {
  const measurement = await measureArtifact(path, name);
  const comparison = compare(name, measurement.bytes, context, baseline);
  const { warnBytes, failBytes, warnGrowthPercent, failGrowthPercent } = budget;
  const checks = {
    absolute: evaluateLimit(measurement.bytes, warnBytes, failBytes, 'UNAVAILABLE', 'artifact-unavailable'),
    growth: evaluateLimit(
      comparison.growthPercent,
      warnGrowthPercent,
      failGrowthPercent,
      comparison.state === 'INCONCLUSIVE' ? 'INCONCLUSIVE' : 'UNAVAILABLE',
      comparison.reason,
    ),
  };
  return { ...measurement, comparison, checks };
}

async function analyze(values) {
  const budget = await readBudgets(values.budgets);
  const baseline = await readBaseline(values.baseline);
  const context = values.context ?? null;
  const artifacts = {};
  for (const name of artifactNames) {
    artifacts[name] = await analyzeArtifact(name, values[name], context, baseline, budget[name]);
  }
  const statuses = Object.values(artifacts).flatMap(({ checks }) => [checks.absolute.status, checks.growth.status]);
  return {
    schemaVersion,
    context,
    status: statusOrder.find((status) => statuses.includes(status)),
    missingRequiredEvidence: statuses.includes('UNAVAILABLE') || statuses.includes('INCONCLUSIVE'),
    artifacts,
  };
}

function renderMarkdown(report) {
  const lines = [
    '# Rust artifact report',
    '',
    `Overall status **${report.status}**`,
    `Required evidence missing **${report.missingRequiredEvidence ? 'yes' : 'no'}**`,
    '',
    '| Artifact | Bytes | SHA-256 | Delta bytes | Growth | Comparison |',
    '| --- | ---: | --- | ---: | ---: | --- |',
  ];
  for (const [name, item] of Object.entries(report.artifacts)) {
    const { comparison } = item;
    const growth = comparison.growthPercent === null ? '-' : `${comparison.growthPercent}%`;
    lines.push(`| ${name} | ${item.bytes ?? '-'} | ${item.sha256 ?? '-'} | ${comparison.deltaBytes ?? '-'} | ${growth} | ${comparison.state} (${comparison.reason}) |`);
  }
  lines.push('', '| Artifact | Budget | Status | Warn limit | Fail limit | Reason |', '| --- | --- | --- | ---: | ---: | --- |');
  for (const [name, { checks }] of Object.entries(report.artifacts)) {
    for (const [policy, check] of Object.entries(checks)) {
      const unit = policy === 'absolute' ? 'bytes' : '%';
      lines.push(`| ${name} | ${policy} (${unit}) | ${check.status} | ${check.warn ?? '-'} | ${check.fail ?? '-'} | ${check.reason} |`);
    }
  }
  return lines.join('\n') + '\n';
}

function reportExitCode(report, failOn) {
  if (report.missingRequiredEvidence) return 3;
  if (report.status === 'FAIL' && failOn !== 'none') return 1;
  if (report.status === 'WARN' && failOn === 'warn') return 1;
  return 0;
}

function writeStdout(text) {
  return new Promise((resolve, reject) => {
    process.stdout.once('error', reject);
    process.stdout.write(text, (error) => {
      if (error) {
        reject(error);
      } else {
        process.stdout.removeListener('error', reject);
        resolve();
      }
    });
  });
}

try {
  const values = readOptions(process.argv.slice(2));
  if (values.help) {
    await writeStdout(usage);
  } else {
    const report = await analyze(values);
    const output = values.json ? `${JSON.stringify(report, null, 2)}\n` : renderMarkdown(report);
    await writeStdout(output);
    process.exitCode = reportExitCode(report, values['fail-on']);
  }
} catch (error) {
  process.stderr.write(`analyze_rust_binary: ${error.code ?? error.message}\n`);
  process.exitCode = 2;
}
