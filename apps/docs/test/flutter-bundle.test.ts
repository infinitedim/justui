import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type * as NodeZlib from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';

const zlibMocks = vi.hoisted(() => ({
  brotliCompressSync: vi.fn<(...args: Array<unknown>) => Buffer>(() =>
    Buffer.from('mock-br')
  ),
}));

vi.mock('node:zlib', async (importOriginal) => {
  const actual = await importOriginal<typeof NodeZlib>();
  return {
    ...actual,
    brotliCompressSync: (...args: Array<unknown>) =>
      zlibMocks.brotliCompressSync(...args),
  };
});

import {
  BUNDLE_KEEP,
  BUNDLE_REQUIRED,
  BUNDLE_STARTUP,
  canonicalBundlePath,
  hashCanvasKitFiles,
  injectCanvasKitBaseUrl,
  matchesAny,
  missingRequiredFiles,
  startupBrotli,
} from '../scripts/flutter-bundle';
import {
  checkBundleDirectory,
  inspectFileIntegrity,
  parseBudgetArgs,
  validateBudget,
  verifyBundleFiles,
} from '../scripts/check-flutter-budget';

// A file list as `flutter build web --wasm` (3.47.5) writes it.
const BUILD_OUTPUT = [
  '.last_build_id',
  'assets/AssetManifest.bin',
  'assets/AssetManifest.bin.json',
  'assets/FontManifest.json',
  'assets/NOTICES',
  'assets/assets/fonts/PlusJakartaSans-Regular.ttf',
  'assets/fonts/MaterialIcons-Regular.otf',
  'assets/shaders/ink_sparkle.frag',
  'canvaskit/canvaskit.js',
  'canvaskit/canvaskit.wasm',
  'canvaskit/chromium/canvaskit.wasm',
  'canvaskit/skwasm.js',
  'canvaskit/skwasm.js.symbols',
  'canvaskit/skwasm.wasm',
  'canvaskit/skwasm_heavy.js',
  'canvaskit/skwasm_heavy.wasm',
  'canvaskit/webparagraph/canvaskit.wasm',
  'canvaskit/wimp.wasm',
  'favicon.png',
  'flutter.js',
  'flutter_bootstrap.js',
  'flutter_service_worker.js',
  'harness.js',
  'index.html',
  'main.dart.js',
  'main.dart.mjs',
  'main.dart.wasm',
  'version.json',
];

// A file list as `flutter build web --wasm --web-content-hash` (3.50.0) writes it.
const HASHED_BUILD_OUTPUT = [
  '.last_build_id',
  'assets/AssetManifest.bin.4a953295.json',
  'assets/AssetManifest.ef0ff11c.bin',
  'assets/FontManifest.a5521d6c.json',
  'assets/NOTICES.5872c81f',
  'assets/assets/fonts/PlusJakartaSans-Regular.6bcfbb10.ttf',
  'assets/fonts/MaterialIcons-Regular.6ceb7564.otf',
  'assets/packages/material_ui/shaders/ink_sparkle.2dca5ab9.frag',
  'assets/shaders/stretch_effect.ab412f07.frag',
  'canvaskit/canvaskit.js',
  'canvaskit/canvaskit.wasm',
  'canvaskit/skwasm.js',
  'canvaskit/skwasm.js.symbols',
  'canvaskit/skwasm.wasm',
  'canvaskit/skwasm_heavy.js',
  'canvaskit/skwasm_heavy.wasm',
  'flutter.js.map',
  'flutter_bootstrap.js',
  'flutter_service_worker.js',
  'harness.js',
  'index.html',
  'main.dart.19a4ccc8.wasm',
  'main.dart.2c5cde3a.mjs',
  'main.dart.89c78c92.js',
  'precache_manifest.json',
  'version.json',
];

describe('flutter bundle allowlist', () => {
  const kept = BUILD_OUTPUT.filter((file) => matchesAny(file, BUNDLE_KEEP));

  it('keeps the skwasm path, assets and fonts', () => {
    expect(kept).toEqual([
      'assets/AssetManifest.bin',
      'assets/AssetManifest.bin.json',
      'assets/FontManifest.json',
      'assets/NOTICES',
      'assets/assets/fonts/PlusJakartaSans-Regular.ttf',
      'assets/fonts/MaterialIcons-Regular.otf',
      'assets/shaders/ink_sparkle.frag',
      'canvaskit/skwasm.js',
      'canvaskit/skwasm.wasm',
      'canvaskit/skwasm_heavy.js',
      'canvaskit/skwasm_heavy.wasm',
      'flutter_bootstrap.js',
      'main.dart.mjs',
      'main.dart.wasm',
    ]);
  });

  it('drops the JS fallback, CanvasKit, symbols, service worker and harness', () => {
    for (const file of [
      'main.dart.js',
      'canvaskit/canvaskit.wasm',
      'canvaskit/skwasm.js.symbols',
      'flutter_service_worker.js',
      'harness.js',
      'index.html',
    ]) {
      expect(matchesAny(file, BUNDLE_KEEP)).toBe(false);
    }
  });

  it('requires only kept files', () => {
    for (const file of BUNDLE_REQUIRED) {
      expect(matchesAny(file, BUNDLE_KEEP)).toBe(true);
    }
  });

  it('counts only startup files in the startup size', () => {
    const files = kept.map((file) => ({
      path: file,
      bytes: 1,
      brotli: 1,
      sha256: '',
    }));
    const startup = kept.filter((file) => matchesAny(file, BUNDLE_STARTUP));
    expect(startup).not.toContain('canvaskit/skwasm_heavy.wasm');
    expect(startup).not.toContain('assets/NOTICES');
    expect(startupBrotli(files)).toBe(startup.length);
  });
});

describe('flutter 3.50 content-hashed bundle', () => {
  const hashedKept = HASHED_BUILD_OUTPUT.filter((file) =>
    matchesAny(file, BUNDLE_KEEP)
  );

  it('keeps hashed skwasm, manifests, fonts, and root shaders while pruning extras', () => {
    expect(hashedKept).toEqual([
      'assets/AssetManifest.bin.4a953295.json',
      'assets/AssetManifest.ef0ff11c.bin',
      'assets/FontManifest.a5521d6c.json',
      'assets/NOTICES.5872c81f',
      'assets/assets/fonts/PlusJakartaSans-Regular.6bcfbb10.ttf',
      'assets/fonts/MaterialIcons-Regular.6ceb7564.otf',
      'assets/shaders/stretch_effect.ab412f07.frag',
      'canvaskit/skwasm.js',
      'canvaskit/skwasm.wasm',
      'canvaskit/skwasm_heavy.js',
      'canvaskit/skwasm_heavy.wasm',
      'flutter_bootstrap.js',
      'main.dart.19a4ccc8.wasm',
      'main.dart.2c5cde3a.mjs',
    ]);
    for (const dropped of [
      'main.dart.89c78c92.js',
      'precache_manifest.json',
      'assets/packages/material_ui/shaders/ink_sparkle.2dca5ab9.frag',
      'flutter.js.map',
    ]) {
      expect(matchesAny(dropped, BUNDLE_KEEP)).toBe(false);
    }
  });

  it('strips 8-hex content hashes to canonical bundle paths', () => {
    expect(canonicalBundlePath('main.dart.19a4ccc8.wasm')).toBe(
      'main.dart.wasm'
    );
    expect(canonicalBundlePath('main.dart.2c5cde3a.mjs')).toBe('main.dart.mjs');
    expect(canonicalBundlePath('assets/AssetManifest.ef0ff11c.bin')).toBe(
      'assets/AssetManifest.bin'
    );
    expect(canonicalBundlePath('assets/AssetManifest.bin.4a953295.json')).toBe(
      'assets/AssetManifest.bin.json'
    );
    expect(canonicalBundlePath('assets/NOTICES.5872c81f')).toBe(
      'assets/NOTICES'
    );
    expect(
      canonicalBundlePath('assets/fonts/MaterialIcons-Regular.6ceb7564.otf')
    ).toBe('assets/fonts/MaterialIcons-Regular.otf');
    expect(canonicalBundlePath('canvaskit/skwasm.wasm')).toBe(
      'canvaskit/skwasm.wasm'
    );
    expect(canonicalBundlePath('canvaskit/a1b2c3d4/skwasm.wasm')).toBe(
      'canvaskit/skwasm.wasm'
    );
    expect(canonicalBundlePath('canvaskit/a1b2c3d4/skwasm.js')).toBe(
      'canvaskit/skwasm.js'
    );
    expect(canonicalBundlePath('canvaskit/a1b2c3d4/skwasm_heavy.wasm')).toBe(
      'canvaskit/skwasm_heavy.wasm'
    );
    expect(canonicalBundlePath('flutter_bootstrap.js')).toBe(
      'flutter_bootstrap.js'
    );
  });

  it('validates required canonical files across hashed outputs', () => {
    expect(missingRequiredFiles(hashedKept)).toEqual([]);
    const withoutNotices = hashedKept.filter(
      (file) => !file.startsWith('assets/NOTICES')
    );
    expect(missingRequiredFiles(withoutNotices)).toEqual(['assets/NOTICES']);
  });
});

describe('hashed canvaskit directory', () => {
  it('matches hashed canvaskit paths and hashes deterministically', () => {
    for (const file of [
      'canvaskit/a1b2c3d4/skwasm.js',
      'canvaskit/a1b2c3d4/skwasm.wasm',
      'canvaskit/a1b2c3d4/skwasm_heavy.js',
      'canvaskit/a1b2c3d4/skwasm_heavy.wasm',
    ]) {
      expect(matchesAny(file, BUNDLE_KEEP)).toBe(true);
    }
    expect(matchesAny('canvaskit/a1b2c3d4/skwasm.wasm', BUNDLE_STARTUP)).toBe(
      true
    );
    expect(
      matchesAny('canvaskit/a1b2c3d4/skwasm_heavy.wasm', BUNDLE_STARTUP)
    ).toBe(false);
    expect(
      missingRequiredFiles([
        'flutter_bootstrap.js',
        'main.dart.2c5cde3a.mjs',
        'main.dart.19a4ccc8.wasm',
        'canvaskit/a1b2c3d4/skwasm.js',
        'canvaskit/a1b2c3d4/skwasm.wasm',
        'assets/FontManifest.a5521d6c.json',
        'assets/NOTICES.5872c81f',
      ])
    ).toEqual([]);

    const { dir } = writeTempBundle({
      'canvaskit/skwasm.js': 'js-v1',
      'canvaskit/skwasm.wasm': 'wasm-v1',
    });
    try {
      const first = hashCanvasKitFiles(dir, [
        'canvaskit/skwasm.wasm',
        'canvaskit/skwasm.js',
      ]);
      const second = hashCanvasKitFiles(dir, [
        'canvaskit/skwasm.js',
        'canvaskit/skwasm.wasm',
      ]);
      expect(first).toMatch(/^[0-9a-f]{8}$/);
      expect(second).toBe(first);
      writeFileSync(path.join(dir, 'canvaskit/skwasm.wasm'), 'wasm-v2');
      expect(
        hashCanvasKitFiles(dir, [
          'canvaskit/skwasm.js',
          'canvaskit/skwasm.wasm',
        ])
      ).not.toBe(first);
      expect(() => hashCanvasKitFiles(dir, ['flutter_bootstrap.js'])).toThrow(
        /no canvaskit\/ files/
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('injects canvasKitBaseUrl into _flutter.buildConfig or fails loudly', () => {
    const src =
      'window._flutter = {};\n_flutter.buildConfig = {"useLocalCanvasKit":true};\n';
    const out = injectCanvasKitBaseUrl(src, '/flutter/canvaskit/a1b2c3d4/');
    expect(out).toContain('"canvasKitBaseUrl":"/flutter/canvaskit/a1b2c3d4/"');
    expect(out).toContain('"useLocalCanvasKit":true');
    expect(() =>
      injectCanvasKitBaseUrl('no anchor here', '/flutter/canvaskit/a1b2c3d4/')
    ).toThrow(/expected exactly 1/);
    expect(() =>
      injectCanvasKitBaseUrl(src, '/flutter/canvaskit/bad/')
    ).toThrow(/invalid canvasKitBaseUrl/);
  });
});

const SAMPLE_BUDGET = {
  startupKb: 100,
  filesKb: {
    'canvaskit/skwasm.wasm': 50,
    'main.dart.wasm': 50,
  },
};

function makeFiles(entries: Array<[string, number]>) {
  return entries.map(([file, brotli]) => ({
    path: file,
    bytes: brotli,
    brotli,
    sha256: `sha-${file}`,
  }));
}

describe('flutter budget validation', () => {
  it('checks hashed file sizes against canonical filesKb keys', () => {
    const okFiles = makeFiles([
      ['flutter_bootstrap.js', 1024],
      ['canvaskit/skwasm.js', 1024],
      ['canvaskit/skwasm.wasm', 20 * 1024],
      ['main.dart.2c5cde3a.mjs', 1024],
      ['main.dart.19a4ccc8.wasm', 30 * 1024],
      ['assets/FontManifest.a5521d6c.json', 512],
      ['assets/NOTICES.5872c81f', 1024],
    ]);
    expect(
      validateBudget({ files: okFiles }, SAMPLE_BUDGET, okFiles).errors
    ).toEqual([]);

    const oversized = makeFiles([
      ['flutter_bootstrap.js', 1024],
      ['canvaskit/skwasm.js', 1024],
      ['canvaskit/skwasm.wasm', 20 * 1024],
      ['main.dart.2c5cde3a.mjs', 1024],
      ['main.dart.19a4ccc8.wasm', 60 * 1024],
      ['assets/FontManifest.a5521d6c.json', 512],
      ['assets/NOTICES.5872c81f', 1024],
    ]);
    expect(
      validateBudget({ files: oversized }, SAMPLE_BUDGET, oversized).errors
    ).toEqual(['main.dart.wasm: 60.0 KB > 50 KB']);
  });

  it('fails when any budget.filesKb key has zero matching files or duplicates', () => {
    const missingMainWasm = makeFiles([
      ['flutter_bootstrap.js', 1024],
      ['canvaskit/skwasm.js', 1024],
      ['canvaskit/skwasm.wasm', 20 * 1024],
      ['main.dart.2c5cde3a.mjs', 1024],
      ['assets/FontManifest.a5521d6c.json', 512],
      ['assets/NOTICES.5872c81f', 1024],
    ]);
    expect(
      validateBudget({ files: missingMainWasm }, SAMPLE_BUDGET, missingMainWasm)
        .errors
    ).toContain('main.dart.wasm: missing from bundle');

    const duplicated = makeFiles([
      ['flutter_bootstrap.js', 1024],
      ['canvaskit/skwasm.js', 1024],
      ['canvaskit/skwasm.wasm', 20 * 1024],
      ['main.dart.2c5cde3a.mjs', 1024],
      ['main.dart.19a4ccc8.wasm', 20 * 1024],
      ['main.dart.deadbeef.wasm', 20 * 1024],
      ['assets/FontManifest.a5521d6c.json', 512],
      ['assets/NOTICES.5872c81f', 1024],
    ]);
    expect(
      validateBudget({ files: duplicated }, SAMPLE_BUDGET, duplicated).errors
    ).toContain(
      'main.dart.wasm: multiple matching files (main.dart.19a4ccc8.wasm, main.dart.deadbeef.wasm)'
    );
  });
});

describe('flutter budget canonical uniqueness', () => {
  it('rejects duplicate canonical paths even for assets outside filesKb', () => {
    const duplicateAssets = makeFiles([
      ['flutter_bootstrap.js', 1024],
      ['canvaskit/skwasm.js', 1024],
      ['canvaskit/skwasm.wasm', 20 * 1024],
      ['main.dart.2c5cde3a.mjs', 1024],
      ['main.dart.19a4ccc8.wasm', 20 * 1024],
      ['assets/FontManifest.a5521d6c.json', 512],
      ['assets/FontManifest.deadbeef.json', 512],
      ['assets/NOTICES.5872c81f', 1024],
    ]);
    expect(
      validateBudget({ files: duplicateAssets }, SAMPLE_BUDGET, duplicateAssets)
        .errors
    ).toContain(
      'assets/FontManifest.json: multiple matching files (assets/FontManifest.a5521d6c.json, assets/FontManifest.deadbeef.json)'
    );
  });
});

function sha256Of(data: string): string {
  return createHash('sha256').update(data).digest('hex');
}

function writeTempBundle(
  contents: Readonly<Record<string, string>>,
  manifestFiles?: ReadonlyArray<Record<string, unknown>>
): {
  dir: string;
  files: Array<{ path: string; bytes: number; brotli: number; sha256: string }>;
} {
  const dir = mkdtempSync(path.join(tmpdir(), 'justui-bundle-test-'));
  const files: Array<{
    path: string;
    bytes: number;
    brotli: number;
    sha256: string;
  }> = [];
  for (const [relPath, body] of Object.entries(contents)) {
    const full = path.join(dir, relPath);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, body, 'utf-8');
    files.push({
      path: relPath,
      bytes: Buffer.byteLength(body),
      brotli: Buffer.byteLength(body),
      sha256: sha256Of(body),
    });
  }
  writeFileSync(
    path.join(dir, 'bundle.json'),
    JSON.stringify({ files: manifestFiles ?? files }, null, 2),
    'utf-8'
  );
  return { dir, files };
}

const MINIMAL_VALID_BUNDLE_FILES: Record<string, string> = {
  'flutter_bootstrap.js': 'bootstrap',
  'canvaskit/skwasm.js': 'skwasm-js',
  'canvaskit/skwasm.wasm': 'skwasm-wasm',
  'main.dart.2c5cde3a.mjs': 'main-mjs',
  'main.dart.19a4ccc8.wasm': 'main-wasm',
  'assets/FontManifest.a5521d6c.json': '[]',
  'assets/NOTICES.5872c81f': 'notices',
};

describe('flutter budget CLI flags and verify-only mode', () => {
  it('parses --verify-only and rejects unknown flags or positional arguments', () => {
    expect(parseBudgetArgs([])).toEqual({ verifyOnly: false });
    expect(parseBudgetArgs(['--verify-only'])).toEqual({ verifyOnly: true });
    expect(() => parseBudgetArgs(['--unknown'])).toThrow(
      /Unknown or unexpected argument: --unknown/
    );
    expect(() => parseBudgetArgs(['extra'])).toThrow(
      /Unknown or unexpected argument: extra/
    );
  });

  it('passes verify-only on a valid bundle without calling brotliCompressSync', () => {
    const { dir } = writeTempBundle(MINIMAL_VALID_BUNDLE_FILES);
    try {
      zlibMocks.brotliCompressSync.mockClear();
      const result = checkBundleDirectory(dir, SAMPLE_BUDGET, {
        verifyOnly: true,
      });
      expect(result.errors).toEqual([]);
      expect(zlibMocks.brotliCompressSync).not.toHaveBeenCalled();

      const fullResult = checkBundleDirectory(dir, SAMPLE_BUDGET);
      expect(fullResult.errors).toEqual([]);
      expect(zlibMocks.brotliCompressSync).toHaveBeenCalledTimes(
        Object.keys(MINIMAL_VALID_BUNDLE_FILES).length
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('flutter budget verify-only integrity checks', () => {
  it('fails verify-only on sha256 mismatch, bytes mismatch, or invalid brotli', () => {
    const { dir, files } = writeTempBundle(MINIMAL_VALID_BUNDLE_FILES);
    try {
      const diskFiles = files.map((file) =>
        inspectFileIntegrity(dir, file.path)
      );
      const badSha = files.map((file) =>
        file.path === 'main.dart.19a4ccc8.wasm'
          ? { ...file, sha256: 'deadbeef' }
          : file
      );
      expect(
        verifyBundleFiles({ files: badSha }, SAMPLE_BUDGET, diskFiles).errors
      ).toContain('main.dart.19a4ccc8.wasm does not match bundle.json');

      const badBytes = files.map((file) =>
        file.path === 'main.dart.19a4ccc8.wasm'
          ? { ...file, bytes: file.bytes + 1 }
          : file
      );
      expect(
        verifyBundleFiles(
          { files: badBytes },
          SAMPLE_BUDGET,
          diskFiles
        ).errors.join('\n')
      ).toContain('main.dart.19a4ccc8.wasm bytes mismatch');

      for (const badBrotli of [
        undefined,
        -1,
        0,
        -0,
        0.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        '10',
      ]) {
        const badManifest = files.map((file) =>
          file.path === 'main.dart.19a4ccc8.wasm'
            ? { ...file, brotli: badBrotli }
            : file
        );
        expect(
          verifyBundleFiles({ files: badManifest }, SAMPLE_BUDGET, diskFiles)
            .errors
        ).toContain(
          'main.dart.19a4ccc8.wasm has invalid brotli size in bundle.json'
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

function withTempDiskFiles(
  run: (
    files: Array<{
      path: string;
      bytes: number;
      brotli: number;
      sha256: string;
    }>,
    diskFiles: Array<{ path: string; bytes: number; sha256: string }>
  ) => void
): void {
  const { dir, files } = writeTempBundle(MINIMAL_VALID_BUNDLE_FILES);
  try {
    const diskFiles = files.map((file) => inspectFileIntegrity(dir, file.path));
    run(files, diskFiles);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('flutter budget verify-only structure checks', () => {
  it('fails verify-only on missing required or unexpected files', () => {
    withTempDiskFiles((files, diskFiles) => {
      const withoutMain = diskFiles.filter(
        (file) => file.path !== 'main.dart.19a4ccc8.wasm'
      );
      const missingErrors = verifyBundleFiles(
        { files },
        SAMPLE_BUDGET,
        withoutMain
      ).errors;
      expect(missingErrors).toContain(
        'main.dart.19a4ccc8.wasm listed in bundle.json but missing on disk'
      );
      expect(missingErrors).toContain('missing required file main.dart.wasm');

      const extra = {
        path: 'index.html',
        bytes: 10,
        brotli: 10,
        sha256: sha256Of('<html></html>'),
      };
      expect(
        verifyBundleFiles({ files: [...files, extra] }, SAMPLE_BUDGET, [
          ...diskFiles,
          { path: extra.path, bytes: extra.bytes, sha256: extra.sha256 },
        ]).errors
      ).toContain('unexpected file index.html (not in BUNDLE_KEEP)');
    });
  });

  it('fails verify-only on duplicate canonical paths and duplicate manifest entries', () => {
    withTempDiskFiles((files, diskFiles) => {
      const dup = {
        path: 'assets/FontManifest.deadbeef.json',
        bytes: 2,
        brotli: 2,
        sha256: sha256Of('[]'),
      };
      expect(
        verifyBundleFiles({ files: [...files, dup] }, SAMPLE_BUDGET, [
          ...diskFiles,
          { path: dup.path, bytes: dup.bytes, sha256: dup.sha256 },
        ]).errors
      ).toContain(
        'assets/FontManifest.json: multiple matching files (assets/FontManifest.a5521d6c.json, assets/FontManifest.deadbeef.json)'
      );
      const firstFile = files[0];
      expect(firstFile).toBeDefined();
      if (firstFile) {
        expect(
          verifyBundleFiles(
            { files: [...files, firstFile] },
            SAMPLE_BUDGET,
            diskFiles
          ).errors
        ).toContain(`${firstFile.path}: duplicate entry in bundle.json`);
      }
    });
  });
});

describe('flutter budget verify-only budgets', () => {
  it('fails verify-only on oversized files, startup budget, and invalid budget shape', () => {
    withTempDiskFiles((files, diskFiles) => {
      const oversized = files.map((file) =>
        file.path === 'main.dart.19a4ccc8.wasm'
          ? { ...file, brotli: 60 * 1024 }
          : file
      );
      expect(
        verifyBundleFiles({ files: oversized }, SAMPLE_BUDGET, diskFiles).errors
      ).toContain('main.dart.wasm: 60.0 KB > 50 KB');
      expect(
        verifyBundleFiles(
          { files: oversized },
          { startupKb: 10, filesKb: SAMPLE_BUDGET.filesKb },
          diskFiles
        ).errors
      ).toContain('startup budget exceeded');
      expect(
        verifyBundleFiles({ files }, { startupKb: -1, filesKb: {} }, diskFiles)
          .errors
      ).toEqual(['flutter-budget.json has an invalid shape']);
      expect(
        verifyBundleFiles({ files }, { startupKb: 100, filesKb: [] }, diskFiles)
          .errors
      ).toEqual(['flutter-budget.json has an invalid shape']);
    });
  });
});
