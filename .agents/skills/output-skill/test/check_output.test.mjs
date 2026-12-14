import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gitRun, makeFixture, runChecker, runJson, SKILL_DIR } from "./helpers.mjs";

test("detects placeholder comments and runtime stubs across languages", () => {
  const cases = [
    [".ts", "// ...\nexport const x = 1;\n", "placeholder-comment"],
    [".dart", "/* ... */\nvoid f() {}\n", "placeholder-comment"],
    [".py", "# rest of code\nx = 1\n", "placeholder-comment"],
    [".sql", "-- implement here\nSELECT 1;\n", "placeholder-comment"],
    [".html", "<!-- similar to above -->\n<div>ok</div>\n", "placeholder-comment"],
    [".rs", "fn run() {\n    todo!();\n}\n", "runtime-stub"],
    [".rs", "fn run() {\n    unimplemented!();\n}\n", "runtime-stub"],
    [".dart", "void run() { throw UnimplementedError(); }\n", "runtime-stub"],
    [".py", "def run():\n    raise NotImplementedError()\n", "runtime-stub"],
    [".py", "def run():\n    ...\n", "bare-ellipsis-line"],
    [".ts", "function f() { throw new Error('Not implemented yet'); }\n", "runtime-stub"],
  ];
  for (const [ext, body, rule] of cases) {
    const report = runJson(["--stdin", "--ext", ext], 1, body);
    assert.equal(report.status, "FAIL");
    assert.ok(report.findings.some((f) => f.rule === rule), `expected ${rule} for ${ext}`);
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
    "    let raw = r#\"// ... inside raw string\"#;",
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
  assert.equal(runJson(["--stdin", "--ext", ".pyi"], 0, "def g(x: int) -> str:\n    ...\n").status, "PASS");
});

test("enforces ticketed WARN vs unticketed FAIL for deferred markers", () => {
  const unticketed = runJson(["--stdin", "--ext", ".ts"], 1, "// TODO: add retry\n");
  assert.equal(unticketed.findings[0].rule, "untracked-deferred-marker");
  assert.equal(unticketed.findings[0].severity, "FAIL");

  const ticketed = "// TODO(#123): remove after v2 sunset\n// FIXME(CORE-42): handle edge\n";
  const warnRun = runJson(["--stdin", "--ext", ".ts"], 0, ticketed);
  assert.equal(warnRun.status, "WARN");
  assert.equal(warnRun.summary.warnings, 2);

  const strictRun = runJson(["--stdin", "--ext", ".ts", "--strict"], 1, ticketed);
  assert.equal(strictRun.status, "FAIL");
  assert.equal(strictRun.summary.errors, 2);
});

test("scans markdown fences with accurate line offsets, JSON, and pause checkpoints", () => {
  const fencedStub = "# Doc\n\n```rust\nfn x() {\n    todo!();\n}\n```\n";
  const fencedReport = runJson(["--stdin", "--ext", ".md"], 1, fencedStub);
  assert.equal(fencedReport.findings[0].rule, "runtime-stub");
  assert.equal(fencedReport.findings[0].line, 5);

  const nestedFence = "````markdown\n```ts\nexport const ok = 1;\n```\n````\n";
  assert.equal(runJson(["--stdin", "--ext", ".md"], 0, nestedFence).status, "PASS");

  const badMd = "## Table\n\n| Flag | Desc |\n| --- | --- |\n| ... | ... |\n\nLeft out for brevity.\n";
  const mdReport = runJson(["--stdin", "--ext", ".md"], 1, badMd);
  assert.ok(mdReport.findings.some((f) => f.rule === "table-ellipsis-row"));
  assert.ok(mdReport.findings.some((f) => f.rule === "prose-truncation-phrase"));

  assert.ok(runJson(["--stdin", "--ext", ".md"], 1, "```ts\nconst x = 1;\n").findings.some((f) => f.rule === "unclosed-code-fence"));
  assert.ok(runJson(["--stdin", "--ext", ".json"], 1, "{\"a\": 1").findings.some((f) => f.rule === "invalid-json"));
  assert.ok(runJson(["--stdin", "--ext", ".jsonl"], 1, "{\"a\":1}\n{\"b\":").findings.some((f) => f.rule === "invalid-jsonl"));

  const goodPause = 'Part 1 done.\n\n[PAUSED - 1 of 3 complete. Send "continue" to resume from: src/b.ts]\n';
  assert.equal(runJson(["--stdin", "--ext", ".md"], 0, goodPause).status, "PASS");
  assert.ok(runJson(["--stdin", "--ext", ".md"], 1, '[PAUSED - 2 of 2 complete. Send "continue" to resume from: x]\n').findings.some((f) => f.rule === "pause-marker-invalid"));
  assert.ok(runJson(["--stdin", "--ext", ".md"], 1, '[PAUSED - 1 of 2 complete. Send "continue" to resume from: x]\n\nExtra\n').findings.some((f) => f.rule === "pause-marker-not-at-end"));
});

test("verifies deliverables via --manifest and detects missing files, symbols, and keys", (t) => {
  const fx = makeFixture(t);
  const src = fx.write("src/app.ts", "export function boot() { return 1; }\n");
  fx.writeJson("meta.json", { version: 1, name: "ok" });
  const manifest = fx.writeJson("deliverables.json", {
    schemaVersion: 1,
    baseDir: ".",
    expectedFiles: ["src/app.ts", "meta.json"],
    expectedSymbols: { "src/app.ts": ["export function boot"] },
    expectedJsonKeys: { "meta.json": ["version", "name"] },
  });
  assert.equal(runJson(["--file", src, "--manifest", manifest], 0).status, "PASS");

  const badManifest = fx.writeJson("bad.json", {
    schemaVersion: 1,
    expectedFiles: ["missing.ts"],
    expectedSymbols: { "src/app.ts": ["missingFn"] },
    expectedJsonKeys: { "meta.json": ["missingKey"] },
  });
  const failReport = runJson(["--file", src, "--manifest", badManifest], 1);
  const rules = new Set(failReport.findings.map((f) => f.rule));
  assert.ok(rules.has("manifest-missing-file"));
  assert.ok(rules.has("manifest-missing-symbol"));
  assert.ok(rules.has("manifest-missing-json-key"));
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
  assert.equal(changed.findings[0].rule, "runtime-stub");

  const mdOut = runChecker(["--file", kept]);
  assert.equal(mdOut.status, 0);
  assert.match(mdOut.stdout, /Status: \*\*PASS\*\*/);
});

test("handles unborn git repo --changed, TOML triple quotes, YAML apostrophes, and multi-line @overload", (t) => {
  const fx = makeFixture(t);
  gitRun(fx.dir, "init");
  fx.write("draft.ts", "// TODO: implement\n");
  const unborn = runJson(["--changed", "--root", fx.dir], 1);
  assert.equal(unborn.findings[0].rule, "untracked-deferred-marker");

  const toml = 'desc = """\n// TODO: inside toml string\n# ... inside string\n"""\nkey = "ok"\n';
  assert.equal(runJson(["--stdin", "--ext", ".toml"], 0, toml).status, "PASS");

  const yaml = "note: don't break\n# TODO: fix yaml key\n";
  assert.equal(runJson(["--stdin", "--ext", ".yaml"], 1, yaml).findings[0].rule, "untracked-deferred-marker");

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
  assert.equal(runJson(["--stdin", "--ext", ".py"], 0, longOverload).status, "PASS");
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

  const traversal = fx.writeJson("escape.json", { schemaVersion: 1, expectedFiles: ["../outside.txt"] });
  assert.equal(runChecker(["--file", realFile, "--manifest", traversal]).status, 2);
  const badSchema = fx.writeJson("bad-schema.json", { schemaVersion: 1, unknownProp: true });
  assert.equal(runChecker(["--file", realFile, "--manifest", badSchema]).status, 2);

  const hidden = fx.write("bidi.txt", "safe\u202Eevil\n");
  assert.ok(runJson(["--file", hidden], 1).findings.some((f) => f.rule === "hidden-unicode"));
  const nonAscii = fx.write("dash.md", "bad \u2014 dash\n");
  assert.ok(runJson(["--file", nonAscii, "--ascii"], 1).findings.some((f) => f.rule === "non-ascii"));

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
