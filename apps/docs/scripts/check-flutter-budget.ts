// Checks public/flutter/ (built by `bun run flutter:build`): only allowed
// files, every file matches bundle.json, and brotli sizes stay within
// scripts/flutter-budget.json.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  BUNDLE_KEEP,
  canonicalBundlePath,
  describeFile,
  listFiles,
  matchesAny,
  missingRequiredFiles,
  startupBrotli,
  type BundleFile,
} from './flutter-bundle';

const outDir = path.resolve(import.meta.dirname, '../public/flutter');
const KB = 1024;

export interface Budget {
  startupKb: number;
  filesKb: Record<string, number>;
}

/** Result of validating a Flutter bundle against manifest and budgets. */
export interface BudgetCheckResult {
  errors: string[];
  startup: number;
  budgetKb?: number;
}

/** CLI flags supported by `check-flutter-budget.ts`. */
export interface BudgetCliOptions {
  verifyOnly: boolean;
}

/** File metadata read from disk without running Brotli compression. */
export interface VerifiedDiskFile {
  path: string;
  bytes: number;
  sha256: string;
}

interface RawManifestEntry {
  path: string;
  sha256: string;
  bytes?: unknown;
  brotli?: unknown;
}

/** Parses CLI flags for `check-flutter-budget.ts` and rejects unknown args. */
export function parseBudgetArgs(argv: readonly string[]): BudgetCliOptions {
  const opts: BudgetCliOptions = { verifyOnly: false };
  for (const arg of argv) {
    if (arg === '--verify-only') {
      opts.verifyOnly = true;
    } else {
      throw new Error(`Unknown or unexpected argument: ${arg}`);
    }
  }
  return opts;
}

function isBudget(value: unknown): value is Budget {
  return (
    typeof value === 'object' &&
    value !== null &&
    'startupKb' in value &&
    typeof value.startupKb === 'number' &&
    Number.isFinite(value.startupKb) &&
    value.startupKb >= 0 &&
    'filesKb' in value &&
    typeof value.filesKb === 'object' &&
    value.filesKb !== null &&
    !Array.isArray(value.filesKb) &&
    Object.values(value.filesKb).every(
      (kb) => typeof kb === 'number' && Number.isFinite(kb) && kb >= 0
    )
  );
}

function isBundleFileList(value: unknown): value is RawManifestEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (file: unknown) =>
        typeof file === 'object' &&
        file !== null &&
        'path' in file &&
        typeof file.path === 'string' &&
        'sha256' in file &&
        typeof file.sha256 === 'string'
    )
  );
}

function isFiniteNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function extractManifestFiles(manifest: unknown): RawManifestEntry[] | null {
  const listed =
    typeof manifest === 'object' && manifest !== null && 'files' in manifest
      ? manifest.files
      : undefined;
  return isBundleFileList(listed) ? listed : null;
}

/** Computes byte length and SHA-256 for a bundle file without Brotli. */
export function inspectFileIntegrity(
  dir: string,
  file: string
): VerifiedDiskFile {
  const data = readFileSync(path.join(dir, file));
  const sha256 = createHash('sha256').update(data).digest('hex');
  return { path: file, bytes: data.length, sha256 };
}

function checkFileBudgets(
  actual: readonly BundleFile[],
  filesKb: Record<string, number>
): string[] {
  const errors: string[] = [];
  for (const [file, kb] of Object.entries(filesKb)) {
    const matches = actual.filter(
      (entry) => canonicalBundlePath(entry.path) === file
    );
    if (matches.length === 0) {
      errors.push(`${file}: missing from bundle`);
    } else if (
      matches.length === 1 &&
      matches[0] &&
      matches[0].brotli > kb * KB
    ) {
      errors.push(
        `${file}: ${(matches[0].brotli / KB).toFixed(1)} KB > ${kb} KB`
      );
    }
  }
  return errors;
}

function checkDuplicateCanonicalPaths(
  actual: readonly { path: string }[]
): string[] {
  const byCanonical = new Map<string, string[]>();
  for (const entry of actual) {
    const canonical = canonicalBundlePath(entry.path);
    const list = byCanonical.get(canonical);
    if (list) list.push(entry.path);
    else byCanonical.set(canonical, [entry.path]);
  }
  const errors: string[] = [];
  for (const [canonical, paths] of byCanonical) {
    if (paths.length > 1) {
      errors.push(
        `${canonical}: multiple matching files (${paths.join(', ')})`
      );
    }
  }
  return errors;
}

function checkCommonStructure(
  listed: readonly RawManifestEntry[],
  actual: readonly { path: string }[]
): string[] {
  const errors: string[] = [];
  const actualPaths = actual.map((file) => file.path);
  const actualPathSet = new Set(actualPaths);
  for (const file of actual) {
    if (!matchesAny(file.path, BUNDLE_KEEP)) {
      errors.push(`unexpected file ${file.path} (not in BUNDLE_KEEP)`);
    }
  }
  for (const file of listed) {
    if (!actualPathSet.has(file.path)) {
      errors.push(`${file.path} listed in bundle.json but missing on disk`);
    }
  }
  for (const missing of missingRequiredFiles(actualPaths)) {
    errors.push(`missing required file ${missing}`);
  }
  errors.push(...checkDuplicateCanonicalPaths(actual));
  return errors;
}

function resolveVerifiedEntry(
  file: VerifiedDiskFile,
  entry: RawManifestEntry | undefined,
  isDuplicate: boolean
): { verified?: BundleFile; errors: string[] } {
  if (!entry || isDuplicate) {
    return {
      errors: isDuplicate ? [] : [`${file.path} does not match bundle.json`],
    };
  }
  const errors: string[] = [];
  if (!isNonNegativeInteger(entry.bytes)) {
    errors.push(`${file.path} has invalid bytes in bundle.json`);
  } else if (entry.bytes !== file.bytes) {
    errors.push(
      `${file.path} bytes mismatch (${file.bytes} on disk != ${entry.bytes} in bundle.json)`
    );
  }
  if (entry.sha256 !== file.sha256) {
    errors.push(`${file.path} does not match bundle.json`);
  }
  if (!isFiniteNonNegativeNumber(entry.brotli)) {
    errors.push(`${file.path} has invalid brotli size in bundle.json`);
  }
  if (errors.length > 0 || !isFiniteNonNegativeNumber(entry.brotli)) {
    return { errors };
  }
  return {
    verified: {
      path: file.path,
      bytes: file.bytes,
      brotli: entry.brotli,
      sha256: file.sha256,
    },
    errors: [],
  };
}

/** Validates manifest checksums, allowlist, required files, and budgets. */
export function validateBudget(
  manifest: unknown,
  budgetData: unknown,
  actual: readonly BundleFile[]
): BudgetCheckResult {
  const listed = extractManifestFiles(manifest);
  if (!listed) {
    return { errors: ['bundle.json has no valid file list'], startup: 0 };
  }
  if (!isBudget(budgetData)) {
    return {
      errors: ['flutter-budget.json has an invalid shape'],
      startup: 0,
    };
  }

  const errors = checkCommonStructure(listed, actual);
  const expected = new Map(listed.map((file) => [file.path, file.sha256]));
  for (const file of actual) {
    if (expected.get(file.path) !== file.sha256) {
      errors.push(`${file.path} does not match bundle.json`);
    }
  }
  errors.push(...checkFileBudgets(actual, budgetData.filesKb));

  const startup = startupBrotli(actual);
  if (startup > budgetData.startupKb * KB)
    errors.push('startup budget exceeded');
  return { errors, startup, budgetKb: budgetData.startupKb };
}

/**
 * Validates integrity and budgets without re-running Brotli compression.
 * Trusts a manifest entry's `brotli` value only after `path`, `bytes`, and
 * `sha256` match disk and `brotli` is a finite non-negative number.
 */
export function verifyBundleFiles(
  manifest: unknown,
  budgetData: unknown,
  diskFiles: readonly VerifiedDiskFile[]
): BudgetCheckResult {
  const listed = extractManifestFiles(manifest);
  if (!listed) {
    return { errors: ['bundle.json has no valid file list'], startup: 0 };
  }
  if (!isBudget(budgetData)) {
    return {
      errors: ['flutter-budget.json has an invalid shape'],
      startup: 0,
    };
  }

  const errors = checkCommonStructure(listed, diskFiles);
  const manifestByPath = new Map<string, RawManifestEntry>();
  const duplicatePaths = new Set<string>();
  for (const entry of listed) {
    if (manifestByPath.has(entry.path)) {
      duplicatePaths.add(entry.path);
      errors.push(`${entry.path}: duplicate entry in bundle.json`);
    } else {
      manifestByPath.set(entry.path, entry);
    }
  }

  const verified: BundleFile[] = [];
  for (const file of diskFiles) {
    const outcome = resolveVerifiedEntry(
      file,
      manifestByPath.get(file.path),
      duplicatePaths.has(file.path)
    );
    errors.push(...outcome.errors);
    if (outcome.verified) verified.push(outcome.verified);
  }
  errors.push(...checkFileBudgets(verified, budgetData.filesKb));

  const startup = startupBrotli(verified);
  if (startup > budgetData.startupKb * KB)
    errors.push('startup budget exceeded');
  return { errors, startup, budgetKb: budgetData.startupKb };
}

/** Checks a built Flutter bundle directory in full or verify-only mode. */
export function checkBundleDirectory(
  dir: string,
  budgetData: unknown,
  options: { verifyOnly?: boolean } = {}
): BudgetCheckResult {
  const manifestPath = path.join(dir, 'bundle.json');
  if (!existsSync(manifestPath)) {
    return {
      errors: [
        'public/flutter/bundle.json not found; run "bun run flutter:build"',
      ],
      startup: 0,
    };
  }
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  const onDisk = listFiles(dir).filter((file) => file !== 'bundle.json');
  if (options.verifyOnly) {
    const diskFiles = onDisk.map((file) => inspectFileIntegrity(dir, file));
    return verifyBundleFiles(manifest, budgetData, diskFiles);
  }
  const actual = onDisk.map((file) => describeFile(dir, file));
  return validateBudget(manifest, budgetData, actual);
}

function check(verifyOnly: boolean): BudgetCheckResult {
  const budget: unknown = JSON.parse(
    readFileSync(path.join(import.meta.dirname, 'flutter-budget.json'), 'utf-8')
  );
  return checkBundleDirectory(outDir, budget, { verifyOnly });
}

function main(): void {
  let opts: BudgetCliOptions;
  try {
    opts = parseBudgetArgs(process.argv.slice(2));
  } catch (err: unknown) {
    console.error(
      `flutter:budget: ${err instanceof Error ? err.message : String(err)}`
    );
    process.exit(1);
  }
  const { errors, startup, budgetKb } = check(opts.verifyOnly);
  if (budgetKb !== undefined) {
    console.log(
      `Flutter startup download (brotli): ${(startup / KB).toFixed(1)} KB (budget ${budgetKb} KB)`
    );
  }
  if (errors.length > 0) {
    for (const error of errors) console.error(`flutter:budget: ${error}`);
    process.exit(1);
  }
  console.log('Flutter bundle budget check passed.');
}

if (import.meta.main) {
  main();
}
