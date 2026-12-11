import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

function getFilesRecursively(
  dir: string,
  extensions: Array<string>
): Array<string> {
  const results: Array<string> = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '.next' ||
        entry.name === 'dist' ||
        entry.name === '.git'
      ) {
        continue;
      }
      results.push(...getFilesRecursively(fullPath, extensions));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (extensions.includes(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const contentDir = path.join(rootDir, 'content');
const testDir = path.join(rootDir, 'test');

const allFiles = [
  ...getFilesRecursively(srcDir, ['.ts', '.tsx', '.css']),
  ...getFilesRecursively(contentDir, ['.mdx']),
  ...getFilesRecursively(testDir, ['.ts', '.tsx']),
].map((p) => path.relative(rootDir, p).split(path.sep).join('/'));

function allowsChineseUtf8(relPath: string): boolean {
  return (
    relPath.startsWith('content/docs/cn/') ||
    /^src\/lib\/[a-z-]+-translations\.ts$/.test(relPath) ||
    relPath === 'src/lib/layout.shared.tsx'
  );
}

const DISALLOWED_UNICODE =
  /[\u200b-\u200d\u2013\u2014\u2018-\u201f\u2026\u202a-\u202e\u2066-\u2069\ufeff]/;

describe('Strict ASCII Purity Check', () => {
  it('discovers files across src, content, and test directories', () => {
    expect(allFiles.length).toBeGreaterThan(100);
  });

  it.each(allFiles)(
    'file %s obeys ASCII purity (or safe UTF-8 for cn copy)',
    (relPath) => {
      const fullPath = path.resolve(rootDir, relPath);
      expect(fs.existsSync(fullPath)).toBe(true);

      if (allowsChineseUtf8(relPath)) {
        const text = fs.readFileSync(fullPath, 'utf8');
        const match = DISALLOWED_UNICODE.exec(text);
        if (match !== null) {
          const code = match[0].codePointAt(0) ?? 0;
          throw new Error(
            `Disallowed Unicode U+${code.toString(16).toUpperCase()} found at index ${match.index} in ${relPath}`
          );
        }
        return;
      }

      const buf = fs.readFileSync(fullPath);
      for (let i = 0; i < buf.length; i++) {
        const byte = buf[i];
        if (byte !== undefined && byte > 127) {
          throw new Error(
            `Non-ASCII byte ${byte} (0x${byte.toString(16)}) found at index ${i} in ${relPath}`
          );
        }
      }
    }
  );
});
