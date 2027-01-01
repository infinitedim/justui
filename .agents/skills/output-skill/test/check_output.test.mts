import assert from "node:assert/strict";
import { rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  gitRun,
  makeFixture,
  runChecker,
  runJson,
  SKILL_DIR,
} from "./helpers.mts";

test("detects placeholder comments and runtime stubs across languages", () => {
  const cases: [string, string, string][] = [
    [".ts", "// ...\nexport const x = 1;\n", "placeholder-comment"],
    [".dart", "/* ... */\nvoid f() {}\n", "placeholder-comment"],
    [".py", "# rest of code\nx = 1\n", "placeholder-comment"],
    [".sql", "-- implement here\nSELECT 1;\n", "placeholder-comment"],
    [
      ".html",
      "<!-- similar to above -->\n<div>ok</div>\n",
      "placeholder-comment",
    ],
    [".rs", "fn run() {\n    todo!();\n}\n", "runtime-stub"],
    [".rs", "fn run() {\n    unimplemented!();\n}\n", "runtime-stub"],
    [".dart", "void run() { throw UnimplementedError(); }\n", "runtime-stub"],
    [".py", "def run():\n    raise NotImplementedError()\n", "runtime-stub"],
    [".py", "def run():\n    ...\n", "bare-ellipsis-line"],
    [
      ".ts",
      "function f() { throw new Error('Not implemented yet'); }\n",
      "runtime-stub",
    ],
  ];
  for (const [ext, body, rule] of cases) {
    const report = runJson(["--stdin", "--ext", ext], 1, body);
    assert.equal(report.status, "FAIL");
    assert.ok(
      report.findings.some((f) => f.rule === rule),
      `expected ${rule} for ${ext}`,
    );
  }
});

test("allows valid spread, Rust ranges/struct-update, Python overloads, and strings", () => {
  const ts = [
    "export const merge = (a: Record<string, number>, ...rest: Array<Partial<Record<string, number>>>) => {",
    "  const msg = 'Never write // ... or throw new Error(\"not implemented\")';",
    "  const re = /[\"'`]/;",
    "  return { ...a, ...rest[0], len: msg.length + Number(re.test('a')) };",
    "};",
  ].join("\n");
  assert.equal(runJson(["--stdin", "--ext", ".ts"], 0, ts).status, "PASS");

  const rust = [
    "fn build(port: u16) -> Cfg {",
    '    let raw = r#"// ... inside raw string"#;',
    "    for _i in 0..10 {}",
    "    let _c: char = 'x';",
    "    Cfg { port, ..Cfg::default() }",
    "}",
  ].join("\n");
  assert.equal(runJson(["--stdin", "--ext", ".rs"], 0, rust).status, "PASS");

  const py = [
    "from typing import Protocol, overload",
    "class Codec(Protocol):",
    "    def dump(self, v: object) -> bytes: ...",
    "@overload",
    "def f(x: int) -> str: ...",
  ].join("\n");
  assert.equal(runJson(["--stdin", "--ext", ".py"], 0, py).status, "PASS");
  assert.equal(
    runJson(["--stdin", "--ext", ".pyi"], 0, "def g(x: int) -> str:\n    ...\n")
      .status,
    "PASS",
  );
});

test("enforces ticketed WARN vs unticketed FAIL for deferred markers", () => {
  const unticketed = runJson(
    ["--stdin", "--ext", ".ts"],
    1,
    "// TODO: add retry\n",
  );
  assert.equal(unticketed.findings[0]?.rule, "untracked-deferred-marker");
  assert.equal(unticketed.findings[0]?.severity, "FAIL");

  const ticketed =
    "// TODO(#123): remove after v2 sunset\n// FIXME(CORE-42): handle edge\n";
  const warnRun = runJson(["--stdin", "--ext", ".ts"], 0, ticketed);
  assert.equal(warnRun.status, "WARN");
  assert.equal(warnRun.summary.warnings, 2);

  const strictRun = runJson(
    ["--stdin", "--ext", ".ts", "--strict"],
    1,
    ticketed,
  );
  assert.equal(strictRun.status, "FAIL");
  assert.equal(strictRun.summary.errors, 2);
});

test("scans markdown fences with accurate line offsets, JSON, and pause checkpoints", () => {
  const fencedStub = "# Doc\n\n```rust\nfn x() {\n    todo!();\n}\n```\n";
  const fencedReport = runJson(["--stdin", "--ext", ".md"], 1, fencedStub);
  assert.equal(fencedReport.findings[0]?.rule, "runtime-stub");
  assert.equal(fencedReport.findings[0]?.line, 5);

  const nestedFence = "````markdown\n```ts\nexport const ok = 1;\n```\n````\n";
  assert.equal(
    runJson(["--stdin", "--ext", ".md"], 0, nestedFence).status,
    "PASS",
  );

  const badMd =
    "## Table\n\n| Flag | Desc |\n| --- | --- |\n| ... | ... |\n\nLeft out for brevity.\n";
  const mdReport = runJson(["--stdin", "--ext", ".md"], 1, badMd);
  assert.ok(mdReport.findings.some((f) => f.rule === "table-ellipsis-row"));
  assert.ok(
    mdReport.findings.some((f) => f.rule === "prose-truncation-phrase"),
  );

  assert.ok(
    runJson(
      ["--stdin", "--ext", ".md"],
      1,
      "```ts\nconst x = 1;\n",
    ).findings.some((f) => f.rule === "unclosed-code-fence"),
  );
  assert.ok(
    runJson(["--stdin", "--ext", ".json"], 1, '{"a": 1').findings.some(
      (f) => f.rule === "invalid-json",
    ),
  );
  assert.ok(
    runJson(["--stdin", "--ext", ".jsonl"], 1, '{"a":1}\n{"b":').findings.some(
      (f) => f.rule === "invalid-jsonl",
    ),
  );

  const goodPause =
    'Part 1 done.\n\n[PAUSED - 1 of 3 complete. Send "continue" to resume from: src/b.ts]\n';
  assert.equal(
    runJson(["--stdin", "--ext", ".md"], 0, goodPause).status,
    "PASS",
  );
  assert.ok(
    runJson(
      ["--stdin", "--ext", ".md"],
      1,
      '[PAUSED - 2 of 2 complete. Send "continue" to resume from: x]\n',
    ).findings.some((f) => f.rule === "pause-marker-invalid"),
  );
  assert.ok(
    runJson(
      ["--stdin", "--ext", ".md"],
      1,
      '[PAUSED - 1 of 2 complete. Send "continue" to resume from: x]\n\nExtra\n',
    ).findings.some((f) => f.rule === "pause-marker-not-at-end"),
  );
});

test("verifies deliverables via --manifest and detects missing files, symbols, and keys", (t) => {
  const fx = makeFixture(t);
  const src = fx.write("src/app.ts", "export function boot() { return 1; }\n");
  const meta = fx.writeJson("meta.json", { version: 1, name: "ok" });
  const extra = fx.write("extra.ts", "export const extra = 1;\n");
  fx.writeJson("other.json", { ready: true });
  const manifest = fx.writeJson("deliverables.json", {
    schemaVersion: 1,
    baseDir: ".",
    expectedFiles: ["src/app.ts", "meta.json"],
    expectedSymbols: {
      "src/app.ts": ["export function boot"],
      "extra.ts": ["export const extra"],
    },
    expectedJsonKeys: {
      "meta.json": ["version", "name"],
      "other.json": ["ready"],
    },
  });
  const partial = runJson(
    ["--file", src, "--file", src, "--manifest", manifest],
    1,
  );
  assert.equal(partial.summary.filesScanned, 2);
  assert.deepEqual(
    partial.findings.map(({ rule, file }) => [rule, file]).sort(),
    [
      ["manifest-unscanned-file", "extra.ts"],
      ["manifest-unscanned-file", "meta.json"],
      ["manifest-unscanned-file", "other.json"],
    ],
  );
  const other = join(fx.dir, "other.json");
  assert.equal(
    runJson([
      "--file",
      src,
      "--file",
      meta,
      "--file",
      extra,
      "--file",
      other,
      "--manifest",
      manifest,
    ]).summary.filesScanned,
    4,
  );

  const badManifest = fx.writeJson("bad.json", {
    schemaVersion: 1,
    expectedFiles: ["missing.ts"],
    expectedSymbols: { "src/app.ts": ["missingFn"] },
    expectedJsonKeys: { "meta.json": ["missingKey"] },
  });
  const failReport = runJson(
    ["--file", src, "--file", meta, "--manifest", badManifest],
    1,
  );
  const rules = new Set(failReport.findings.map((f) => f.rule));
  assert.ok(rules.has("manifest-missing-file"));
  assert.ok(rules.has("manifest-missing-symbol"));
  assert.ok(rules.has("manifest-missing-json-key"));
});

test("requires actual content scans for manifest files selected by --dir", (t) => {
  const fx = makeFixture(t);
  fx.write("delivery/docs/intro.md", "# Intro\n");
  fx.write("delivery/more.md", "# More\n");
  fx.write("delivery/node_modules/skipped.txt", "skipped\n");
  fx.write("delivery/asset.png", "skipped\n");
  fx.write("delivery/nul.txt", Buffer.from([0x61, 0x00]));
  const manifest = fx.writeJson("delivery.json", {
    schemaVersion: 1,
    baseDir: "delivery",
    expectedFiles: ["docs/intro.md", "more.md"],
  });
  const directory = join(fx.dir, "delivery");
  const partial = runJson(
    ["--dir", join(directory, "docs"), "--manifest", manifest],
    1,
  );
  assert.equal(partial.summary.filesScanned, 1);
  assert.deepEqual(
    partial.findings.map(({ rule, file }) => [rule, file]),
    [["manifest-unscanned-file", "more.md"]],
  );
  assert.equal(
    runJson(["--dir", directory, "--manifest", manifest]).summary.filesScanned,
    2,
  );

  const skipped = fx.writeJson("skipped.json", {
    schemaVersion: 1,
    baseDir: "delivery",
    expectedFiles: ["node_modules/skipped.txt", "asset.png", "nul.txt"],
  });
  const report = runJson(["--dir", directory, "--manifest", skipped], 1);
  assert.equal(report.summary.filesScanned, 2);
  assert.ok(
    report.findings.every(({ rule }) => rule === "manifest-unscanned-file"),
  );
  assert.equal(report.findings.length, 3);
});

test("checks manifest paths against the selected Git scan", (t) => {
  const fx = makeFixture(t);
  fx.write("delivery/src/app.ts", "export const committed = 1;\n");
  fx.writeJson("delivery/data.json", { committed: true });
  fx.write("delivery/asset.png", "skipped\n");
  const manifest = fx.writeJson("delivery/manifest.json", {
    schemaVersion: 1,
    expectedFiles: ["src/app.ts"],
    expectedSymbols: { "src/app.ts": ["export const committed"] },
    expectedJsonKeys: { "data.json": ["committed"] },
  });
  gitRun(fx.dir, "init");
  gitRun(fx.dir, "add", ".");
  gitRun(fx.dir, "commit", "-m", "init");

  fx.write("delivery/src/app.ts", "export const changed = 1;\n");
  const changed = ["--changed", "--root", fx.dir, "--manifest", manifest];
  const partial = runJson(changed, 1);
  assert.equal(partial.summary.filesScanned, 1);
  assert.deepEqual(
    partial.findings.map(({ rule, file }) => [rule, file]).sort(),
    [
      ["manifest-missing-symbol", "src/app.ts"],
      ["manifest-unscanned-file", "data.json"],
    ],
  );
  fx.writeJson("delivery/data.json", { committed: true, uncommitted: true });
  fx.write("delivery/src/app.ts", "export const committed = 2;\n");
  assert.equal(runJson(changed).summary.filesScanned, 2);

  rmSync(join(fx.dir, "delivery", "data.json"));
  fx.write("delivery/src/app.ts", "export const changed = 1;\n");
  const ref = ["--ref", "HEAD", "--root", fx.dir, "--manifest", manifest];
  assert.equal(runJson(ref).summary.filesScanned, 3);
  fx.writeJson("delivery/uncommitted.json", { ready: true });
  fx.writeJson("delivery/manifest.json", {
    schemaVersion: 1,
    expectedFiles: ["asset.png"],
    expectedJsonKeys: { "uncommitted.json": ["ready"] },
  });
  const snapshot = runJson(ref, 1);
  assert.deepEqual(
    snapshot.findings.map(({ rule, file }) => [rule, file]).sort(),
    [
      ["manifest-missing-file", "uncommitted.json"],
      ["manifest-unscanned-file", "asset.png"],
    ],
  );
  rmSync(join(fx.dir, "delivery", "src"), { recursive: true });
  fx.writeJson("delivery/manifest.json", {
    schemaVersion: 1,
    baseDir: "src",
    expectedSymbols: { "app.ts": ["export const committed"] },
  });
  assert.equal(runJson(ref).status, "PASS");
});

test("keeps ref manifest paths inside the selected repository", (t) => {
  const fx = makeFixture(t);
  const file = fx.write("repo/file.txt", "finished\n");
  const repo = join(fx.dir, "repo");
  gitRun(repo, "init");
  gitRun(repo, "add", ".");
  gitRun(repo, "commit", "-m", "init");
  const ref = ["--ref", "HEAD", "--root", repo, "--manifest"];
  const outside = fx.writeJson("manifest.json", {
    schemaVersion: 1,
    baseDir: "repo",
    expectedFiles: ["file.txt"],
  });
  assert.equal(runJson(["--file", file, "--manifest", outside]).status, "PASS");
  assert.equal(runChecker([...ref, outside]).status, 2);

  const traversal = fx.writeJson("repo/manifest.json", {
    schemaVersion: 1,
    expectedFiles: ["../file.txt"],
  });
  assert.equal(runChecker([...ref, traversal]).status, 2);
});

test(
  "rejects lossy Git path matches with a manifest",
  { skip: process.platform !== "linux" },
  (t) => {
    const fx = makeFixture(t);
    const expected = "file-\uFFFD.txt";
    const invalid = Buffer.concat([
      Buffer.from(join(fx.dir, "file-")),
      Buffer.from([0xff]),
      Buffer.from(".txt"),
    ]);
    const manifest = fx.writeJson("manifest.json", {
      schemaVersion: 1,
      expectedFiles: [expected],
    });
    writeFileSync(invalid, "finished\n");
    gitRun(fx.dir, "init");
    gitRun(fx.dir, "add", ".");
    gitRun(fx.dir, "commit", "-m", "record raw path");
    const options = ["--root", fx.dir, "--manifest", manifest];
    const ref = runChecker(["--ref", "HEAD", ...options]);
    assert.equal(ref.status, 2);
    assert.match(ref.stderr, /invalid UTF-8/);

    rmSync(invalid);
    fx.write(expected, "finished\n");
    gitRun(fx.dir, "add", "-A");
    gitRun(fx.dir, "commit", "-m", "record UTF-8 path");
    writeFileSync(invalid, "finished\n");
    const changed = runChecker(["--changed", ...options]);
    assert.equal(changed.status, 2);
    assert.match(changed.stderr, /invalid UTF-8/);

    rmSync(invalid);
    const bomPath = "\uFEFFfile.txt";
    fx.write(bomPath, "finished\n");
    fx.write(
      "manifest.json",
      '{"schemaVersion":1,"expectedFiles":["\\uFEFFfile.txt"]}\n',
    );
    assert.equal(runJson(["--changed", ...options]).summary.filesScanned, 2);
  },
);

test("rejects named manifest targets with --stdin", (t) => {
  const fx = makeFixture(t);
  fx.write("delivery.txt", "finished\n");
  const manifest = fx.writeJson("delivery.json", {
    schemaVersion: 1,
    expectedFiles: ["delivery.txt"],
  });
  const report = runChecker(["--stdin", "--manifest", manifest], "finished\n");
  assert.equal(report.status, 2);
  assert.match(report.stderr, /--manifest.*--stdin/);
  const empty = fx.writeJson("empty.json", { schemaVersion: 1 });
  assert.equal(
    runJson(["--stdin", "--manifest", empty], 0, "finished\n").summary
      .filesScanned,
    1,
  );
});

test("supports --dir, --changed, and --ref including deletions and binary skips", (t) => {
  const fx = makeFixture(t);
  const kept = fx.write("src/ok.ts", "export const ok = true;\n");
  const removed = fx.write("src/old.ts", "export const old = true;\n");
  fx.write("assets/icon.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]));
  gitRun(fx.dir, "init");
  gitRun(fx.dir, "add", ".");
  gitRun(fx.dir, "commit", "-m", "init");

  assert.equal(runJson(["--ref", "HEAD", "--root", fx.dir], 0).status, "PASS");
  assert.equal(runJson(["--dir", fx.dir], 0).summary.filesScanned, 2);

  rmSync(removed);
  fx.write("src/new.rs", "fn stub() {\n    todo!();\n}\n");
  const changed = runJson(["--changed", "--root", fx.dir], 1);
  assert.equal(changed.summary.filesScanned, 1);
  assert.equal(changed.findings[0]?.rule, "runtime-stub");

  const mdOut = runChecker(["--file", kept]);
  assert.equal(mdOut.status, 0);
  assert.match(mdOut.stdout, /Status: \*\*PASS\*\*/);
});

test("handles unborn git repo --changed, TOML triple quotes, YAML apostrophes, and multi-line @overload", (t) => {
  const fx = makeFixture(t);
  gitRun(fx.dir, "init");
  fx.write("draft.ts", "// TODO: implement\n");
  const unborn = runJson(["--changed", "--root", fx.dir], 1);
  assert.equal(unborn.findings[0]?.rule, "untracked-deferred-marker");

  const toml =
    'desc = """\n// TODO: inside toml string\n# ... inside string\n"""\nkey = "ok"\n';
  assert.equal(runJson(["--stdin", "--ext", ".toml"], 0, toml).status, "PASS");

  const yaml = "note: don't break\n# TODO: fix yaml key\n";
  assert.equal(
    runJson(["--stdin", "--ext", ".yaml"], 1, yaml).findings[0]?.rule,
    "untracked-deferred-marker",
  );

  const longOverload = [
    "from typing import overload",
    "@overload",
    "def build(",
    "    a: int,",
    "    b: int,",
    "    c: int,",
    "    d: int,",
    "    e: int,",
    ") -> str:",
    "    ...",
  ].join("\n");
  assert.equal(
    runJson(["--stdin", "--ext", ".py"], 0, longOverload).status,
    "PASS",
  );
});

test("rejects symlinks, traversal manifests, oversized files, invalid flags, and hidden Unicode", (t) => {
  const fx = makeFixture(t);
  const realFile = fx.write("real.ts", "export const v = 1;\n");
  const linkFile = join(fx.dir, "link.ts");
  symlinkSync(realFile, linkFile);
  assert.equal(runChecker(["--file", linkFile]).status, 2);
  assert.equal(runChecker(["--file", fx.dir]).status, 2);

  const oversized = fx.write("huge.txt", "a".repeat(2 * 1024 * 1024 + 1));
  assert.equal(runChecker(["--file", oversized]).status, 2);

  const traversal = fx.writeJson("escape.json", {
    schemaVersion: 1,
    expectedFiles: ["../outside.txt"],
  });
  assert.equal(
    runChecker(["--file", realFile, "--manifest", traversal]).status,
    2,
  );
  const badSchema = fx.writeJson("bad-schema.json", {
    schemaVersion: 1,
    unknownProp: true,
  });
  assert.equal(
    runChecker(["--file", realFile, "--manifest", badSchema]).status,
    2,
  );

  const hidden = fx.write("bidi.txt", "safe\u202Eevil\n");
  assert.ok(
    runJson(["--file", hidden], 1).findings.some(
      (f) => f.rule === "hidden-unicode",
    ),
  );
  const nonAscii = fx.write("dash.md", "bad \u2014 dash\n");
  assert.ok(
    runJson(["--file", nonAscii, "--ascii"], 1).findings.some(
      (f) => f.rule === "non-ascii",
    ),
  );

  assert.equal(runChecker(["--help"]).status, 0);
  assert.equal(runChecker([]).status, 2);
  assert.equal(runChecker(["--dir", fx.dir, "--dir", fx.dir]).status, 2);
  assert.equal(runChecker(["--dir", fx.dir, "--ext", ".ts"]).status, 2);
  const ctrlErr = runChecker(["--file", join(fx.dir, "missing\x1b.txt")]);
  assert.equal(ctrlErr.status, 2);
  assert.ok(!ctrlErr.stderr.includes("\x1b"));
});

test("audits output-skill directory itself cleanly under --ascii --strict", () => {
  const report = runJson(["--dir", SKILL_DIR, "--ascii", "--strict"], 0);
  assert.equal(report.status, "PASS");
  assert.equal(report.summary.errors, 0);
  assert.equal(report.summary.warnings, 0);
  assert.ok(report.summary.filesScanned >= 12);
});
