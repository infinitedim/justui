import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gitRun, makeFixture, runChecker, runJson } from "./helpers.mts";

test("rejects symlinked dir/root/changed, malformed UTF-8, exact size caps, and prototype manifest keys", (t) => {
  const fx = makeFixture(t);
  const targetDir = join(fx.dir, "real-dir");
  fx.write("outside/secret.txt", "// TODO: outside\n");
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(join(targetDir, "ok.ts"), "export const ok = 1;\n");
  symlinkSync(join(fx.dir, "outside"), join(targetDir, "sym-out"));

  const symRoot = join(fx.dir, "sym-root");
  symlinkSync(targetDir, symRoot);
  assert.equal(runChecker(["--dir", symRoot]).status, 2);
  assert.equal(runJson(["--dir", targetDir], 0).summary.filesScanned, 1);

  const exact2Mib = fx.write(
    "exact-2mib.txt",
    Buffer.alloc(2 * 1024 * 1024, 0x61),
  );
  assert.equal(runJson(["--file", exact2Mib], 0).status, "PASS");
  const exactManifest = fx.write(
    "exact-1mib.json",
    `{"schemaVersion":1}${" ".repeat(1024 * 1024 - 23)}`,
  );
  assert.equal(
    runJson(["--file", exact2Mib, "--manifest", exactManifest], 0).status,
    "PASS",
  );
  const overManifest = fx.write(
    "over-1mib.json",
    Buffer.alloc(1024 * 1024 + 1, 0x20),
  );
  assert.equal(
    runChecker(["--file", exact2Mib, "--manifest", overManifest]).status,
    2,
  );

  const badUtf8 = fx.write("bad.txt", Buffer.from([0x61, 0xff, 0xfe, 0x0a]));
  assert.equal(runChecker(["--file", badUtf8]).status, 2);
  assert.equal(
    runChecker(["--stdin", "--ext", ".txt"], Buffer.from([0x61, 0xff, 0x0a]))
      .status,
    2,
  );
  assert.equal(
    runChecker(["--stdin", "--ext", ".txt"], "a".repeat(2 * 1024 * 1024 + 1))
      .status,
    2,
  );

  const protoManifest = fx.writeJson("proto-manifest.json", {
    schemaVersion: 1,
    expectedJsonKeys: { "proto.json": ["toString", "constructor"] },
  });
  const protoFile = fx.writeJson("proto.json", { ok: 1 });
  const protoReport = runJson(
    ["--file", protoFile, "--manifest", protoManifest],
    1,
  );
  assert.equal(
    protoReport.findings.filter((f) => f.rule === "manifest-missing-json-key")
      .length,
    2,
  );
});

test("rejects malformed UTF-8 in git modes, --ref shell/dash args, and POSIX FIFOs", (t) => {
  const fx = makeFixture(t);
  const repo = join(fx.dir, "repo");
  const outsideFile = fx.write("outside/leak.txt", "ok\n");
  mkdirSync(repo, { recursive: true });
  writeFileSync(join(repo, "ok.ts"), "export const ok = 1;\n");
  writeFileSync(join(repo, "bad-ref.txt"), Buffer.from([0x61, 0xff, 0x0a]));
  gitRun(repo, "init");
  gitRun(repo, "add", ".");
  gitRun(repo, "commit", "-m", "init");

  assert.equal(runChecker(["--ref", "HEAD", "--root", repo]).status, 2);
  writeFileSync(join(repo, "bad-changed.txt"), Buffer.from([0x62, 0xfe, 0x0a]));
  assert.equal(runChecker(["--changed", "--root", repo]).status, 2);

  const marker = join(fx.dir, "pwned");
  assert.equal(
    runChecker(["--ref", `HEAD; touch ${marker}`, "--root", repo]).status,
    2,
  );
  assert.equal(runChecker(["--file", marker]).status, 2);
  assert.equal(runChecker(["--ref", "-n", "--root", repo]).status, 2);
  assert.equal(runChecker(["--ref", "--help", "--root", repo]).status, 2);
  const badRefErr = runChecker(["--ref", "bad\x1b[31mref", "--root", repo]);
  assert.equal(badRefErr.status, 2);
  assert.ok(!badRefErr.stderr.includes("\x1b"));

  symlinkSync(outsideFile, join(repo, "untracked-link.txt"));
  assert.equal(runChecker(["--changed", "--root", repo]).status, 2);

  const fifoPath = join(fx.dir, "pipe.txt");
  try {
    execFileSync("mkfifo", [fifoPath]);
  } catch {
    return;
  }
  assert.equal(runChecker(["--file", fifoPath]).status, 2);
});

test("rejects manifest baseDir traversal, absolute paths, and symlinks while allowing valid subdirs", async (t) => {
  const fx = makeFixture(t);
  const outsideDir = join(fx.dir, "outside");
  const workDir = join(fx.dir, "work");
  mkdirSync(join(outsideDir, "sub"), { recursive: true });
  mkdirSync(join(workDir, "sub"), { recursive: true });
  writeFileSync(
    join(outsideDir, "secret.txt"),
    "TOKEN=synthetic_secret_value\n",
  );
  writeFileSync(
    join(outsideDir, "sub", "secret.txt"),
    "TOKEN=synthetic_nested\n",
  );
  const subFile = fx.write("work/sub/ok.ts", "export const subOk = 1;\n");
  const okFile = join(workDir, "ok.ts");
  writeFileSync(okFile, "export const ok = 1;\n");
  symlinkSync(outsideDir, join(workDir, "sym"));

  await t.test("valid-subdir", () => {
    const validPath = join(workDir, "valid-sub.json");
    writeFileSync(
      validPath,
      JSON.stringify({
        schemaVersion: 1,
        baseDir: "sub",
        expectedFiles: ["ok.ts"],
      }),
    );
    assert.equal(
      runJson(["--file", subFile, "--manifest", validPath], 0).status,
      "PASS",
    );
  });

  for (const [name, baseDir] of [
    ["relative-parent", "../outside"],
    ["nested-parent-traversal", "sub/../../outside"],
    ["absolute-path", outsideDir],
    ["direct-symlink", "sym"],
    ["intermediate-symlink", "sym/sub"],
  ]) {
    await t.test(name, () => {
      const manifestPath = join(workDir, `${name}.json`);
      writeFileSync(
        manifestPath,
        JSON.stringify({
          schemaVersion: 1,
          baseDir,
          expectedFiles: ["secret.txt"],
          expectedJsonKeys: { "secret.txt": ["x"] },
        }),
      );
      assert.equal(
        runChecker(["--file", okFile, "--manifest", manifestPath, "--json"])
          .status,
        2,
      );
    });
  }
});

test("scans bounded comment, regex, throw, and indented Python inputs in linear time", async (t) => {
  await t.test("comment-asterisk-run", () => {
    const t0 = performance.now();
    assert.equal(
      runJson(
        ["--stdin", "--ext", ".ts"],
        0,
        `/* a${"*".repeat(80_000)}b */\nexport const ok = 1;\n`,
      ).status,
      "PASS",
    );
    assert.ok(performance.now() - t0 < 500);
  });
  await t.test("regex-single-line", () => {
    const t0 = performance.now();
    assert.equal(
      runJson(["--stdin", "--ext", ".ts"], 0, `(/[${"([/".repeat(40_000)}\n`)
        .status,
      "PASS",
    );
    assert.ok(performance.now() - t0 < 500);
  });
  await t.test("regex-backslash-newline", () => {
    const t0 = performance.now();
    assert.equal(
      runJson(["--stdin", "--ext", ".ts"], 0, "(/[\\\n".repeat(5_000)).status,
      "PASS",
    );
    assert.ok(performance.now() - t0 < 500);
  });
  await t.test("throw-not-implemented", () => {
    const t0 = performance.now();
    assert.equal(
      runJson(
        ["--stdin", "--ext", ".ts"],
        0,
        `throw new Error("${"not implemented ".repeat(12_000)}\n`,
      ).status,
      "PASS",
    );
    assert.ok(performance.now() - t0 < 500);
  });
  await t.test("python-indented-ellipsis", () => {
    const payload =
      "  x = 1\n" + "    pass\n".repeat(40_000) + "    ...\n".repeat(2_000);
    const t0 = performance.now();
    const report = runJson(["--stdin", "--ext", ".py"], 1, payload);
    assert.equal(report.summary.errors, 2_000);
    assert.ok(performance.now() - t0 < 500);
  });
});

test("blocks git filter.clean execution and core.worktree symlink redirects in --changed", async (t) => {
  const fx = makeFixture(t);
  const repo = join(fx.dir, "repo");
  const outside = join(fx.dir, "outside");
  const sym = join(fx.dir, "sym-outside");
  const marker = join(fx.dir, "filter-ran");
  mkdirSync(repo, { recursive: true });
  mkdirSync(outside, { recursive: true });
  symlinkSync(outside, sym);

  for (const dir of [repo, outside]) {
    writeFileSync(join(dir, ".gitattributes"), "*.txt filter=probe\n");
    writeFileSync(join(dir, "ok.txt"), "hello\n");
    gitRun(dir, "init");
    gitRun(dir, "add", ".");
    gitRun(dir, "commit", "-m", "init");
  }

  await t.test("blocks filter.probe.clean execution", () => {
    gitRun(repo, "config", "filter.probe.clean", `touch "${marker}" && cat`);
    writeFileSync(join(repo, "ok.txt"), "hello\n");
    runJson(["--changed", "--root", repo], 0);
    assert.equal(runChecker(["--file", marker]).status, 2);
  });

  await t.test("rejects core.worktree symlink redirect", () => {
    writeFileSync(join(outside, "leak.ts"), "// TODO: outside\n");
    gitRun(repo, "config", "core.worktree", sym);
    assert.equal(runChecker(["--changed", "--root", repo, "--json"]).status, 2);
  });
});

test("rejects ASCII C0 and DEL control bytes including ESC under --ascii", () => {
  assert.equal(
    runChecker(
      ["--stdin", "--ext", ".txt", "--ascii", "--json"],
      "safe\x1b[31mred\x7f\n",
    ).status,
    1,
  );
});
