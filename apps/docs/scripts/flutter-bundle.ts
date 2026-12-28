import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

/**
 * Files of `flutter build web --wasm` that the docs serve from `/flutter/`.
 *
 * The docs load Flutter only on Blink with supported Wasm (`renderer:
 * 'skwasm'`, see `src/lib/flutter-bridge`), so the dart2js and CanvasKit
 * outputs, debug symbols, the precache manifest, the service worker and the
 * standalone harness are never fetched and are pruned. `skwasm_heavy` stays:
 * the loader picks it when the browser lacks image codecs or Chromium break
 * iterators. Hash segments (`--web-content-hash`) are matched optionally so
 * unhashed and hashed manifests resolve uniformly.
 */
export const BUNDLE_KEEP: readonly RegExp[] = [
  /^flutter_bootstrap\.js$/,
  /^main\.dart(?:\.[0-9a-f]{8})?\.(mjs|wasm)$/,
  /^canvaskit\/(?:[0-9a-f]{8}\/)?skwasm(_heavy)?\.(js|wasm)$/,
  /^assets\/(?:AssetManifest(?:\.[0-9a-f]{8})?\.bin|AssetManifest\.bin(?:\.[0-9a-f]{8})?\.json|FontManifest(?:\.[0-9a-f]{8})?\.json|NOTICES(?:\.[0-9a-f]{8})?)$/,
  /^assets\/fonts\/MaterialIcons-Regular(?:\.[0-9a-f]{8})?\.otf$/,
  /^assets\/assets\/fonts\/[A-Za-z]+-[A-Za-z]+(?:\.[0-9a-f]{8})?\.ttf$/,
  /^assets\/shaders\/[a-z_]+(?:\.[0-9a-f]{8})?\.frag$/,
];

/**
 * What a Blink browser fetches to start the bridge: the budget applies to
 * these (fonts are fetched at engine start, so they count too).
 */
export const BUNDLE_STARTUP: readonly RegExp[] = [
  /^flutter_bootstrap\.js$/,
  /^main\.dart(?:\.[0-9a-f]{8})?\.(mjs|wasm)$/,
  /^canvaskit\/(?:[0-9a-f]{8}\/)?skwasm\.(js|wasm)$/,
  /^assets\/(?:AssetManifest\.bin(?:\.[0-9a-f]{8})?\.json|FontManifest(?:\.[0-9a-f]{8})?\.json)$/,
  /^assets\/fonts\/MaterialIcons-Regular(?:\.[0-9a-f]{8})?\.otf$/,
  /^assets\/assets\/fonts\/[A-Za-z]+-[A-Za-z]+(?:\.[0-9a-f]{8})?\.ttf$/,
];

/** Files every working bundle must contain. */
export const BUNDLE_REQUIRED: readonly string[] = [
  'flutter_bootstrap.js',
  'main.dart.mjs',
  'main.dart.wasm',
  'canvaskit/skwasm.js',
  'canvaskit/skwasm.wasm',
  'assets/FontManifest.json',
  'assets/NOTICES',
];

/**
 * Strips Flutter's 8-hex `--web-content-hash` suffix and any content-hashed
 * `canvaskit/<hash8>/` directory segment so canonical budget keys resolve.
 */
export function canonicalBundlePath(file: string): string {
  return file
    .replace(/^canvaskit\/[0-9a-f]{8}\//, 'canvaskit/')
    .replace(/\.[0-9a-f]{8}(?=(?:\.[^./]+)?$)/, '');
}

/** Computes an 8-hex SHA-256 over sorted `canvaskit/` relative paths and bytes. */
export function hashCanvasKitFiles(
  dir: string,
  files: readonly string[]
): string {
  const entries = files.filter((file) => file.startsWith('canvaskit/')).sort();
  if (entries.length === 0) {
    throw new Error('cannot hash canvaskit: no canvaskit/ files found');
  }
  const hash = createHash('sha256');
  for (const file of entries) {
    const rel = file.slice('canvaskit/'.length);
    hash.update(`${rel}\0`);
    hash.update(readFileSync(path.join(dir, file)));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 8);
}

/** Embeds `canvasKitBaseUrl` into `_flutter.buildConfig` inside `flutter_bootstrap.js`. */
export function injectCanvasKitBaseUrl(
  bootstrapSource: string,
  canvasKitBaseUrl: string
): string {
  if (!/^\/flutter\/canvaskit\/[0-9a-f]{8}\/$/.test(canvasKitBaseUrl)) {
    throw new Error(`invalid canvasKitBaseUrl: ${canvasKitBaseUrl}`);
  }
  const pattern = /^_flutter\.buildConfig\s*=\s*(\{.*\});$/gm;
  const matches = [...bootstrapSource.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new Error(
      `expected exactly 1 _flutter.buildConfig assignment in flutter_bootstrap.js, found ${matches.length}`
    );
  }
  const match = matches[0];
  const rawJson = match?.[1];
  if (!match || !rawJson) {
    throw new Error('could not extract _flutter.buildConfig JSON');
  }
  const parsed: unknown = JSON.parse(rawJson);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('_flutter.buildConfig must be a JSON object');
  }
  const updated = JSON.stringify({ ...parsed, canvasKitBaseUrl });
  return bootstrapSource.replace(
    match[0],
    () => `_flutter.buildConfig = ${updated};`
  );
}

/** Required canonical files that have no matching entry in [files]. */
export function missingRequiredFiles(files: readonly string[]): string[] {
  const canonical = new Set(files.map(canonicalBundlePath));
  return BUNDLE_REQUIRED.filter((file) => !canonical.has(file));
}

/** One file of the bundle, as written to `bundle.json`. */
export interface BundleFile {
  path: string;
  bytes: number;
  brotli: number;
  sha256: string;
}

/** True when [file] (a `/`-separated path) matches one of [patterns]. */
export function matchesAny(file: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(file));
}

/** Every file under [dir], as sorted `/`-separated relative paths. */
export function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const full = path.join(current, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(path.relative(dir, full).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/** Size, brotli size (quality 11, what a CDN serves) and SHA-256 of a file. */
export function describeFile(dir: string, file: string): BundleFile {
  const data = readFileSync(path.join(dir, file));
  const brotli = brotliCompressSync(data, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length;
  const sha256 = createHash('sha256').update(data).digest('hex');
  return { path: file, bytes: data.length, brotli, sha256 };
}

/** Sum of the brotli sizes of the startup files in [files]. */
export function startupBrotli(files: readonly BundleFile[]): number {
  return files
    .filter((file) => matchesAny(file.path, BUNDLE_STARTUP))
    .reduce((sum, file) => sum + file.brotli, 0);
}
