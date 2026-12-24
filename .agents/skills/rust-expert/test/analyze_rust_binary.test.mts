import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import type { ArtifactReport } from "../scripts/analyze_rust_binary.mts";

const script = fileURLToPath(
  new URL("../scripts/analyze_rust_binary.mts", import.meta.url),
);

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "rust-expert-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const file = (name: string, contents: string | Buffer) => {
    const path = join(dir, name);
    writeFileSync(path, contents);
    return path;
  };
  const json = (name: string, contents: unknown) =>
    file(name, JSON.stringify(contents));
  return { dir, file, json };
}

function report(result: ReturnType<typeof run>, code = 0): ArtifactReport {
  assert.equal(result.status, code, result.stderr);
  assert.equal(result.stderr, "");
  return JSON.parse(result.stdout);
}

function assertError(result: ReturnType<typeof run>, message: RegExp) {
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, message);
}

function baselineReport(
  files: ReturnType<typeof fixture>,
  contents: string | Buffer,
  context: string | null = "release-target-v1",
) {
  const binary = files.file("baseline binary", contents);
  const contextArgs = context === null ? [] : ["--context", context];
  const baseline = report(run("--binary", binary, ...contextArgs, "--json"));
  return files.json("baseline report.json", baseline);
}

test("measures explicit binary and archive paths and hashes all bytes", (t) => {
  const files = fixture(t);
  const binary = files.file("binary with spaces", "abc");
  const archiveBytes = Buffer.alloc(128 * 1024 + 11, 0xa5);
  const archive = files.file("archive with spaces.zip", archiveBytes);
  const expectedBinaryHash =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const expectedArchiveHash = createHash("sha256")
    .update(archiveBytes)
    .digest("hex");
  const context = "release v1 | <img>\nnext line";
  const args = ["--binary", binary, "--archive", archive, "--context", context];

  const result = run(...args, "--json");
  const value = report(result);
  assert.equal(value.schemaVersion, 1);
  assert.equal(value.context, context);
  assert.equal(value.status, "SKIP");
  assert.equal(value.missingRequiredEvidence, false);
  assert.equal(value.artifacts.binary.bytes, 3);
  assert.equal(value.artifacts.binary.sha256, expectedBinaryHash);
  assert.equal(value.artifacts.archive.bytes, archiveBytes.length);
  assert.equal(value.artifacts.archive.sha256, expectedArchiveHash);
  assert.equal(
    value.artifacts.binary.checks.absolute.reason,
    "budget-not-configured",
  );
  assert.ok(!result.stdout.includes(files.dir));

  const markdown = run(...args);
  assert.equal(markdown.status, 0);
  assert.equal(markdown.stderr, "");
  assert.match(markdown.stdout, /Overall status \*\*SKIP\*\*/);
  assert.ok(markdown.stdout.includes(expectedArchiveHash));
  assert.ok(markdown.stdout.includes(String(archiveBytes.length)));
  assert.ok(!markdown.stdout.includes("<img>"));
  assert.ok(!markdown.stdout.includes(files.dir));
  assert.deepEqual(readFileSync(archive), archiveBytes);
  assert.equal(readFileSync(binary, "utf8"), "abc");
  assert.deepEqual(readdirSync(files.dir).sort(), [
    "archive with spaces.zip",
    "binary with spaces",
  ]);
});

test("evaluates independent absolute and relative budgets with strict greater-than thresholds", (t) => {
  const files = fixture(t);
  const baseline = baselineReport(files, Buffer.alloc(1_000));
  const binary = files.file("candidate", Buffer.alloc(1_100));
  const budgets = files.json("budgets.json", {
    binary: {
      warnBytes: 1_100,
      failBytes: 1_200,
      warnGrowthPercent: 10,
      failGrowthPercent: 25,
    },
  });

  const value = report(
    run(
      "--binary",
      binary,
      "--context",
      "release-target-v1",
      "--baseline",
      baseline,
      "--budgets",
      budgets,
      "--fail-on",
      "warn",
      "--json",
    ),
  );
  assert.equal(value.status, "PASS");
  assert.deepEqual(value.artifacts.binary.comparison, {
    state: "COMPARABLE",
    reason: "matching-context",
    baselineBytes: 1_000,
    deltaBytes: 100,
    growthPercent: 10,
  });
  assert.deepEqual(value.artifacts.binary.checks.absolute, {
    status: "PASS",
    reason: "within-limit",
    warn: 1_100,
    fail: 1_200,
  });
  assert.equal(value.artifacts.binary.checks.growth.status, "PASS");
  assert.equal(value.artifacts.archive.bytes, null);
  assert.equal(value.artifacts.archive.checks.absolute.status, "SKIP");
});

test("uses fail-on severity only for measured budget violations", (t) => {
  const files = fixture(t);
  const binary = files.file("candidate", Buffer.alloc(10));
  const warns = files.json("warn.json", {
    binary: { warnBytes: 9, failBytes: 10 },
  });
  const fails = files.json("fail.json", { binary: { failBytes: 9 } });
  const args = ["--binary", binary, "--json"];

  assert.equal(report(run(...args, "--budgets", warns)).status, "WARN");
  assert.equal(
    report(run(...args, "--budgets", warns, "--fail-on", "fail")).status,
    "WARN",
  );
  assert.equal(
    report(run(...args, "--budgets", warns, "--fail-on", "warn"), 1).status,
    "WARN",
  );
  assert.equal(report(run(...args, "--budgets", fails)).status, "FAIL");
  assert.equal(
    report(run(...args, "--budgets", fails, "--fail-on", "fail"), 1).status,
    "FAIL",
  );
  assert.equal(
    report(run(...args, "--budgets", fails, "--fail-on", "warn"), 1).status,
    "FAIL",
  );
});

test("lets missing required archive evidence take precedence over size failure", (t) => {
  const files = fixture(t);
  const binary = files.file("candidate", "abc");
  const budgets = files.json("budgets.json", {
    binary: { failBytes: 0 },
    archive: { warnBytes: 10 },
  });
  const args = ["--binary", binary, "--budgets", budgets, "--json"];
  for (const mode of ["none", "fail", "warn"]) {
    const value = report(run(...args, "--fail-on", mode), 3);
    assert.equal(value.status, "FAIL");
    assert.equal(value.missingRequiredEvidence, true);
    assert.equal(value.artifacts.binary.checks.absolute.status, "FAIL");
    assert.equal(value.artifacts.archive.checks.absolute.status, "UNAVAILABLE");
    assert.equal(
      value.artifacts.archive.checks.absolute.reason,
      "artifact-unavailable",
    );
  }
});

test("treats absent or incompatible relative evidence as required when growth is budgeted", (t) => {
  const files = fixture(t);
  const baseline = baselineReport(files, Buffer.alloc(10));
  const noContext = baselineReport(fixture(t), Buffer.alloc(10), null);
  const zero = baselineReport(fixture(t), Buffer.alloc(0));
  const binary = files.file("candidate", Buffer.alloc(11));
  const budgets = files.json("budgets.json", {
    binary: { failBytes: 15, warnGrowthPercent: 5 },
  });
  const args = ["--binary", binary, "--budgets", budgets, "--json"];
  const cases: [string[], string, string][] = [
    [[], "UNAVAILABLE", "baseline-not-provided"],
    [["--baseline", baseline], "INCONCLUSIVE", "context-unavailable"],
    [
      ["--context", "release-target-v1", "--baseline", noContext],
      "INCONCLUSIVE",
      "context-unavailable",
    ],
    [
      ["--context", "other-target", "--baseline", baseline],
      "INCONCLUSIVE",
      "context-mismatch",
    ],
    [
      ["--context", "release-target-v1", "--baseline", zero],
      "INCONCLUSIVE",
      "baseline-zero-bytes",
    ],
  ];

  for (const [extra, status, reason] of cases) {
    const value = report(run(...args, ...extra), 3);
    assert.equal(value.status, status);
    assert.equal(value.missingRequiredEvidence, true);
    assert.equal(value.artifacts.binary.checks.absolute.status, "PASS");
    assert.deepEqual(value.artifacts.binary.checks.growth, {
      status,
      reason,
      warn: 5,
      fail: null,
    });
    assert.equal(value.artifacts.binary.comparison.growthPercent, null);
  }

  const descriptive = report(
    run("--binary", binary, "--baseline", baseline, "--json"),
  );
  assert.equal(descriptive.artifacts.binary.comparison.state, "INCONCLUSIVE");
  assert.equal(descriptive.status, "SKIP");
  assert.equal(descriptive.missingRequiredEvidence, false);
});

test("uses independent comparisons for binary and archive", (t) => {
  const files = fixture(t);
  const binary = files.file("candidate", Buffer.alloc(100));
  const archive = files.file("distribution", Buffer.alloc(50));
  const context = ["--context", "release-target-v1", "--json"];
  const baselineWithoutArchive = baselineReport(files, Buffer.alloc(100));
  const budgets = files.json("budgets.json", {
    archive: { warnGrowthPercent: 5, failGrowthPercent: 10 },
  });
  const args = [
    "--binary",
    binary,
    "--archive",
    archive,
    "--budgets",
    budgets,
    "--fail-on",
    "warn",
    ...context,
  ];

  const missing = report(run(...args, "--baseline", baselineWithoutArchive), 3);
  assert.equal(missing.artifacts.binary.comparison.state, "COMPARABLE");
  assert.equal(
    missing.artifacts.archive.checks.growth.reason,
    "baseline-artifact-unavailable",
  );

  const previousArchive = files.file("previous distribution", Buffer.alloc(40));
  const previous = report(
    run("--binary", binary, "--archive", previousArchive, ...context),
  );
  const baselineWithArchive = files.json("full baseline.json", previous);
  const measured = report(run(...args, "--baseline", baselineWithArchive), 1);
  assert.equal(measured.artifacts.archive.comparison.deltaBytes, 10);
  assert.equal(measured.artifacts.archive.comparison.growthPercent, 25);
  assert.equal(measured.artifacts.archive.checks.growth.status, "FAIL");
  assert.equal(measured.artifacts.binary.comparison.growthPercent, 0);
});

test("rejects malformed, oversized, or unrecognized budget input", (t) => {
  const files = fixture(t);
  const binary = files.file("candidate", "abc");
  const invalid: [string | Buffer, RegExp][] = [
    ["{", /invalid JSON/],
    ['{"private-path":2}', /expected an object/],
    ['{"binary":{"unexpected":2}}', /invalid binary policy object/],
    ['{"binary":{"warnBytes":1.5}}', /invalid binary.warnBytes limit/],
    [
      '{"binary":{"warnBytes":9007199254740992}}',
      /invalid binary.warnBytes limit/,
    ],
    ['{"binary":{"warnBytes":null}}', /invalid binary.warnBytes limit/],
    [
      '{"binary":{"failGrowthPercent":1e400}}',
      /invalid binary.failGrowthPercent limit/,
    ],
    [
      '{"binary":{"failGrowthPercent":-1}}',
      /invalid binary.failGrowthPercent limit/,
    ],
    [
      '{"archive":{"warnGrowthPercent":2,"failGrowthPercent":1}}',
      /fail limit must be at least/,
    ],
    [Buffer.from([0xff]), /--budgets/],
    [" ".repeat(1024 * 1024 + 1), /JSON exceeds 1 MiB/],
  ];
  for (const [contents, reason] of invalid) {
    const budgets = files.file("invalid.json", contents);
    assertError(
      run("--binary", binary, "--budgets", budgets, "--json"),
      reason,
    );
  }
});

test("rejects unsupported or malformed baseline reports", (t) => {
  const files = fixture(t);
  const binary = files.file("candidate", "abc");
  const valid = report(run("--binary", binary, "--json"));
  const invalid: [unknown, RegExp][] = [
    [{ ...valid, schemaVersion: 2 }, /schemaVersion 1/],
    [{ ...valid, context: 3 }, /invalid context/],
    [{ ...valid, artifacts: [] }, /missing artifact measurements/],
    [
      { ...valid, artifacts: { archive: valid.artifacts.archive } },
      /invalid binary measurement/,
    ],
    [
      {
        ...valid,
        artifacts: {
          ...valid.artifacts,
          binary: { bytes: -1, sha256: "0".repeat(64) },
        },
      },
      /invalid binary measurement/,
    ],
    [
      {
        ...valid,
        artifacts: { ...valid.artifacts, binary: { bytes: 3, sha256: "" } },
      },
      /invalid binary measurement/,
    ],
    [
      {
        ...valid,
        artifacts: {
          ...valid.artifacts,
          binary: { bytes: 3, sha256: `${"0".repeat(64)}\n` },
        },
      },
      /invalid binary measurement/,
    ],
    [
      {
        ...valid,
        artifacts: {
          ...valid.artifacts,
          archive: { bytes: null, sha256: "0".repeat(64) },
        },
      },
      /invalid archive measurement/,
    ],
  ];
  for (const [value, reason] of invalid) {
    const baseline = files.json("invalid-baseline.json", value);
    assertError(
      run("--binary", binary, "--baseline", baseline, "--json"),
      reason,
    );
  }
});

test("reports input errors on stderr without echoing file paths", (t) => {
  const files = fixture(t);
  const missing = join(files.dir, "absent binary");
  const result = run("--binary", missing, "--json");
  assertError(result, /--binary: ENOENT/);
  assert.ok(!result.stderr.includes(files.dir));
  assertError(run("--binary", files.dir, "--json"), /expected a regular file/);

  const binary = files.file("candidate", "abc");
  assertError(
    run("--binary", binary, "--archive", files.dir, "--json"),
    /--archive: expected a regular file/,
  );
  assertError(
    run("--binary", binary, "--baseline", files.dir, "--json"),
    /--baseline: expected a regular file/,
  );
  assertError(
    run("--binary", binary, "--budgets", files.dir, "--json"),
    /--budgets: expected a regular file/,
  );
});

test("validates invocation flags and shows usage without reading artifacts", (t) => {
  const files = fixture(t);
  const missing = join(files.dir, "absent binary");
  const help = run("--help", "--binary", missing);
  assert.equal(help.status, 0);
  assert.equal(help.stderr, "");
  assert.match(help.stdout, /^Usage:/);
  assertError(run("--json"), /--binary requires a file/);
  assertError(
    run("--binary", missing, "--context", "  "),
    /--context requires a nonempty ID/,
  );
  assertError(
    run("--binary", missing, "--binary", missing),
    /--binary was supplied more than once/,
  );
  assertError(
    run("--binary", missing, "--budgets="),
    /--budgets requires a file/,
  );
  assertError(
    run("--binary", missing, "--fail-on", "skip"),
    /--fail-on must be none, fail, or warn/,
  );
  assertError(run("--unknown"), /invalid arguments/);
});
