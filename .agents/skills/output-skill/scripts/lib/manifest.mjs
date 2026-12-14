/**
 * Deliverable manifest verification with strict relative-path containment.
 */

import { lstatSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { MAX_MANIFEST_BYTES, readRegularUtf8 } from "./io.mjs";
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
    if (!MANIFEST_KEYS.has(key))
      throw new Error(`--manifest: unrecognized property ${safeText(key)}`);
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

function validateRelativeTarget(relPath, fieldLabel = "target path") {
  if (
    typeof relPath !== "string" ||
    relPath.trim() === "" ||
    relPath.includes("\0")
  ) {
    throw new Error(`--manifest: invalid ${fieldLabel} ${safeText(relPath)}`);
  }
  if (
    relPath.includes("\\") ||
    isAbsolute(relPath) ||
    /^[A-Za-z]:/.test(relPath)
  ) {
    throw new Error(
      `--manifest: ${fieldLabel} must be relative using /: ${safeText(relPath)}`,
    );
  }
  const segments = relPath.split("/").filter(Boolean);
  if (
    segments.length === 0 ||
    segments.some((seg) => seg === "." || seg === "..")
  ) {
    throw new Error(
      `--manifest: ${fieldLabel} cannot traverse parents: ${safeText(relPath)}`,
    );
  }
  return segments;
}

function assertInsideRoot(rootReal, targetReal, label) {
  const rel = relative(rootReal, targetReal);
  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${sep}`) ||
    isAbsolute(rel)
  ) {
    throw new Error(`--manifest: ${label} escapes containment root`);
  }
}

function resolveManifestDirectory(manifestDir) {
  const manifestSt = lstatSync(manifestDir, { throwIfNoEntry: false });
  if (!manifestSt || manifestSt.isSymbolicLink() || !manifestSt.isDirectory()) {
    throw new Error(
      "--manifest: manifest directory must be a non-symlink directory",
    );
  }
  return realpathSync(manifestDir);
}

function resolveBaseDirectory(manifestReal, configuredBaseDir) {
  if (configuredBaseDir === ".") return manifestReal;
  const segments = validateRelativeTarget(configuredBaseDir, "baseDir");
  let cur = manifestReal;
  for (const seg of segments) {
    cur = join(cur, seg);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st || st.isSymbolicLink() || !st.isDirectory()) {
      throw new Error(
        "--manifest: baseDir must resolve without symlinks inside manifest directory",
      );
    }
  }
  const baseReal = realpathSync(cur);
  assertInsideRoot(
    manifestReal,
    baseReal,
    `baseDir ${safeText(configuredBaseDir)}`,
  );
  return baseReal;
}

function resolveContainedFile(baseReal, relPath, segments) {
  let cur = baseReal;
  for (let i = 0; i < segments.length; i++) {
    cur = join(cur, segments[i]);
    const st = lstatSync(cur, { throwIfNoEntry: false });
    if (!st) return null;
    if (st.isSymbolicLink())
      throw new Error(
        `--manifest: symlink disallowed in target path ${safeText(relPath)}`,
      );
    if (i < segments.length - 1 && !st.isDirectory()) return null;
    if (i === segments.length - 1 && !st.isFile()) return null;
  }
  const realTarget = realpathSync(cur);
  assertInsideRoot(baseReal, realTarget, safeText(relPath));
  return realTarget;
}

function resolveRefBase(manifestReal, configuredBaseDir, refRoot) {
  const parent = relative(refRoot, manifestReal);
  if (parent !== "")
    assertInsideRoot(refRoot, manifestReal, "manifest directory");
  const segments = parent ? parent.split(sep) : [];
  if (configuredBaseDir !== ".") {
    segments.push(...validateRelativeTarget(configuredBaseDir, "baseDir"));
  }
  return segments;
}

function checkTargetContents(relPath, text, spec, findings) {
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
  if (Object.hasOwn(spec.expectedSymbols, relPath)) {
    for (const symbol of spec.expectedSymbols[relPath]) {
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
  if (Object.hasOwn(spec.expectedJsonKeys, relPath)) {
    checkJsonKeys(relPath, text, spec.expectedJsonKeys[relPath], findings);
  }
}

function checkJsonKeys(relPath, text, keys, findings) {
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
    return;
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
    return;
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

function absentTarget(relPath, present) {
  return present
    ? makeFinding(
        "FAIL",
        "manifest-unscanned-file",
        relPath,
        1,
        1,
        "Expected deliverable was not content-scanned",
        "",
      )
    : makeFinding(
        "FAIL",
        "manifest-missing-file",
        relPath,
        1,
        1,
        "Expected deliverable file missing",
        "",
      );
}

function indexTargets(
  relPaths,
  manifestReal,
  configuredBaseDir,
  refRoot,
  findings,
) {
  const inRef = refRoot !== undefined;
  const refBase = inRef
    ? resolveRefBase(manifestReal, configuredBaseDir, refRoot)
    : null;
  const baseReal = inRef
    ? null
    : resolveBaseDirectory(manifestReal, configuredBaseDir);
  const pending = new Map();
  for (const relPath of relPaths) {
    const segments = validateRelativeTarget(relPath);
    const path = inRef
      ? [...refBase, ...segments].join("/")
      : resolveContainedFile(baseReal, relPath, segments);
    if (path === null) {
      findings.push(absentTarget(relPath, false));
      continue;
    }
    const target = pending.get(path) ?? { relPaths: [], present: !inRef };
    target.relPaths.push(relPath);
    pending.set(path, target);
  }
  return pending;
}

export function prepareManifest(manifestPath, { refRoot, stdin }) {
  const spec = parseManifestSpec(
    readRegularUtf8(manifestPath, "manifest", MAX_MANIFEST_BYTES),
  );
  const symbolPaths = Object.keys(spec.expectedSymbols);
  const jsonPaths = Object.keys(spec.expectedJsonKeys);
  const relPaths = new Set([
    ...spec.expectedFiles,
    ...symbolPaths,
    ...jsonPaths,
  ]);
  if (stdin && relPaths.size > 0) {
    throw new Error(
      "--manifest: named deliverables require a file scan and cannot accompany --stdin",
    );
  }

  const manifestReal = resolveManifestDirectory(dirname(manifestPath));
  const findings = [];
  const pending = indexTargets(
    relPaths,
    manifestReal,
    spec.baseDir,
    refRoot,
    findings,
  );
  return {
    markPresent(path) {
      const target = pending.get(path);
      if (target) target.present = true;
    },
    checkFile(path, text) {
      const target = pending.get(path);
      if (!target) return;
      for (const relPath of target.relPaths)
        checkTargetContents(relPath, text, spec, findings);
      pending.delete(path);
    },
    report() {
      const unscanned = [];
      for (const target of pending.values()) {
        for (const relPath of target.relPaths)
          unscanned.push(absentTarget(relPath, target.present));
      }
      return {
        checked: true,
        expectedFilesCount: spec.expectedFiles.length,
        symbolTargetsCount: symbolPaths.length,
        jsonTargetsCount: jsonPaths.length,
        findings: [...findings, ...unscanned],
      };
    },
  };
}
