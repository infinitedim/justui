/**
 * Deliverable manifest verification with strict relative-path containment.
 */

import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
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
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    throw new Error(`--manifest: ${label} must be an array of nonempty strings`);
  }
  return value;
}

function validateStringListMap(value, label) {
  if (!isPlainObject(value)) {
    throw new Error(`--manifest: ${label} must be an object mapping file paths to string arrays`);
  }
  for (const [key, list] of Object.entries(value)) {
    if (key.trim() === "") throw new Error(`--manifest: ${label} contains an empty path`);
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
    if (!MANIFEST_KEYS.has(key)) throw new Error(`--manifest: unrecognized property ${safeText(key)}`);
  }
  if (parsed.baseDir !== undefined && (typeof parsed.baseDir !== "string" || parsed.baseDir.trim() === "")) {
    throw new Error("--manifest: baseDir must be a nonempty string");
  }
  return {
    baseDir: parsed.baseDir ?? ".",
    expectedFiles: parsed.expectedFiles === undefined ? [] : validateStringArray(parsed.expectedFiles, "expectedFiles"),
    expectedSymbols: parsed.expectedSymbols === undefined ? {} : validateStringListMap(parsed.expectedSymbols, "expectedSymbols"),
    expectedJsonKeys: parsed.expectedJsonKeys === undefined ? {} : validateStringListMap(parsed.expectedJsonKeys, "expectedJsonKeys"),
  };
}

function validateRelativeTarget(relPath, fieldLabel = "target path") {
  if (typeof relPath !== "string" || relPath.trim() === "" || relPath.includes("\0")) {
    throw new Error(`--manifest: invalid ${fieldLabel} ${safeText(relPath)}`);
  }
  if (relPath.includes("\\") || isAbsolute(relPath) || /^[A-Za-z]:/.test(relPath)) {
    throw new Error(`--manifest: ${fieldLabel} must be relative using /: ${safeText(relPath)}`);
  }
  const segments = relPath.split("/").filter(Boolean);
  if (segments.length === 0 || segments.some((seg) => seg === "." || seg === "..")) {
    throw new Error(`--manifest: ${fieldLabel} cannot traverse parents: ${safeText(relPath)}`);
  }
  return segments;
}

function assertInsideRoot(rootReal, targetReal, label) {
  const rel = relative(rootReal, targetReal);
  if (rel === "" || rel === ".." || rel.startsWith("../") || isAbsolute(rel)) {
    throw new Error(`--manifest: ${label} escapes containment root`);
  }
}

function resolveBaseDirectory(manifestDir, configuredBaseDir) {
  const manifestSt = lstatSync(manifestDir, { throwIfNoEntry: false });
  if (!manifestSt || manifestSt.isSymbolicLink() || !manifestSt.isDirectory()) {
    throw new Error("--manifest: manifest directory must be a non-symlink directory");
  }
  const manifestReal = realpathSync(manifestDir);
  if (configuredBaseDir === ".") return manifestReal;
  const segments = validateRelativeTarget(configuredBaseDir, "baseDir");
  let cur = manifestReal;
  for (const seg of segments) {
    cur = join(cur, seg);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st || st.isSymbolicLink() || !st.isDirectory()) {
      throw new Error("--manifest: baseDir must resolve without symlinks inside manifest directory");
    }
  }
  const baseReal = realpathSync(cur);
  assertInsideRoot(manifestReal, baseReal, `baseDir ${safeText(configuredBaseDir)}`);
  return baseReal;
}

function resolveContainedFile(baseReal, relPath) {
  const segments = validateRelativeTarget(relPath);
  let cur = baseReal;
  for (let i = 0; i < segments.length; i++) {
    cur = join(cur, segments[i]);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return { status: "missing", path: cur };
    if (st.isSymbolicLink()) throw new Error(`--manifest: symlink disallowed in target path ${safeText(relPath)}`);
    if (i < segments.length - 1 && !st.isDirectory()) return { status: "missing", path: cur };
    if (i === segments.length - 1 && !st.isFile()) return { status: "missing", path: cur };
  }
  const realTarget = realpathSync(cur);
  assertInsideRoot(baseReal, realTarget, safeText(relPath));
  return { status: "ok", path: realTarget };
}

function checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache) {
  if (cache.has(relPath)) return cache.get(relPath);
  const resolved = resolveContainedFile(baseReal, relPath);
  if (resolved.status !== "ok") {
    findings.push(makeFinding("FAIL", "manifest-missing-file", relPath, 1, 1, "Expected deliverable file missing", ""));
    cache.set(relPath, null);
    return null;
  }
  const text = readRegularUtf8(resolved.path, "manifest-target");
  if (text.length === 0) {
    findings.push(makeFinding("FAIL", "manifest-empty-file", relPath, 1, 1, "Expected deliverable file is empty", ""));
  }
  cache.set(relPath, text);
  return text;
}

function checkSymbolTargets(baseReal, expectedSymbols, readRegularUtf8, findings, cache) {
  for (const [relPath, symbols] of Object.entries(expectedSymbols)) {
    const text = checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache);
    if (text === null) continue;
    for (const symbol of symbols) {
      if (!text.includes(symbol)) {
        findings.push(makeFinding("FAIL", "manifest-missing-symbol", relPath, 1, 1, `Missing expected symbol: ${safeText(symbol)}`, symbol));
      }
    }
  }
}

function checkJsonTargets(baseReal, expectedJsonKeys, readRegularUtf8, findings, cache) {
  for (const [relPath, keys] of Object.entries(expectedJsonKeys)) {
    const text = checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache);
    if (text === null) continue;
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      findings.push(makeFinding("FAIL", "manifest-invalid-json", relPath, 1, 1, `Target JSON invalid: ${error.message}`, ""));
      continue;
    }
    if (!isPlainObject(parsed)) {
      findings.push(makeFinding("FAIL", "manifest-invalid-json", relPath, 1, 1, "Target JSON must be an object", ""));
      continue;
    }
    for (const key of keys) {
      if (!Object.hasOwn(parsed, key)) {
        findings.push(makeFinding("FAIL", "manifest-missing-json-key", relPath, 1, 1, `Missing required JSON key: ${safeText(key)}`, key));
      }
    }
  }
}

export function verifyManifest(manifestPath, manifestDir, readRegularUtf8, maxManifestBytes) {
  const rawJson = readRegularUtf8(manifestPath, "manifest", maxManifestBytes);
  const spec = parseManifestSpec(rawJson);
  const baseReal = resolveBaseDirectory(manifestDir, spec.baseDir);
  const findings = [];
  const cache = new Map();

  for (const relPath of spec.expectedFiles) {
    checkTargetFile(baseReal, relPath, readRegularUtf8, findings, cache);
  }
  checkSymbolTargets(baseReal, spec.expectedSymbols, readRegularUtf8, findings, cache);
  checkJsonTargets(baseReal, spec.expectedJsonKeys, readRegularUtf8, findings, cache);
  return {
    checked: true,
    expectedFilesCount: spec.expectedFiles.length,
    symbolTargetsCount: Object.keys(spec.expectedSymbols).length,
    jsonTargetsCount: Object.keys(spec.expectedJsonKeys).length,
    findings,
  };
}
