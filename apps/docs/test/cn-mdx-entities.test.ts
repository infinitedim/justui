import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const rootDir = path.resolve(__dirname, '..');
const cnRoot = path.join(rootDir, 'content', 'docs', 'cn');
const cnComponentsDir = path.join(cnRoot, 'components');

const NUMERIC_ENTITY = /&#(x[0-9a-fA-F]+|\d+);/g;
const BILINGUAL_TITLE =
  /^(?=.*[\u4e00-\u9fff])(?!.*\\u[0-9a-fA-F]{4})[^"'\\]+\s\([A-Za-z][A-Za-z0-9 ]*\)$/;

function collectMdxFiles(dir: string): Array<string> {
  const results: Array<string> = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectMdxFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function findHighNumericEntities(text: string): Array<string> {
  const hits: Array<string> = [];
  const lines = text.split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch !== null) {
      const marker = fenceMatch[1] ?? '';
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0] ?? '';
        fenceLen = marker.length;
      } else if (
        marker[0] === fenceChar &&
        marker.length >= fenceLen &&
        line.slice(fenceMatch[0].length).trim() === ''
      ) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;

    NUMERIC_ENTITY.lastIndex = 0;
    let match = NUMERIC_ENTITY.exec(line);
    while (match !== null) {
      const body = match[1] ?? '';
      const codePoint =
        body.startsWith('x') || body.startsWith('X')
          ? Number.parseInt(body.slice(1), 16)
          : Number.parseInt(body, 10);
      if (codePoint >= 0x80 && codePoint <= 0x10ffff) {
        hits.push(`line ${i + 1}: ${match[0]}`);
      }
      match = NUMERIC_ENTITY.exec(line);
    }
  }

  return hits;
}

function extractFrontmatterTitle(text: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const frontmatter = match?.[1];
  if (frontmatter === undefined) return null;

  const titleMatch = /^title:\s*(.+?)\s*$/m.exec(frontmatter);
  const raw = titleMatch?.[1];
  if (raw === undefined) return null;

  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

const cnFiles = collectMdxFiles(cnRoot).map((filePath) =>
  path.relative(rootDir, filePath).split(path.sep).join('/')
);
const cnComponentFiles = collectMdxFiles(cnComponentsDir).map((filePath) =>
  path.relative(rootDir, filePath).split(path.sep).join('/')
);

describe('Chinese docs content guards', () => {
  it('discovers all cn docs and component pages', () => {
    expect(cnFiles.length).toBeGreaterThanOrEqual(57);
    expect(cnComponentFiles.length).toBeGreaterThanOrEqual(33);
  });

  it.each(cnFiles)(
    'file %s has no non-ASCII numeric HTML entities outside code fences',
    (relPath) => {
      const text = fs.readFileSync(path.resolve(rootDir, relPath), 'utf8');
      expect(findHighNumericEntities(text)).toEqual([]);
    }
  );

  it.each(cnComponentFiles)(
    'component %s uses bilingual CN (EN) frontmatter title',
    (relPath) => {
      const text = fs.readFileSync(path.resolve(rootDir, relPath), 'utf8');
      const title = extractFrontmatterTitle(text);
      expect(title).not.toBeNull();
      expect(title ?? '').toMatch(BILINGUAL_TITLE);
    }
  );
});
