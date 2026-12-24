import { describe, expect, it, vi } from 'vitest';
import {
  BundleReportSchema,
  MobileProfileReportSchema,
  buildMobileProfilerArgs,
  chromeWrapperSource,
  evaluateBundleReport,
  evaluateMobileProfileReport,
  formatTelemetryMarkdown,
  parseCliArgs,
  runTelemetry,
  type BundleReport,
  type MobileProfileReport,
} from '../scripts/mobile-web-telemetry';

function makeBundleReport(overrides: Partial<BundleReport> = {}): BundleReport {
  return {
    dir: '/tmp/public/flutter',
    status: 'WARN',
    wasmReady: true,
    hasContentHash: true,
    usesLocalRuntime: true,
    appCoreTotals: {
      rawBytes: 2048000,
      gzipBytes: 760000,
      brotliBytes: 690000,
    },
    initialStartupTotals: {
      rawBytes: 2900000,
      gzipBytes: 1150000,
      brotliBytes: 1040000,
    },
    bundledRuntimeTotals: {
      rawBytes: 8900000,
      gzipBytes: 3900000,
      brotliBytes: 3550000,
    },
    findings: [
      {
        severity: 'WARN',
        message: 'index.html: Missing index.html in build output.',
      },
    ],
    ...overrides,
  };
}

function makeMobileReport(
  overrides: Partial<MobileProfileReport> = {}
): MobileProfileReport {
  return {
    targetUrl: 'http://127.0.0.1:3000/en/docs/components',
    device: { name: 'mid-android', width: 390, height: 844, dpr: 3 },
    cpuRate: 4,
    networkPreset: '4g',
    requestCount: 18,
    failedRequests: [],
    consoleErrors: [],
    totalTransferBytes: 1200000,
    transferBreakdown: {
      appBytes: 700000,
      runtimeBytes: 350000,
      fontBytes: 120000,
      imageBytes: 0,
      otherBytes: 30000,
      fallbackFontRequests: 0,
    },
    snapshot: {
      renderer: 'skwasm-wasm',
      crossOriginIsolated: true,
      horizontalOverflowPx: 0,
      flutterDetectedAtMs: 850.5,
      firstSceneAtMs: 1120.0,
      flutterFirstFrameMs: null,
      rafStats: {
        frameCount: 120,
        avgFps: 56.2,
        p50Ms: 16.7,
        p95Ms: 28.4,
        p99Ms: 36.0,
        maxMs: 42.1,
        droppedOver20Ms: 6,
        jankOver33Ms: 2,
        severeOver50Ms: 0,
      },
      longTasks: [{ durationMs: 180 }],
    },
    evaluation: {
      status: 'WARN',
      findings: [
        {
          severity: 'WARN',
          message:
            'p95 frame time is 28.4 ms (> 24 ms target under mobile CPU throttling).',
        },
      ],
    },
    ...overrides,
  };
}

describe('mobile-web-telemetry schemas and CLI flags', () => {
  it('selects software ANGLE for headless Linux without disabling the sandbox by default', () => {
    const source = chromeWrapperSource("/path/with 'quote'/chrome");
    expect(source).toContain("'/path/with '\\''quote'\\''/chrome'");
    expect(source).toContain('--use-angle=swiftshader');
    expect(source).not.toContain('--no-sandbox');
    expect(chromeWrapperSource('/chrome', true)).toContain('--no-sandbox');
    expect(source).toContain('"$@"');
  });

  it('parses CLI flags cleanly and rejects unknown flags', () => {
    const parsed = parseCliArgs([
      '--bundle-only',
      '--url',
      'http://127.0.0.1:4100',
      '--route',
      'id/docs/components',
    ]);
    expect(parsed.bundleOnly).toBe(true);
    expect(parsed.skipBundleAudit).toBe(false);
    expect(parsed.waitMs).toBe(4000);
    expect(parsed.baseUrl).toBe('http://127.0.0.1:4100');
    expect(parsed.route).toBe('/id/docs/components');
    expect(() => parseCliArgs(['--unknown'])).toThrow(/Unknown or unexpected/);
    expect(() => parseCliArgs(['--url', '--bundle-only'])).toThrow(
      /requires a value/
    );
    expect(() => parseCliArgs(['extra-positional'])).toThrow(
      /Unknown or unexpected/
    );
  });

  it('validates bundle and profile reports with zod', () => {
    expect(() => BundleReportSchema.parse(makeBundleReport())).not.toThrow();
    expect(() =>
      MobileProfileReportSchema.parse(makeMobileReport())
    ).not.toThrow();
    expect(() => BundleReportSchema.parse({ status: 'PASS' })).toThrow();
  });
});

describe('mobile-web-telemetry skip-bundle-audit and wait-ms flags', () => {
  it('parses --skip-bundle-audit and --wait-ms and rejects invalid values', () => {
    const skipped = parseCliArgs(['--skip-bundle-audit', '--wait-ms', '8000']);
    expect(skipped.skipBundleAudit).toBe(true);
    expect(skipped.waitMs).toBe(8000);
    expect(parseCliArgs(['--wait-ms', '0']).waitMs).toBe(0);
    expect(parseCliArgs(['--wait-ms', '120000']).waitMs).toBe(120000);

    expect(() => parseCliArgs(['--wait-ms'])).toThrow(
      /requires a non-negative integer/
    );
    expect(() => parseCliArgs(['--wait-ms', ''])).toThrow(
      /requires a non-negative integer/
    );
    expect(() => parseCliArgs(['--wait-ms', '--skip-bundle-audit'])).toThrow(
      /requires a non-negative integer/
    );
    expect(() => parseCliArgs(['--wait-ms', '-1'])).toThrow(
      /Invalid --wait-ms value "-1"/
    );
    expect(() => parseCliArgs(['--wait-ms', '1.5'])).toThrow(
      /Invalid --wait-ms value "1.5"/
    );
    expect(() => parseCliArgs(['--wait-ms', 'NaN'])).toThrow(
      /Invalid --wait-ms value "NaN"/
    );
    expect(() => parseCliArgs(['--wait-ms', 'abc'])).toThrow(
      /Invalid --wait-ms value "abc"/
    );
    expect(() => parseCliArgs(['--wait-ms', '120001'])).toThrow(
      /Invalid --wait-ms value "120001"/
    );
    expect(() =>
      parseCliArgs(['--bundle-only', '--skip-bundle-audit'])
    ).toThrow(/Cannot combine --bundle-only and --skip-bundle-audit/);
  });

  it('passes waitMs to mobile profiler arguments', () => {
    const args = buildMobileProfilerArgs(
      '/scripts/profile_mobile_web.mts',
      'http://127.0.0.1:3000/en/docs/components',
      4000
    );
    const waitIndex = args.indexOf('--wait-ms');
    expect(waitIndex).toBeGreaterThan(-1);
    expect(args[waitIndex + 1]).toBe('4000');
  });
});

describe('mobile-web-telemetry verdicts and formatting', () => {
  it('allows expected pruned index.html WARN in bundle audit and rejects FAIL', () => {
    const warnVerdict = evaluateBundleReport(makeBundleReport());
    expect(warnVerdict.ok).toBe(true);
    expect(warnVerdict.warnings).toHaveLength(1);

    const failVerdict = evaluateBundleReport(
      makeBundleReport({
        status: 'FAIL',
        wasmReady: false,
        findings: [{ severity: 'FAIL', message: 'Missing wasm output.' }],
      })
    );
    expect(failVerdict.ok).toBe(false);
    expect(failVerdict.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps CPU frame timing and expected /favicon.ico 404 non-blocking while failing on real errors', () => {
    const slowPass = evaluateMobileProfileReport(makeMobileReport());
    expect(slowPass.ok).toBe(true);
    expect(slowPass.warnings).toHaveLength(1);

    const faviconOnly = evaluateMobileProfileReport(
      makeMobileReport({
        failedRequests: [
          { url: 'http://127.0.0.1:3000/favicon.ico', reason: 'HTTP 404' },
        ],
        consoleErrors: [
          'Failed to load resource: the server responded with a status of 404 (Not Found)',
        ],
      })
    );
    expect(faviconOnly.ok).toBe(true);

    const badBoot = evaluateMobileProfileReport(
      makeMobileReport({
        consoleErrors: ['Uncaught RuntimeError'],
        failedRequests: [
          { url: '/flutter/main.dart.wasm', reason: 'net::ERR_FAILED' },
        ],
        snapshot: {
          ...makeMobileReport().snapshot,
          renderer: 'canvaskit-js',
          flutterDetectedAtMs: null,
        },
      })
    );
    expect(badBoot.ok).toBe(false);
    expect(badBoot.errors).toHaveLength(4);
  });

  it('formats concise Markdown telemetry summary', () => {
    const bundle = makeBundleReport();
    const profile = makeMobileReport();
    const md = formatTelemetryMarkdown({
      bundle,
      bundleVerdict: evaluateBundleReport(bundle),
      profile,
      profileVerdict: evaluateMobileProfileReport(profile),
    });
    expect(md).toContain('## Mobile Web Wasm Telemetry');
    expect(md).toContain('skwasm-wasm');
    expect(md).toContain('p95 frame 28.4 ms');

    const skippedMd = formatTelemetryMarkdown({
      profile,
      profileVerdict: evaluateMobileProfileReport(profile),
    });
    expect(skippedMd).toContain('- **Bundle audit:** skipped');
    expect(skippedMd).not.toContain('--skip-bundle-audit');
    expect(skippedMd).toContain('skwasm-wasm');
  });
});

describe('mobile-web-telemetry runner integration', () => {
  it('skips runBundleAudit and forwards waitMs when --skip-bundle-audit is enabled', async () => {
    const bundleAudit = vi.fn(() => makeBundleReport());
    const profiler = vi.fn(async (_waitMs: number) => makeMobileReport());
    const written = new Map<string, string>();
    const opts = parseCliArgs([
      '--skip-bundle-audit',
      '--wait-ms',
      '6500',
      '--out-dir',
      '/tmp/justui-telemetry-test',
    ]);

    const result = await runTelemetry(opts, {
      runBundleAudit: bundleAudit,
      runProfile: profiler,
      ensureDir: () => undefined,
      writeFile: (filePath, content) => {
        written.set(filePath, content);
      },
    });

    expect(result.ok).toBe(true);
    expect(bundleAudit).not.toHaveBeenCalled();
    expect(profiler).toHaveBeenCalledWith(6500);
    expect(result.summary).toContain('- **Bundle audit:** skipped');
    expect(
      [...written.keys()].some((key) => key.endsWith('bundle-report.json'))
    ).toBe(false);
    expect(
      [...written.keys()].some((key) => key.endsWith('mobile-profile.json'))
    ).toBe(true);
  });

  it('rejects -0 and invalid programmatic waitMs values', async () => {
    expect(() => parseCliArgs(['--wait-ms', '-0'])).toThrow(
      /Invalid --wait-ms value "-0"/
    );
    const badOpts = {
      ...parseCliArgs(['--skip-bundle-audit']),
      waitMs: -5,
    };
    await expect(
      runTelemetry(
        { ...parseCliArgs(['--skip-bundle-audit']), waitMs: -0 },
        {
          runBundleAudit: () => makeBundleReport(),
          runProfile: async () => makeMobileReport(),
          ensureDir: () => undefined,
          writeFile: () => undefined,
        }
      )
    ).rejects.toThrow(/Invalid waitMs value "0"/);
    await expect(
      runTelemetry(badOpts, {
        runBundleAudit: () => makeBundleReport(),
        runProfile: async () => makeMobileReport(),
        ensureDir: () => undefined,
        writeFile: () => undefined,
      })
    ).rejects.toThrow(/Invalid waitMs value "-5"/);
  });
});
