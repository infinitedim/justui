import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { runChecker, runJson, SKILL_DIR } from "./helpers.mts";

function listMtsFiles(dir: string): string[] {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMtsFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".mts")) out.push(full);
  }
  return out.sort();
}

test("SKILL.md satisfies length, frontmatter name, reference files, and example files", () => {
  const content = readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8");
  const lineCount =
    content.split("\n").length - (content.endsWith("\n") ? 1 : 0);
  assert.ok(lineCount <= 90, `Expected <= 90 lines, got ${lineCount}`);
  assert.match(
    content,
    /^---\r?\n[\s\S]*?\bname:\s*output-skill\b[\s\S]*?\r?\n---/,
  );

  const refs = [
    "completeness-and-placeholders.md",
    "deliverable-accounting-and-scope.md",
    "long-output-and-chunking.md",
    "structured-and-text-formats.md",
    "verification-and-gates.md",
    "justui-profile.md",
  ];
  for (const name of refs)
    assert.equal(existsSync(join(SKILL_DIR, "references", name)), true);

  const examples = [
    "code-and-data-before-after.md",
    "docs-and-chunking-before-after.md",
    "edge-cases.md",
  ];
  for (const name of examples)
    assert.equal(existsSync(join(SKILL_DIR, "examples", name)), true);
});

test("Dart multiline and raw string literals do not trigger false positive stubs or markers", () => {
  const dart = [
    "const sampleDoc = '''",
    "void demo() {",
    "  // TODO: fill me in",
    "  throw UnimplementedError();",
    "}",
    "''';",
    'const rawMulti = r"""',
    "// ... omitted",
    "throw UnimplementedError();",
    '""";',
    "const rawSingle = r'C:\\\\path\\\\TODO: ok';",
    "",
  ].join("\n");
  assert.equal(runJson(["--stdin", "--ext", ".dart"], 0, dart).status, "PASS");
});

test("concrete Python class after Protocol/ABC still fails on bare ellipsis and NotImplementedError", () => {
  const py = [
    "from typing import Protocol",
    "",
    "class AbstractProto(Protocol):",
    "    def ok(self) -> int: ...",
    "",
    "class ConcreteImpl:",
    "    def broken_bare(self) -> int:",
    "        ...",
    "    def broken_err(self) -> int:",
    "        raise NotImplementedError()",
    "",
  ].join("\n");
  const report = runJson(["--stdin", "--ext", ".py"], 1, py);
  assert.ok(report.findings.some((f) => f.rule === "bare-ellipsis-line"));
  assert.ok(report.findings.some((f) => f.rule === "runtime-stub"));
});

test("Markdown inline triple backticks at line start do not open a phantom fence", () => {
  const md = [
    "# Guide",
    "",
    "```inline``` is a valid CommonMark inline code span.",
    "",
    "Rest omitted for brevity.",
    "",
  ].join("\n");
  const report = runJson(["--stdin", "--ext", ".md"], 1, md);
  assert.equal(
    report.findings.some((f) => f.rule === "unclosed-code-fence"),
    false,
  );
  assert.equal(
    report.findings.some((f) => f.rule === "prose-truncation-phrase"),
    true,
  );
});

test("JS/TS regex literal after return keyword or comment preserves downstream scanning", () => {
  const ts = [
    "export function hasBacktick(s: string): boolean {",
    "  return /`/.test(s);",
    "}",
    "",
    "export function afterComment(s: string): boolean {",
    "  return /* note */ /`/.test(s);",
    "}",
    "",
    "export function unfinished(): void {",
    "  // TODO: implement this",
    "}",
    "",
  ].join("\n");
  const report = runJson(["--stdin", "--ext", ".ts"], 1, ts);
  assert.ok(
    report.findings.some((f) => f.rule === "untracked-deferred-marker"),
  );
});

test("all checker scripts stay under 400 lines per file and 60 lines per top-level function", () => {
  const files = listMtsFiles(join(SKILL_DIR, "scripts"));
  assert.ok(files.length >= 8);
  const oversizedFiles = [];
  const oversizedFns = [];

  for (const fullPath of files) {
    const rel = relative(SKILL_DIR, fullPath);
    const lines = readFileSync(fullPath, "utf8").split("\n");
    const lineCount = lines.length - (lines.at(-1) === "" ? 1 : 0);
    if (lineCount >= 400) oversizedFiles.push(`${rel} (${lineCount} lines)`);

    let fnName = null;
    let fnStart = 0;
    for (const [i, line] of lines.entries()) {
      const m =
        /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/.exec(
          line,
        );
      if (fnName === null && m) {
        fnName = m[1] ?? null;
        fnStart = i + 1;
        if (/^\S.*\}\s*$/.test(line)) fnName = null;
      } else if (fnName !== null && line === "}") {
        const len = i + 1 - fnStart + 1;
        if (len >= 60)
          oversizedFns.push(
            `${rel}:${fnStart}-${i + 1} ${fnName} (${len} lines)`,
          );
        fnName = null;
      }
    }
    assert.equal(
      fnName,
      null,
      `Unclosed top-level function ${fnName} in ${rel}`,
    );
  }

  assert.deepEqual(oversizedFiles, []);
  assert.deepEqual(oversizedFns, []);
  assert.equal(runChecker(["--help"]).status, 0);
});
