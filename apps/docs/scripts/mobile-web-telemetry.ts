// Mobile Web Wasm telemetry runner for apps/docs.
//
// Combines the flutter-expert bundle audit (`analyze_web_bundle.mts`) and
// Mobile Blink CDP profiler (`profile_mobile_web.mts`) with argument-array
// execution (no shell), zod validation, and non-blocking frame-timing output
// so shared CI runners do not flake on CPU throttling jitter.
import { spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { z } from 'zod';

const ByteTotalsSchema = z.object({
  rawBytes: z.number(),
  gzipBytes: z.number(),
  brotliBytes: z.number(),
});

const FindingSchema = z.object({
  severity: z.string(),
  message: z.string(),
});

export const BundleReportSchema = z.object({
  dir: z.string(),
  status: z.enum(['PASS', 'WARN', 'FAIL']),
  wasmReady: z.boolean(),
  hasContentHash: z.boolean(),
  usesLocalRuntime: z.boolean(),
  appCoreTotals: ByteTotalsSchema,
  initialStartupTotals: ByteTotalsSchema,
  bundledRuntimeTotals: ByteTotalsSchema,
  findings: z.array(FindingSchema),
});

export type BundleReport = z.infer<typeof BundleReportSchema>;

export const MobileProfileReportSchema = z.object({
  targetUrl: z.string(),
  device: z.object({
    name: z.string(),
    width: z.number(),
    height: z.number(),
    dpr: z.number(),
  }),
  cpuRate: z.number(),
  networkPreset: z.string(),
  requestCount: z.number(),
  failedRequests: z.array(
    z.object({
      url: z.string().optional(),
      reason: z.string().optional(),
    })
  ),
  consoleErrors: z.array(z.string()),
  totalTransferBytes: z.number(),
  transferBreakdown: z.object({
    appBytes: z.number(),
    runtimeBytes: z.number(),
    fontBytes: z.number(),
    imageBytes: z.number(),
    otherBytes: z.number(),
    fallbackFontRequests: z.number(),
  }),
  snapshot: z.object({
    renderer: z.string(),
    crossOriginIsolated: z.boolean(),
    horizontalOverflowPx: z.number(),
    flutterDetectedAtMs: z.number().nullable(),
    firstSceneAtMs: z.number().nullable(),
    flutterFirstFrameMs: z.number().nullable(),
    rafStats: z.object({
      frameCount: z.number(),
      avgFps: z.number(),
      p50Ms: z.number(),
      p95Ms: z.number(),
      p99Ms: z.number(),
      maxMs: z.number(),
      droppedOver20Ms: z.number(),
      jankOver33Ms: z.number(),
      severeOver50Ms: z.number(),
    }),
    longTasks: z.array(z.object({ durationMs: z.number() })),
  }),
  evaluation: z.object({
    status: z.enum(['PASS', 'WARN', 'FAIL']),
    findings: z.array(FindingSchema),
  }),
});

export type MobileProfileReport = z.infer<typeof MobileProfileReportSchema>;

export interface Verdict {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export interface CliOptions {
  bundleOnly: boolean;
  skipBundleAudit: boolean;
  waitMs: number;
  baseUrl: string | null;
  route: string;
  outDir: string;
}

const DEFAULT_ROUTE = '/en/docs/components';
const DEFAULT_WAIT_MS = 4000;
const MAX_WAIT_MS = 120_000;
const repoRoot = path.resolve(import.meta.dirname, '../../..');
const docsDir = path.resolve(import.meta.dirname, '..');
const skillScriptsDir = path.join(
  repoRoot,
  '.agents/skills/flutter-expert/scripts'
);

function readOptionValue(
  argv: readonly string[],
  index: number,
  flag: string
): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('-')) {
    throw new Error(`Option ${flag} requires a value.`);
  }
  return next;
}

function parseWaitMs(argv: readonly string[], index: number): number {
  const raw = argv[index + 1];
  if (raw === undefined || raw.length === 0 || raw.startsWith('--')) {
    throw new Error('Option --wait-ms requires a non-negative integer value.');
  }
  if (!/^\d+$/.test(raw)) {
    throw new Error(
      `Invalid --wait-ms value "${raw}": expected an integer between 0 and ${MAX_WAIT_MS}.`
    );
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_WAIT_MS) {
    throw new Error(
      `Invalid --wait-ms value "${raw}": expected an integer between 0 and ${MAX_WAIT_MS}.`
    );
  }
  return value;
}

/** Parses script CLI flags with explicit validation. */
export function parseCliArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = {
    bundleOnly: false,
    skipBundleAudit: false,
    waitMs: DEFAULT_WAIT_MS,
    baseUrl: process.env.MOBILE_TELEMETRY_URL ?? null,
    route: DEFAULT_ROUTE,
    outDir: path.join(repoRoot, '.agents/tmp/mobile-web-telemetry'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--bundle-only') {
      opts.bundleOnly = true;
    } else if (arg === '--skip-bundle-audit') {
      opts.skipBundleAudit = true;
    } else if (arg === '--wait-ms') {
      opts.waitMs = parseWaitMs(argv, i);
      i += 1;
    } else if (arg === '--url') {
      opts.baseUrl = readOptionValue(argv, i, '--url');
      i += 1;
    } else if (arg === '--route') {
      const val = readOptionValue(argv, i, '--route');
      opts.route = val.startsWith('/') ? val : `/${val}`;
      i += 1;
    } else if (arg === '--out-dir') {
      opts.outDir = path.resolve(
        docsDir,
        readOptionValue(argv, i, '--out-dir')
      );
      i += 1;
    } else if (arg !== undefined) {
      throw new Error(`Unknown or unexpected argument: ${arg}`);
    }
  }
  if (opts.bundleOnly && opts.skipBundleAudit) {
    throw new Error(
      'Cannot combine --bundle-only and --skip-bundle-audit (nothing to run).'
    );
  }
  if (
    !Number.isSafeInteger(opts.waitMs) ||
    Object.is(opts.waitMs, -0) ||
    opts.waitMs < 0 ||
    opts.waitMs > MAX_WAIT_MS
  ) {
    throw new Error(
      `Invalid waitMs value "${String(opts.waitMs)}": expected an integer between 0 and ${MAX_WAIT_MS}.`
    );
  }
  return opts;
}

/** Evaluates bundle telemetry; pruned `index.html` WARN is allowed. */
export function evaluateBundleReport(report: BundleReport): Verdict {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!report.wasmReady) errors.push('Flutter Wasm output is not ready.');
  if (!report.usesLocalRuntime) {
    errors.push('Flutter bundle does not use local self-hosted runtime.');
  }
  if (report.status === 'FAIL') {
    errors.push('analyze_web_bundle.mts reported FAIL status.');
  }
  for (const finding of report.findings) {
    if (finding.severity === 'FAIL') errors.push(finding.message);
    else if (finding.severity === 'WARN') warnings.push(finding.message);
  }
  return { ok: errors.length === 0, errors, warnings };
}

function isExpectedFavicon404(req: { url?: string; reason?: string }): boolean {
  return Boolean(
    req.url &&
    /\/favicon\.ico(?:$|\?)/.test(req.url) &&
    req.reason === 'HTTP 404'
  );
}

/**
 * Evaluates Mobile Blink telemetry; fails only on boot, renderer, console, or
 * failed-request errors while keeping CPU-throttled timing non-blocking.
 */
export function evaluateMobileProfileReport(
  report: MobileProfileReport
): Verdict {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { snapshot, consoleErrors, failedRequests } = report;

  if (snapshot.flutterDetectedAtMs === null) {
    errors.push('Flutter Web root failed to mount on Mobile Blink.');
  }
  if (snapshot.renderer !== 'skwasm-wasm') {
    errors.push(`Expected skwasm-wasm renderer, got "${snapshot.renderer}".`);
  }

  const favicon404Count = failedRequests.filter(isExpectedFavicon404).length;
  const unexpectedFailed = failedRequests.filter(
    (req) => !isExpectedFavicon404(req)
  );
  const resource404Errors = consoleErrors.filter((msg) =>
    msg.includes('status of 404 (Not Found)')
  );
  const otherConsoleErrors = consoleErrors.filter(
    (msg) => !msg.includes('status of 404 (Not Found)')
  );
  const unexpectedConsoleCount =
    otherConsoleErrors.length +
    Math.max(0, resource404Errors.length - favicon404Count);

  if (unexpectedConsoleCount > 0) {
    errors.push(`${unexpectedConsoleCount} runtime/console error(s) detected.`);
  }
  if (unexpectedFailed.length > 0) {
    errors.push(`${unexpectedFailed.length} failed network request(s).`);
  }
  if (snapshot.horizontalOverflowPx > 0) {
    warnings.push(
      `Mobile horizontal overflow: ${snapshot.horizontalOverflowPx}px.`
    );
  }
  for (const finding of report.evaluation.findings) {
    if (finding.severity === 'WARN' || finding.severity === 'FAIL') {
      warnings.push(`[${finding.severity}] ${finding.message}`);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

function toKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/** Formats a Markdown telemetry summary for stdout and GITHUB_STEP_SUMMARY. */
export function formatTelemetryMarkdown(input: {
  bundle?: BundleReport;
  bundleVerdict?: Verdict;
  profile?: MobileProfileReport;
  profileVerdict?: Verdict;
}): string {
  const { bundle, bundleVerdict, profile, profileVerdict } = input;
  const lines: string[] = ['## Mobile Web Wasm Telemetry', ''];
  if (bundle && bundleVerdict) {
    lines.push(
      `- **Bundle audit:** \`${bundle.status}\` (startup br: ${toKb(bundle.initialStartupTotals.brotliBytes)}, app core br: ${toKb(bundle.appCoreTotals.brotliBytes)}, runtime br: ${toKb(bundle.bundledRuntimeTotals.brotliBytes)})`
    );
    for (const warn of bundleVerdict.warnings) lines.push(`  - Note: ${warn}`);
    for (const err of bundleVerdict.errors) lines.push(`  - Error: ${err}`);
  } else {
    lines.push('- **Bundle audit:** skipped');
  }

  if (profile && profileVerdict) {
    const s = profile.snapshot;
    lines.push(
      `- **Mobile Blink (${profile.device.name}, ${profile.cpuRate}x CPU, ${profile.networkPreset}):** renderer \`${s.renderer}\` | transfer ${toKb(profile.totalTransferBytes)} | p95 frame ${s.rafStats.p95Ms} ms (${s.rafStats.avgFps} FPS, >50ms jank: ${s.rafStats.severeOver50Ms}) | console errors: ${profile.consoleErrors.length}, failed requests: ${profile.failedRequests.length}`
    );
    for (const warn of profileVerdict.warnings)
      lines.push(`  - Metric: ${warn}`);
    for (const err of profileVerdict.errors) lines.push(`  - Error: ${err}`);
  }
  return `${lines.join('\n')}\n`;
}

function runBundleAudit(): BundleReport {
  const bundleDir = path.join(docsDir, 'public/flutter');
  if (!existsSync(path.join(bundleDir, 'flutter_bootstrap.js'))) {
    throw new Error(
      'public/flutter/flutter_bootstrap.js not found; run "bun run flutter:build" first.'
    );
  }
  const scriptPath = path.join(skillScriptsDir, 'analyze_web_bundle.mts');
  const res = spawnSync(
    process.execPath,
    [scriptPath, bundleDir, '--fail-on', 'fail', '--json'],
    { cwd: docsDir, encoding: 'utf-8' }
  );
  if (res.error) throw res.error;
  if (res.status !== 0 && !res.stdout.trim()) {
    throw new Error(`analyze_web_bundle.mts failed: ${res.stderr}`);
  }
  const parsed: unknown = JSON.parse(res.stdout);
  return BundleReportSchema.parse(parsed);
}

async function allocatePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Failed to allocate TCP port.'));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForServer(
  url: string,
  childExit: Promise<string>,
  timeoutMs = 30_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const outcome = await Promise.race([
      childExit.then((reason) => ({ exited: true as const, reason })),
      fetch(url)
        .then((res) => ({ exited: false as const, ok: res.ok }))
        .catch(() => ({ exited: false as const, ok: false })),
    ]);
    if (outcome.exited) {
      throw new Error(`Docs server exited before ready: ${outcome.reason}`);
    }
    if (outcome.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Timed out waiting for docs server at ${url}`);
}

async function resolveChromePath(): Promise<string | null> {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    const pw = await import('@playwright/test');
    const candidate = pw.chromium.executablePath();
    if (candidate && existsSync(candidate)) return candidate;
  } catch {
    // Fall back to profile_mobile_web.mts default Chrome discovery.
  }
  return null;
}

/** Selects software WebGL for the headless Linux runner. */
export function chromeWrapperSource(
  chromePath: string,
  noSandbox = false
): string {
  const quotedPath = `'${chromePath.replaceAll("'", "'\\''")}'`;
  const flags = noSandbox ? ' --no-sandbox' : '';
  return `#!/bin/sh\nexec ${quotedPath} --use-angle=swiftshader${flags} "$@"\n`;
}

function runProfiler(args: string[], chromePath: string | null) {
  const run = (profileArgs: string[]) =>
    spawnSync(process.execPath, profileArgs, {
      cwd: docsDir,
      encoding: 'utf-8',
    });
  if (!chromePath) return run(args);
  if (process.platform !== 'linux') {
    return run([...args, '--chrome-path', chromePath]);
  }

  const wrapperDir = mkdtempSync(path.join(tmpdir(), 'justui-chrome-'));
  const wrapperPath = path.join(wrapperDir, 'chrome-wrapper.sh');
  const writeWrapper = (noSandbox = false) => {
    writeFileSync(wrapperPath, chromeWrapperSource(chromePath, noSandbox), {
      encoding: 'utf-8',
      mode: 0o700,
    });
    chmodSync(wrapperPath, 0o700);
  };
  try {
    // Recent Chromium needs an explicit software renderer on GPU-less runners.
    // Keep the sandbox enabled unless the local host cannot provide one.
    writeWrapper();
    const profileArgs = [...args, '--chrome-path', wrapperPath];
    const res = run(profileArgs);
    if (
      !res.error &&
      res.status !== 0 &&
      !res.stdout.trim() &&
      /No usable sandbox|setuid sandbox/i.test(res.stderr)
    ) {
      writeWrapper(true);
      return run(profileArgs);
    }
    return res;
  } finally {
    rmSync(wrapperDir, { recursive: true, force: true });
  }
}

/** Builds CLI arguments for `profile_mobile_web.mts`. */
export function buildMobileProfilerArgs(
  scriptPath: string,
  targetUrl: string,
  waitMs: number
): string[] {
  return [
    scriptPath,
    '--url',
    targetUrl,
    '--device',
    'mid-android',
    '--cpu',
    '4',
    '--network',
    '4g',
    '--scroll-sweeps',
    '3',
    '--wait-ms',
    String(waitMs),
    '--fail-on',
    'none',
    '--json',
  ];
}

async function runMobileProfiler(
  targetUrl: string,
  waitMs: number
): Promise<MobileProfileReport> {
  const scriptPath = path.join(skillScriptsDir, 'profile_mobile_web.mts');
  const args = buildMobileProfilerArgs(scriptPath, targetUrl, waitMs);
  const res = runProfiler(args, await resolveChromePath());
  if (res.error) throw res.error;
  if (res.status !== 0 && !res.stdout.trim()) {
    throw new Error(`profile_mobile_web.mts failed: ${res.stderr}`);
  }
  const parsed: unknown = JSON.parse(res.stdout);
  return MobileProfileReportSchema.parse(parsed);
}

async function withDocsServer<T>(
  baseUrl: string | null,
  route: string,
  task: (targetUrl: string) => Promise<T>
): Promise<T> {
  if (baseUrl) {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    return task(`${cleanBase}${route}`);
  }
  const port = await allocatePort();
  const targetUrl = `http://127.0.0.1:${port}${route}`;
  const child = spawn(
    'bun',
    ['run', 'start', '--', '-H', '127.0.0.1', '-p', String(port)],
    { cwd: docsDir, detached: true, stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let stderrTail = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrTail = (stderrTail + chunk.toString('utf-8')).slice(-1000);
  });
  const childExit = new Promise<string>((resolve) => {
    child.once('error', (err) => resolve(err.message));
    child.once('exit', (code) =>
      resolve(`exit code ${code ?? 'null'} (${stderrTail.trim()})`)
    );
  });
  try {
    await waitForServer(targetUrl, childExit);
    return await task(targetUrl);
  } finally {
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
    }
  }
}

/** Injectable stage runners for `runTelemetry`. */
export interface TelemetryRunners {
  runBundleAudit: () => BundleReport;
  runProfile: (waitMs: number) => Promise<MobileProfileReport>;
  ensureDir?: (dirPath: string) => void;
  writeFile?: (filePath: string, content: string) => void;
}

/** Runs configured telemetry stages and returns the summary and verdict. */
export async function runTelemetry(
  opts: CliOptions,
  runners: TelemetryRunners
): Promise<{ ok: boolean; summary: string }> {
  if (opts.bundleOnly && opts.skipBundleAudit) {
    throw new Error(
      'Cannot combine --bundle-only and --skip-bundle-audit (nothing to run).'
    );
  }
  if (
    !Number.isSafeInteger(opts.waitMs) ||
    Object.is(opts.waitMs, -0) ||
    opts.waitMs < 0 ||
    opts.waitMs > MAX_WAIT_MS
  ) {
    throw new Error(
      `Invalid waitMs value "${String(opts.waitMs)}": expected an integer between 0 and ${MAX_WAIT_MS}.`
    );
  }
  const ensureDir =
    runners.ensureDir ??
    ((dirPath: string) => {
      mkdirSync(dirPath, { recursive: true });
    });
  const writeFile =
    runners.writeFile ??
    ((filePath: string, content: string) => {
      writeFileSync(filePath, content);
    });
  ensureDir(opts.outDir);

  let bundle: BundleReport | undefined;
  let bundleVerdict: Verdict | undefined;
  if (!opts.skipBundleAudit) {
    bundle = runners.runBundleAudit();
    bundleVerdict = evaluateBundleReport(bundle);
    writeFile(
      path.join(opts.outDir, 'bundle-report.json'),
      JSON.stringify(bundle, null, 2)
    );
  }

  let profile: MobileProfileReport | undefined;
  let profileVerdict: Verdict | undefined;
  if (!opts.bundleOnly) {
    profile = await runners.runProfile(opts.waitMs);
    profileVerdict = evaluateMobileProfileReport(profile);
    writeFile(
      path.join(opts.outDir, 'mobile-profile.json'),
      JSON.stringify(profile, null, 2)
    );
  }

  const summary = formatTelemetryMarkdown({
    bundle,
    bundleVerdict,
    profile,
    profileVerdict,
  });
  const ok =
    (bundleVerdict ? bundleVerdict.ok : true) &&
    (profileVerdict ? profileVerdict.ok : true);
  return { ok, summary };
}

async function main(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2));
  const { ok, summary } = await runTelemetry(opts, {
    runBundleAudit,
    runProfile: (waitMs) =>
      withDocsServer(opts.baseUrl, opts.route, (targetUrl) =>
        runMobileProfiler(targetUrl, waitMs)
      ),
  });
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
  if (!ok) process.exit(1);
}

if (import.meta.main) {
  void main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
