import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import {
  auditContractionConsistency,
  auditDictionaryProse,
  auditHeadings,
  auditMdxProse,
  auditProseSegment,
} from "../lib/prose.mts";

const checker = fileURLToPath(
  new URL("../check-english-copy.mts", import.meta.url),
);
const docs = fileURLToPath(
  new URL("../../../../../apps/docs/", import.meta.url),
);
const repoRoot = fileURLToPath(new URL("../../../../../", import.meta.url));
const dictionary = "apps/docs/src/lib/constants/fixture-translations.ts";
const componentPage = "apps/docs/content/docs/en/components/button.mdx";
const guidePage = "apps/docs/content/docs/en/guides/setup.mdx";

const cleanDoc = [
  "---",
  "title: Button",
  "description: Primary interactive button component.",
  "---",
  "",
  "The button triggers an action when pressed.",
  "",
  "## Usage",
  "",
  "See the [Setup guide](../guides/setup).",
  "",
  '<Tabs items={["Code", "Preview"]}>',
  '<Tab value="Code">',
  "",
  "```dart",
  "final color = Colors.grey;",
  "// will not trigger outside prose",
  "```",
  "",
  "</Tab>",
  '<Tab value="Preview">',
  "",
  "Use `will` and `e.g.` inside backticks safely.",
  "",
  "</Tab>",
  "</Tabs>",
  "",
].join("\n");

const cleanGuide = [
  "---",
  "title: Setup Guide",
  "description: Configure JustUI in your project.",
  "---",
  "",
  "## Step 1: Install the CLI",
  "",
  "Run `justui init` at the project root. It lets you pick a preset.",
  "",
].join("\n");

function collectReports() {
  const items: { status: string; file: string; message: string }[] = [];
  const report = (status: string, file: string, message: string) =>
    items.push({ status, file, message });
  return { items, report };
}

function write(root: string, file: string, data: string | Buffer) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

function git(root: string, ...args: string[]) {
  return execFileSync(
    "git",
    [
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=Validator Fixture",
      "-c",
      "user.email=fixture@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { cwd: root, stdio: "pipe" },
  );
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "justui-english-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  write(root, ".gitignore", "node_modules/\n");
  write(root, "apps/docs/package.json", "{}");
  symlinkSync(
    join(docs, "node_modules"),
    join(root, "apps/docs/node_modules"),
    "dir",
  );
  for (const file of [
    "test/ascii-purity.test.ts",
    "src/lib/helpers/format-message.ts",
  ]) {
    const target = join(root, "apps/docs", file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(docs, file), target);
  }
  write(root, componentPage, cleanDoc);
  write(root, guidePage, cleanGuide);
  write(
    root,
    dictionary,
    [
      "export const dict = {",
      '  en: { summary: "{name} {count} {name}", empty: "No items found." },',
      '  id: { summary: "{count} {name} {name}", empty: "Tidak ada item." },',
      '  cn: { summary: "{count} {name} {name}", empty: "\u6ca1\u6709\u7ed3\u679c\u3002" },',
      "};",
    ].join("\n"),
  );
  git(root, "add", ".");
  git(root, "commit", "-qm", "fixture");
  return root;
}

function check(root: string, expected: number, ...args: string[]) {
  const result = spawnSync(process.execPath, [checker, ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 20_000,
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, expected, output);
  return output;
}

test("lib/prose skips code blocks, inline code, URLs, and safe idioms", () => {
  const { items, report } = collectReports();
  const sample = [
    "This widget lets you customize layout and see https://example.com/will/click/e.g. for details.",
    "```dart\nfinal c = Colors.grey;\n// will trigger if outside code\n```",
    "Pass `will`, `e.g.`, `Colors.grey`, and `click` inline; handle down-click events.",
    'Display "We saved your changes" after saving.',
  ].join("\n");
  auditProseSegment(componentPage, sample, 10, report);
  auditProseSegment(
    "apps/docs/content/docs/en/introduction.mdx",
    "Click Next on desktop web. Read file.etc.yaml first.",
    4,
    report,
  );
  assert.deepEqual(items, []);
});

test("lib/prose flags fluff, boilerplate, will/would, first-person, click, e.g., LaTeX, and UK spelling", () => {
  const { items, report } = collectReports();
  auditProseSegment(
    componentPage,
    "The widget is designed to simply open.",
    5,
    report,
  );
  auditProseSegment(
    componentPage,
    "The CLI will update and would prompt you.",
    6,
    report,
  );
  auditProseSegment(
    componentPage,
    "Let's check our docs before we continue.",
    7,
    report,
  );
  auditProseSegment(
    componentPage,
    "Row clicked (e.g., backdrop) for ratios \\ge 4.5 with customises and grey tint.",
    8,
    report,
  );
  const messages = items.map((entry) => entry.message).join("\n");
  assert.match(messages, /simply/);
  assert.match(messages, /is designed to/);
  assert.match(
    messages,
    /check if present simple applies \(use 'will' only for delayed\/async outcomes\)/,
  );
  assert.match(messages, /first-person "Let's"/);
  assert.match(messages, /instead of "clicked"/);
  assert.match(messages, /Latin abbreviation "e\.g\."/);
  assert.match(messages, /raw LaTeX comparison "\\ge"/);
  assert.match(messages, /US English spelling instead of "customises"/);
});

test("lib/prose flags duplicate H1, trailing heading punctuation, and non-parallel Step headings", () => {
  const { items, report } = collectReports();
  auditHeadings(
    guidePage,
    "Setup Guide",
    [
      { depth: 1, text: "Setup Guide", line: 6 },
      { depth: 2, text: "Step 1: Setup Provider", line: 10 },
      { depth: 2, text: "Step 2: Adding Components", line: 20 },
      { depth: 2, text: "Step 3: Bring Your Own Theme", line: 30 },
      { depth: 3, text: "3. justui preset", line: 35 },
      { depth: 3, text: "Important Rules:", line: 40 },
    ],
    report,
  );
  assert.equal(items.length, 4);
  assert.match(items[0]?.message ?? "", /Duplicate H1 heading/);
  assert.match(items[1]?.message ?? "", /Non-parallel Step heading/);
  assert.match(items[2]?.message ?? "", /Non-parallel Step heading/);
  assert.match(items[3]?.message ?? "", /Heading ends with ":" or "\."/);
});

test("lib/prose flags contractions in MDX docs and cross-pair mixed contractions in dictionaries", () => {
  const mixed = collectReports();
  auditContractionConsistency(
    dictionary,
    [
      { field: '["description"]', text: "This page is not valid." },
      { field: '["title"]', text: "This page doesn't respond." },
    ],
    mixed.report,
  );
  assert.equal(mixed.items.length, 1);
  assert.match(
    mixed.items[0]?.message ?? "",
    /Mixed contractions \("is not".*"doesn't"/,
  );

  const uniform = collectReports();
  auditDictionaryProse(
    dictionary,
    [
      { field: '["title"]', text: "Part 404 isn't here." },
      { field: '["body"]', text: "It doesn't exist in the registry." },
    ],
    uniform.report,
  );
  assert.deepEqual(uniform.items, []);

  const mdxContracted = collectReports();
  auditMdxProse(
    guidePage,
    {
      title: "Guide",
      headings: [],
      segments: [
        { line: 9, text: "This command doesn't edit `don't` literals." },
      ],
    },
    mdxContracted.report,
  );
  assert.equal(mdxContracted.items.length, 1);
  assert.match(
    mdxContracted.items[0]?.message ?? "",
    /Avoid contraction "doesn't" in technical docs/,
  );
});

test("CLI handles help, argument validation, --strict ordering, and clean snapshot", (t) => {
  const root = fixture(t);
  assert.match(check(root, 0, "--help"), /Usage: bun check-english-copy\.mts/);
  for (const bad of [
    [],
    ["--strict"],
    ["--ref"],
    ["--ref", "--strict"],
    ["--changed", "--ref", "HEAD"],
    ["--changed", "extra"],
  ]) {
    assert.match(check(root, 2, ...bad), /Usage:/);
  }
  assert.match(
    check(root, 2, "--ref", "missing-ref"),
    /Invalid Git commit reference/,
  );
  const ok = check(root, 0, "--strict", "--ref", "HEAD");
  assert.match(
    ok,
    /2 English MDX page\(s\), 1 dictionary candidate\(s\): 0 FAIL, 0 WARN, 0 UNAVAILABLE/,
  );
  assert.equal(git(root, "status", "--porcelain").toString(), "");
});

test("CLI fails on non-ASCII en MDX, disallowed Unicode in dictionaries, and placeholder mismatches", (t) => {
  const root = fixture(t);
  write(
    root,
    componentPage,
    cleanDoc + "\nBad em dash \u2014 in English MDX.\n",
  );
  assert.match(check(root, 1, "--changed"), /Contains non-ASCII bytes/);

  write(root, componentPage, cleanDoc);
  write(
    root,
    dictionary,
    [
      "export const dict = {",
      '  en: ({ summary: "{name} {name}", empty: "No \u201citems\u201d." }) as const,',
      '  id: { summary: "{name}", empty: "Kosong." },',
      '  cn: { summary: "{name}", empty: ("\u7a7a\u3002" satisfies string) },',
      "};",
    ].join("\n"),
  );
  const output = check(root, 1, "--changed");
  assert.match(output, /Disallowed Unicode U\+201C/);
  assert.match(
    output,
    /placeholder counts at \[\\"summary\\"\] between en and id/,
  );
  assert.match(
    output,
    /placeholder counts at \[\\"summary\\"\] between en and cn/,
  );
});

test("CLI fails on invalid frontmatter, empty title/description, bad Tabs, and broken relative links", (t) => {
  const root = fixture(t);
  write(
    root,
    componentPage,
    [
      "---",
      'title: ""',
      'description: ""',
      "---",
      "",
      "See [Missing](../guides/missing).",
      "",
      '<Tabs items={["Code"]}><Tab value="Other">Body</Tab></Tabs>',
      "",
    ].join("\n"),
  );
  const output = check(root, 1, "--changed");
  assert.match(output, /Empty MDX frontmatter title/);
  assert.match(output, /Empty MDX frontmatter description/);
  assert.match(
    output,
    /Broken local relative link \\"\.\.\/guides\/missing\\"/,
  );
  assert.match(output, /Unmatched Tabs\.items and Tab\.value/);

  write(root, componentPage, cleanDoc + "\n<Unclosed>\n");
  assert.match(check(root, 1, "--changed"), /Invalid MDX or frontmatter/);
});

test("CLI treats editorial warnings as exit 0 by default and exit 1 under --strict", (t) => {
  const root = fixture(t);
  write(
    root,
    guidePage,
    cleanGuide.replace(
      "## Step 1: Install the CLI",
      "# Setup Guide\n\n## Step 1: Setup CLI",
    ),
  );
  write(
    root,
    dictionary,
    [
      "export const dict = {",
      '  en: { a: "It is not ready.", b: "It isn\'t live." },',
      '  id: { a: "Belum siap.", b: "Belum aktif." },',
      '  cn: { a: "\\u672a\\u5c31\\u7eea\\u3002", b: "\\u672a\\u4e0a\\u7ebf\\u3002" },',
      "};",
    ].join("\n"),
  );
  const warnRun = check(root, 0, "--changed");
  assert.match(warnRun, /0 FAIL, 3 WARN, 0 UNAVAILABLE/);
  const strictRun = check(root, 1, "--changed", "--strict");
  assert.match(strictRun, /3 FAIL, 0 WARN, 0 UNAVAILABLE/);
});

test("CLI blocks symlinks, escapes non-ASCII diagnostics, preserves git index, and detects contract changes", (t) => {
  const root = fixture(t);
  const index = join(root, ".git/index");
  const before = readFileSync(index);
  utimesSync(join(root, componentPage), new Date(0), new Date(0));
  check(root, 0, "--changed");
  assert.ok(before.equals(readFileSync(index)), "Git index bytes changed");

  write(root, "apps/docs/content/docs/en/bad\u202e.mdx", cleanGuide);
  const bidiOut = check(root, 1, "--changed");
  assert.match(bidiOut, /bad\\u202e\.mdx/i);
  assert.doesNotMatch(bidiOut, /\u202e/);
  rmSync(join(root, "apps/docs/content/docs/en/bad\u202e.mdx"));

  rmSync(join(root, guidePage));
  symlinkSync(join(root, componentPage), join(root, guidePage));
  assert.match(check(root, 1, "--changed"), /UNAVAILABLE .*without symlinks/);

  write(
    root,
    "apps/docs/src/lib/helpers/format-message.ts",
    "export function formatMessage() {}",
  );
  assert.match(
    check(root, 1, "--changed"),
    /UNAVAILABLE .*formatMessage replacement pattern/,
  );
});

test("CLI truncates warnings past 8 and checks the current docs inventory on repo HEAD", (t) => {
  const root = fixture(t);
  for (let i = 1; i <= 10; i++) {
    write(
      root,
      `apps/docs/content/docs/en/extra-${i}.mdx`,
      cleanGuide + "\nSimply run this.\n",
    );
  }
  const truncated = check(root, 0, "--changed");
  assert.match(truncated, /0 FAIL, 10 WARN, 0 UNAVAILABLE/);
  assert.match(truncated, /\.\.\. 2 more WARN diagnostic\(s\) omitted/);

  const files = git(
    repoRoot,
    "ls-tree",
    "-r",
    "--name-only",
    "-z",
    "HEAD",
    "--",
    "apps/docs/content/docs/en",
    "apps/docs/src/lib",
  )
    .toString("utf8")
    .split("\0");
  const pages = files.filter(
    (file) =>
      file.startsWith("apps/docs/content/docs/en/") && file.endsWith(".mdx"),
  ).length;
  const dictionaries = files.filter(
    (file) =>
      /^apps\/docs\/src\/lib\/(?:constants\/)?[a-z-]+-translations\.ts$/.test(
        file,
      ) || file === "apps/docs/src/lib/layout.shared.tsx",
  ).length;
  assert.ok(pages > 0 && dictionaries > 0);
  const summary = `Checked ${pages} English MDX page(s), ${dictionaries} dictionary candidate(s): `;
  const realWarn = check(repoRoot, 0, "--ref", "HEAD");
  const totals = realWarn
    .split(summary)[1]
    ?.match(/^0 FAIL, (\d+) WARN, 0 UNAVAILABLE/m);
  assert.ok(totals, realWarn);
  const warnings = Number(totals[1]);
  const realStrict = check(
    repoRoot,
    warnings > 0 ? 1 : 0,
    "--ref",
    "HEAD",
    "--strict",
  );
  assert.ok(
    realStrict.includes(`${summary}${warnings} FAIL, 0 WARN, 0 UNAVAILABLE`),
    realStrict,
  );
});

test("CLI escapes control bytes, rejects broken symlinks, re-checks on contract edit, and allows partial layout en", (t) => {
  const root = fixture(t);
  write(
    root,
    "apps/docs/src/lib/constants/layout-translations.ts",
    [
      "export const translations = {",
      '  en: { displayName: "English" },',
      '  id: { displayName: "Bahasa Indonesia", search: "Cari" },',
      '  cn: { displayName: "\u7b80\u4f53\u4e2d\u6587", search: "\u641c\u7d22" },',
      "};",
    ].join("\n"),
  );
  assert.match(
    check(root, 0, "--changed"),
    /1 dictionary candidate\(s\): 0 FAIL, 0 WARN, 0 UNAVAILABLE/,
  );
  git(root, "add", ".");
  git(root, "commit", "-qm", "add layout");

  write(root, "apps/docs/content/docs/en/ctrl\x1b\x7f\u0085.mdx", cleanGuide);
  const ctrlOut = check(root, 1, "--changed");
  assert.match(ctrlOut, /ctrl\\u001b\\u007f\\u0085\.mdx/i);
  assert.doesNotMatch(ctrlOut, /(?!\n)\p{Cc}/u);
  rmSync(join(root, "apps/docs/content/docs/en/ctrl\x1b\x7f\u0085.mdx"));

  rmSync(join(root, guidePage));
  symlinkSync(
    join(root, "apps/docs/content/docs/en/nonexistent.mdx"),
    join(root, guidePage),
  );
  assert.match(check(root, 1, "--changed"), /UNAVAILABLE .*without symlinks/);
  rmSync(join(root, guidePage));
  git(root, "checkout", "--", guidePage);

  const purityPath = "apps/docs/test/ascii-purity.test.ts";
  write(root, purityPath, readFileSync(join(root, purityPath), "utf8") + "\n");
  assert.match(
    check(root, 0, "--changed"),
    /Checked 2 English MDX page\(s\), 2 dictionary candidate\(s\)/,
  );
});

test("CLI blocks en dictionary non-ASCII, sibling en.mdx root escape, ENOTDIR leaks, and deep recursion", (t) => {
  const root = fixture(t);
  write(
    root,
    "apps/docs/src/lib/constants/site-translations.ts",
    [
      "export const siteTranslations = {",
      '  en: { label: "Home", localeNames: { cn: "\\u7b80\\u4f53\\u4e2d\\u6587" } },',
      '  id: { label: "Beranda", localeNames: { cn: "\\u7b80\\u4f53\\u4e2d\\u6587" } },',
      "};",
    ].join("\n"),
  );
  assert.match(check(root, 0, "--changed"), /0 FAIL, 0 WARN, 0 UNAVAILABLE/);

  write(
    root,
    dictionary,
    [
      "export const dict = {",
      '  en: { title: "Caf\\u00e9 5\\u22123" },',
      '  id: { title: "Kafe" },',
      "};",
    ].join("\n"),
  );
  assert.match(
    check(root, 1, "--changed"),
    /Non-ASCII character in en dictionary field \[\\"title\\"\]/,
  );

  write(root, dictionary, readFileSync(join(root, dictionary), "utf8"));
  write(
    root,
    "apps/docs/content/docs/en.mdx",
    "---\ntitle: Outside\ndescription: Sibling.\n---\n",
  );
  write(
    root,
    componentPage,
    cleanDoc + "\nSee [root](..), [esc](../..), and [sub](button/sub).\n",
  );
  const rootOut = check(root, 1, "--changed");
  assert.match(rootOut, /Broken local relative link \\"\.\.\\"/);
  assert.match(
    rootOut,
    /Local relative link escapes English docs root \\"\.\.\/\.\.\\"/,
  );
  assert.match(rootOut, /Broken local relative link \\"button\/sub\\"/);
  assert.doesNotMatch(rootOut, /ENOTDIR|UNAVAILABLE\s+"/);

  write(
    root,
    componentPage,
    "---\ntitle: Deep\ndescription: Deep.\n---\n\n" +
      "> ".repeat(3500) +
      "Leaf\n",
  );
  const deepMdx = check(root, 1, "--changed");
  assert.match(deepMdx, /FAIL .*nesting depth exceed(?:ed|s)|Invalid MDX/);
  assert.doesNotMatch(deepMdx, /Maximum call stack|RangeError/);

  write(root, componentPage, cleanDoc);
  write(
    root,
    dictionary,
    `export const d = { en: ${"(".repeat(3500)}{ a: "Hi" }${")".repeat(3500)}, id: { a: "Hai" } };`,
  );
  const deepTs = check(root, 1, "--changed");
  assert.doesNotMatch(deepTs, /Maximum call stack|RangeError/);
});
