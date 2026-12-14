/**
 * Deliverable manifest verification with strict relative-path containment.
 */

import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { makeFinding, safeText } from "./unicode.mjs";

const MANIFEST_KEYS = new Set([
  "schemaVersion",
  "baseDir",
  "expectedFiles",
  "expectedSymbols",
  "expectedJsonKeys",
]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateStringArray(value, label) {
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== "string" || item.trim() === "")
  ) {
    throw new Error(
      `--manifest: ${label} must be an array of nonempty strings`,
    );
  }
  return value;
}

function validateStringListMap(value, label) {
  if (!isPlainObject(value)) {
    throw new Error(
      `--manifest: ${label} must be an object mapping file paths to string arrays`,
    );
  }
  for (const [key, list] of Object.entries(value)) {
    if (key.trim() === "")
      throw new Error(`--manifest: ${label} contains an empty path`);
    validateStringArray(list, `${label}.${safeText(key)}`);
  }
  return value;
}

function parseManifestSpec(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw new Error("--manifest: invalid JSON", { cause: error });
  }
  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1) {
    throw new Error("--manifest: expected a schemaVersion 1 JSON object");
  }
  for (const key of Object.keys(parsed)) {
    if (!MANIFEST_KEYS.has(key)) {
      throw new Error(`--manifest: unrecognized property ${safeText(key)}`);
    }
  }
  if (
    parsed.baseDir !== undefined &&
    (typeof parsed.baseDir !== "string" || parsed.baseDir.trim() === "")
  ) {
    throw new Error("--manifest: baseDir must be a nonempty string");
  }
  return {
    baseDir: parsed.baseDir ?? ".",
    expectedFiles:
      parsed.expectedFiles === undefined
        ? []
        : validateStringArray(parsed.expectedFiles, "expectedFiles"),
    expectedSymbols:
      parsed.expectedSymbols === undefined
        ? {}
        : validateStringListMap(parsed.expectedSymbols, "expectedSymbols"),
    expectedJsonKeys:
      parsed.expectedJsonKeys === undefined
        ? {}
        : validateStringListMap(parsed.expectedJsonKeys, "expectedJsonKeys"),
  };
}

function validateRelativeTarget(relPath) {
  if (
    typeof relPath !== "string" ||
    relPath.trim() === "" ||
    relPath.includes("\0")
  ) {
    throw new Error(`--manifest: invalid target path ${safeText(relPath)}`);
  }
  if (
    relPath.includes("\\") ||
    isAbsolute(relPath) ||
    /^[A-Za-z]:/.test(relPath)
  ) {
    throw new Error(
      `--manifest: target path must be relative using /: ${safeText(relPath)}`,
    );
  }
  const segments = relPath.split("/").filter(Boolean);
  if (
    segments.length === 0 ||
    segments.some((seg) => seg === "." || seg === "..")
  ) {
    throw new Error(
      `--manifest: target path cannot traverse parents: ${safeText(relPath)}`,
    );
  }
  return segments;
}

function resolveBaseDirectory(manifestDir, configuredBaseDir) {
  const candidate = resolve(manifestDir, configuredBaseDir);
  const st = lstatSync(candidate, { throwIfNoEntry: false });
  if (!st || !st.isDirectory() || st.isSymbolicLink()) {
    throw new Error(
      "--manifest: baseDir must resolve to a real non-symlink directory",
    );
  }
  return realpathSync(candidate);
}

function resolveContainedFile(baseReal, relPath) {
  const segments = validateRelativeTarget(relPath);
  let cur = baseReal;
  for (let i = 0; i < segments.length; i++) {
    cur = join(cur, segments[i]);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return { status: "missing", path: cur };
    if (st.isSymbolicLink()) {
      throw new Error(
        `--manifest: symlink disallowed in target path ${safeText(relPath)}`,
      );
    }
    if (i < segments.length - 1 && !st.isDirectory())
      return { status: "missing", path: cur };
    if (i === segments.length - 1 && !st.isFile())
      return { status: "missing", path: cur };
  }
  const realTarget = realpathSync(cur);
  const rel = relative(baseReal, realTarget);
  if (rel === "" || rel === ".." || rel.startsWith("../") || isAbsolute(rel)) {
    throw new Error(`--manifest: target escapes baseDir: ${safeText(relPath)}`);
  }
  return { status: "ok", path: realTarget };
}

function checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache) {
  if (cache.has(relPath)) return cache.get(relPath);
  const resolved = resolveContainedFile(baseReal, relPath);
  if (resolved.status !== "ok") {
    findings.push(
      makeFinding(
        "FAIL",
        "manifest-missing-file",
        relPath,
        1,
        1,
        "Expected deliverable file missing",
        "",
      ),
    );
    cache.set(relPath, null);
    return null;
  }
  const text = readRegularUtf8(resolved.path, "manifest-target");
  if (text.length === 0) {
    findings.push(
      makeFinding(
        "FAIL",
        "manifest-empty-file",
        relPath,
        1,
        1,
        "Expected deliverable file is empty",
        "",
      ),
    );
  }
  cache.set(relPath, text);
  return text;
}

export function verifyManifest(
  manifestPath,
  manifestDir,
  readRegularUtf8,
  maxManifestBytes,
) {
  const rawJson = readRegularUtf8(manifestPath, "manifest", maxManifestBytes);
  const spec = parseManifestSpec(rawJson);
  const baseReal = resolveBaseDirectory(manifestDir, spec.baseDir);
  const findings = [];
  const cache = new Map();

  for (const relPath of spec.expectedFiles) {
    checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache);
  }
  for (const [relPath, symbols] of Object.entries(spec.expectedSymbols)) {
    const text = checkTargetFile(
      baseReal,
      relPath,
      readRegularUtf8,
      findings,
      cache,
    );
    if (text === null) continue;
    for (const symbol of symbols) {
      if (!text.includes(symbol)) {
        findings.push(
          makeFinding(
            "FAIL",
            "manifest-missing-symbol",
            relPath,
            1,
            1,
            `Missing expected symbol: ${safeText(symbol)}`,
            symbol,
          ),
        );
      }
    }
  }
  for (const [relPath, keys] of Object.entries(spec.expectedJsonKeys)) {
    const text = checkTargetFile(
      baseReal,
      relPath,
      readRegularUtf8,
      findings,
      cache,
    );
    if (text === null) continue;
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      findings.push(
        makeFinding(
          "FAIL",
          "manifest-invalid-json",
          relPath,
          1,
          1,
          `Target JSON invalid: ${error.message}`,
          "",
        ),
      );
      continue;
    }
    if (!isPlainObject(parsed)) {
      findings.push(
        makeFinding(
          "FAIL",
          "manifest-invalid-json",
          relPath,
          1,
          1,
          "Target JSON must be an object",
          "",
        ),
      );
      continue;
    }
    for (const key of keys) {
      if (!Object.hasOwn(parsed, key)) {
        findings.push(
          makeFinding(
            "FAIL",
            "manifest-missing-json-key",
            relPath,
            1,
            1,
            `Missing required JSON key: ${safeText(key)}`,
            key,
          ),
        );
      }
    }
  }
  return {
    checked: true,
    expectedFilesCount: spec.expectedFiles.length,
    symbolTargetsCount: Object.keys(spec.expectedSymbols).length,
    jsonTargetsCount: Object.keys(spec.expectedJsonKeys).length,
    findings,
  };
}
