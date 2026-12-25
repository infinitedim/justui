import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cacheKey, listInputFiles } from '../scripts/flutter-cache-key';

const EXPECTED_FONTS: ReadonlyArray<string> = [
  'packages/tokens/assets/fonts/IBMPlexMono-Medium.ttf',
  'packages/tokens/assets/fonts/IBMPlexMono-Regular.ttf',
  'packages/tokens/assets/fonts/PlusJakartaSans-Bold.ttf',
  'packages/tokens/assets/fonts/PlusJakartaSans-Medium.ttf',
  'packages/tokens/assets/fonts/PlusJakartaSans-Regular.ttf',
  'packages/tokens/assets/fonts/PlusJakartaSans-SemiBold.ttf',
];

const EXCLUDED_FILES: ReadonlyArray<string> = [
  'apps/showcase/web/index.html',
  'apps/showcase/web/harness.js',
  'apps/showcase/web/favicon.png',
  'packages/tokens/assets/fonts/README.md',
  'packages/tokens/assets/fonts/IBMPlexMono-OFL.txt',
  'packages/tokens/assets/fonts/PlusJakartaSans-OFL.txt',
];

const FIXTURE_FILES: Readonly<Record<string, string>> = {
  '.fvmrc': '{"flutter":"3.50.0"}\n',
  'analysis_options.yaml': 'include: package:flutter_lints/flutter.yaml\n',
  'pubspec.yaml': 'name: justui_workspace\n',
  'pubspec.lock': 'packages: {}\n',
  'apps/showcase/pubspec.yaml': 'name: showcase\n',
  'apps/showcase/analysis_options.yaml':
    'include: ../../analysis_options.yaml\n',
  'apps/showcase/lib/main.dart': 'void main() {}\n',
  'apps/showcase/web/flutter_bootstrap.js': 'console.log("bootstrap");\n',
  'apps/showcase/web/index.html': '<!doctype html>\n',
  'apps/showcase/web/harness.js': 'console.log("harness");\n',
  'apps/showcase/web/favicon.png': 'png-v1',
  'packages/core/pubspec.yaml': 'name: just_ui_core\n',
  'packages/core/lib/core.dart': 'library core;\n',
  'packages/tokens/pubspec.yaml': 'name: just_ui_tokens\n',
  'packages/tokens/lib/tokens.dart': 'library tokens;\n',
  'packages/tokens/assets/fonts/PlusJakartaSans-Regular.ttf': 'ttf-v1',
  'packages/tokens/assets/fonts/README.md': '# Fonts\n',
  'packages/tokens/assets/fonts/IBMPlexMono-OFL.txt': 'OFL mono v1\n',
  'packages/tokens/assets/fonts/PlusJakartaSans-OFL.txt': 'OFL sans v1\n',
  'apps/docs/scripts/build-flutter.ts': 'export const build = 1;\n',
  'apps/docs/scripts/flutter-bundle.ts': 'export const bundle = 1;\n',
};

function writeFixtureFile(
  rootDir: string,
  relPath: string,
  body: string
): void {
  const full = path.join(rootDir, relPath);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, body, 'utf-8');
}

function withFixtureRepo(run: (rootDir: string) => void): void {
  const rootDir = mkdtempSync(path.join(tmpdir(), 'justui-cache-key-test-'));
  try {
    for (const [relPath, body] of Object.entries(FIXTURE_FILES)) {
      writeFixtureFile(rootDir, relPath, body);
    }
    run(rootDir);
  } finally {
    rmSync(rootDir, { recursive: true, force: true });
  }
}

describe('flutter cache key input listing', () => {
  it('includes analysis options, bootstrap js, and all six font ttf files', () => {
    const files = listInputFiles();
    expect(files).toContain('analysis_options.yaml');
    expect(files).toContain('apps/showcase/web/flutter_bootstrap.js');
    for (const font of EXPECTED_FONTS) {
      expect(files).toContain(font);
    }
    for (const excluded of EXCLUDED_FILES) {
      expect(files).not.toContain(excluded);
    }
  });
});

describe('flutter cache key hashing', () => {
  it('returns a 64-char hex sha256 and tracks relevant inputs only', () => {
    withFixtureRepo((rootDir) => {
      const base = cacheKey('3.50.0', rootDir);
      expect(base).toMatch(/^[0-9a-f]{64}$/);

      expect(cacheKey('3.50.1', rootDir)).not.toBe(base);

      writeFixtureFile(
        rootDir,
        'apps/showcase/web/index.html',
        '<html lang="en"></html>\n'
      );
      writeFixtureFile(
        rootDir,
        'apps/showcase/web/harness.js',
        'console.log("updated");\n'
      );
      writeFixtureFile(rootDir, 'apps/showcase/web/favicon.png', 'png-v2');
      writeFixtureFile(
        rootDir,
        'packages/tokens/assets/fonts/README.md',
        '# Fonts v2\n'
      );
      writeFixtureFile(
        rootDir,
        'packages/tokens/assets/fonts/IBMPlexMono-OFL.txt',
        'OFL mono v2\n'
      );
      writeFixtureFile(
        rootDir,
        'packages/tokens/assets/fonts/PlusJakartaSans-OFL.txt',
        'OFL sans v2\n'
      );
      expect(cacheKey('3.50.0', rootDir)).toBe(base);

      writeFixtureFile(
        rootDir,
        'analysis_options.yaml',
        'linter:\n  rules: []\n'
      );
      const afterAnalysis = cacheKey('3.50.0', rootDir);
      expect(afterAnalysis).not.toBe(base);

      writeFixtureFile(
        rootDir,
        'apps/showcase/web/flutter_bootstrap.js',
        'console.log("bootstrap-v2");\n'
      );
      const afterBootstrap = cacheKey('3.50.0', rootDir);
      expect(afterBootstrap).not.toBe(afterAnalysis);

      writeFixtureFile(
        rootDir,
        'packages/tokens/assets/fonts/PlusJakartaSans-Regular.ttf',
        'ttf-v2'
      );
      expect(cacheKey('3.50.0', rootDir)).not.toBe(afterBootstrap);
    });
  });
});
