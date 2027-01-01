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

const checker = fileURLToPath(
  new URL("../check-justui-copy.mts", import.meta.url),
);
const docs = fileURLToPath(
  new URL("../../../../../apps/docs/", import.meta.url),
);
const dictionary = "apps/docs/src/lib/constants/fixture-translations.ts";
const formatter = "apps/docs/src/lib/helpers/format-message.ts";
const page = (locale: string) => `apps/docs/content/docs/${locale}/page.mdx`;
const fixtures = {
  en: [
    "---",
    "title: Page",
    "description: Example",
    "---",
    "",
    "## Heading",
    "",
    "[Open](/docs/components/button#setup)",
    "",
    '<Tabs items={["Code"]}>',
    '<Tab value="Code">',
    "",
    "```dart",
    "call();",
    "```",
    "",
    "</Tab>",
    "</Tabs>",
    "",
    "| Option | Type |",
    "| -- | -- |",
    "| `loading` | `bool` |",
    "",
  ].join("\n"),
  cn: [
    "---",
    "title: \u793a\u4f8b",
    "description: \u8bf4\u660e",
    "---",
    "",
    "## \u6807\u9898",
    "",
    "[\u6253\u5f00](/cn/docs/components/button#setup)",
    "",
    '<Tabs items={["\u4ee3\u7801"]}>',
    '<Tab value="\u4ee3\u7801">',
    "",
    "```dart",
    "call();",
    "```",
    "",
    "</Tab>",
    "</Tabs>",
    "",
    "| \u53c2\u6570 | \u7c7b\u578b |",
    "| -- | -- |",
    "| `loading` | `bool` |",
    "",
  ].join("\n"),
};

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
  const root = mkdtempSync(join(tmpdir(), "justui-mandarin-"));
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
  for (const locale of ["en", "cn"] as const)
    write(root, page(locale), fixtures[locale]);
  write(
    root,
    dictionary,
    'export const dict = { en: { tabs: ["{name} {count} {name}"] }, cn: { tabs: ["{count} {name} {name}"] } };',
  );
  git(root, "add", ".");
  git(root, "commit", "-qm", "fixture");
  return root;
}

function check(root: string, expected: number, ...args: string[]) {
  const result = spawnSync(process.execPath, [checker, ...args], {
    cwd: root,
    encoding: "utf8",
    timeout: 15_000,
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, expected, output);
  return output;
}

test("accepts translated tabs and reordered repeated placeholders in snapshot mode", (t) => {
  const root = fixture(t);
  const output = check(root, 0, "--ref", "HEAD");
  assert.match(
    output,
    /1 MDX pair\(s\), 1 dictionary candidate\(s\): 0 FAIL, 0 WARN, 0 UNAVAILABLE/,
  );
  assert.equal(git(root, "status", "--porcelain").toString(), "");
});

test("reads legacy formatter and dictionary locations from historical snapshots", (t) => {
  const root = fixture(t);
  const oldFormatter = "apps/docs/src/lib/format-message.ts";
  const oldDictionary = "apps/docs/src/lib/fixture-translations.ts";
  write(root, oldFormatter, readFileSync(join(root, formatter)));
  write(root, oldDictionary, readFileSync(join(root, dictionary)));
  rmSync(join(root, formatter));
  rmSync(join(root, dictionary));
  git(root, "add", "-A");
  git(root, "commit", "-qm", "legacy layout");
  const ref = git(root, "rev-parse", "HEAD").toString().trim();
  assert.match(
    check(root, 0, "--ref", ref),
    /1 dictionary candidate\(s\): 0 FAIL/,
  );
});

test("reports invalid TypeScript in dictionaries", (t) => {
  const root = fixture(t);
  write(
    root,
    dictionary,
    'export const dict = { en: { label: "a" }, cn: { label: "b" } ',
  );
  assert.match(check(root, 1, "--changed"), /Invalid TypeScript in dictionary/);
});

test("checks staged and unstaged changes and keeps snapshot input independent", (t) => {
  const root = fixture(t);
  write(
    root,
    dictionary,
    'const dict = { en: { tabs: ["{name} {name}"] }, cn: { tabs: ["{name}"] } };',
  );
  git(root, "add", dictionary);
  write(root, page("cn"), fixtures.cn.replace("call();", "otherCall();"));
  const output = check(root, 1, "--changed");
  assert.match(output, /placeholder counts/);
  assert.match(output, /Changed MDX fences/);
  assert.match(
    check(root, 0, "--ref", "HEAD"),
    /0 FAIL, 0 WARN, 0 UNAVAILABLE/,
  );
});

test("reports a deleted Chinese peer and an untracked source peer", (t) => {
  const root = fixture(t);
  rmSync(join(root, page("cn")));
  write(root, "apps/docs/content/docs/cn/new.mdx", fixtures.cn);
  const output = check(root, 1, "--changed");
  assert.match(output, /page\.mdx.*Missing cn MDX peer/);
  assert.match(output, /new\.mdx.*Missing en MDX peer/);
});

test("distinguishes quote encoding failures from inline-only editorial warnings", (t) => {
  const root = fixture(t);
  write(root, page("cn"), fixtures.cn + "\nUse `Widget` here.\n");
  assert.match(check(root, 0, "--changed"), /0 FAIL, 1 WARN, 0 UNAVAILABLE/);
  write(root, page("cn"), fixtures.cn + "\nA \u201cquote\u201d.\n");
  assert.match(check(root, 1, "--changed"), /Disallowed Unicode U\+201C/);
});

test("validates tab groups, link destinations, table literals and frontmatter", (t) => {
  const root = fixture(t);
  write(
    root,
    page("cn"),
    fixtures.cn
      .replace("description:", "summary:")
      .replace("button#setup", "badge#setup")
      .replace('<Tab value="\u4ee3\u7801">', '<Tab value="Mismatch">')
      .replace("`bool`", "`String`"),
  );
  const output = check(root, 1, "--changed");
  for (const message of [
    "Tabs.items",
    "Changed MDX frontmatter",
    "Changed MDX links",
    "Changed MDX codeCells",
  ]) {
    assert.ok(output.includes(message), output);
  }
});

test("rejects a symlink and ignores its contents in the worktree", (t) => {
  const root = fixture(t);
  rmSync(join(root, page("cn")));
  symlinkSync(join(root, page("en")), join(root, page("cn")));
  assert.match(check(root, 1, "--changed"), /UNAVAILABLE .*without symlinks/);
});

test("detects changes to component nesting even when JSX element order is stable", (t) => {
  const root = fixture(t);
  write(root, page("en"), fixtures.en + "\n<Outer><Inner /></Outer>\n");
  write(root, page("cn"), fixtures.cn + "\n<Outer /><Inner />\n");
  assert.match(check(root, 1, "--changed"), /Changed MDX jsx/);
});

test("accepts route-specific playground locales and localized color table labels", (t) => {
  const root = fixture(t);
  write(
    root,
    page("en"),
    fixtures.en +
      '\n<ComponentPlayground slug="button" lang="en" />\n\n<ColorRoleTable />\n',
  );
  write(
    root,
    page("cn"),
    fixtures.cn +
      '\n<ComponentPlayground slug="button" lang="cn" />\n\n' +
      '<ColorRoleTable labels={{role: "\u89d2\u8272", light: "\u6d45\u8272", dark: "\u6df1\u8272", contrast: "\u5bf9\u6bd4\u5ea6", noRule: "\u65e0\u914d\u5bf9"}} />\n',
  );
  assert.match(check(root, 0, "--changed"), /0 FAIL, 0 WARN, 0 UNAVAILABLE/);
});

test("rejects wrong or missing playground locale and changed component slug", (t) => {
  const root = fixture(t);
  write(
    root,
    page("en"),
    fixtures.en + '\n<ComponentPlayground slug="button" lang="en" />\n',
  );

  for (const markup of [
    '<ComponentPlayground slug="button" lang="en" />',
    '<ComponentPlayground slug="button" />',
    '<ComponentPlayground slug="button" lang="cn" {...props} />',
  ]) {
    write(root, page("cn"), fixtures.cn + `\n${markup}\n`);
    assert.match(
      check(root, 1, "--changed"),
      /Invalid ComponentPlayground locale/,
    );
  }

  write(
    root,
    page("cn"),
    fixtures.cn + '\n<ComponentPlayground slug="dialog" lang="cn" />\n',
  );
  assert.match(check(root, 1, "--changed"), /Changed MDX jsx/);
});

test("rejects absent, incomplete, duplicate, or nonliteral color table labels", (t) => {
  const root = fixture(t);
  write(root, page("en"), fixtures.en + "\n<ColorRoleTable />\n");

  for (const markup of [
    "<ColorRoleTable />",
    '<ColorRoleTable labels={{role: "role", light: "light"}} />',
    '<ColorRoleTable labels={{role: "role", light: "light", dark: "dark", contrast: "contrast", role: "other"}} />',
    '<ColorRoleTable labels={{role: "role", light: "light", dark: "dark", contrast: "contrast", noRule: ""}} />',
    '<ColorRoleTable labels={{role: "role", light: "light", dark: "dark", contrast: "contrast", noRule: getLabel()}} />',
    '<ColorRoleTable labels={{role: "role", light: "light", dark: "dark", contrast: "contrast", noRule: "none"}} {...props} />',
  ]) {
    write(root, page("cn"), fixtures.cn + `\n${markup}\n`);
    assert.match(check(root, 1, "--changed"), /Invalid ColorRoleTable labels/);
  }
});

test("resolves reference link destinations at their point of use", (t) => {
  const root = fixture(t);
  const definitions =
    "\n\n[button]: /docs/components/button\n[badge]: /docs/components/badge\n";
  write(root, page("en"), fixtures.en + "\n[Open][button]" + definitions);
  write(root, page("cn"), fixtures.cn + "\n[Open][badge]" + definitions);
  assert.match(check(root, 1, "--changed"), /Changed MDX links/);
});

test("rejects a translated frontmatter field with a non-string value", (t) => {
  const root = fixture(t);
  write(
    root,
    page("cn"),
    fixtures.cn.replace(/^title: .+$/m, "title: {unexpected: shape}"),
  );
  assert.match(check(root, 1, "--changed"), /Invalid MDX or frontmatter/);
});

test("allows reordering unique literal JSX attributes", (t) => {
  const root = fixture(t);
  write(root, page("en"), fixtures.en + '\n<Demo id="sample" enabled />\n');
  write(root, page("cn"), fixtures.cn + '\n<Demo enabled id="sample" />\n');
  assert.match(check(root, 0, "--changed"), /0 FAIL/);
});

test("a metadata-only worktree change does not refresh the Git index", (t) => {
  const root = fixture(t);
  const index = join(root, ".git/index");
  const before = readFileSync(index);
  utimesSync(join(root, page("en")), new Date(0), new Date(0));
  check(root, 0, "--changed");
  assert.ok(before.equals(readFileSync(index)), "Git index bytes changed");
});

test("quotes directional characters in file diagnostics as ASCII", (t) => {
  const root = fixture(t);
  write(root, "apps/docs/content/docs/cn/page\u202e.mdx", fixtures.cn);
  const output = check(root, 1, "--changed");
  assert.match(output, /page\\u202e\.mdx/i);
  assert.doesNotMatch(output, /\u202e/);
});

test("reports invalid MDX and rejects invalid invocation or refs", (t) => {
  const root = fixture(t);
  write(root, page("cn"), fixtures.cn + "\n<Unclosed>\n");
  assert.match(check(root, 1, "--changed"), /Invalid MDX or frontmatter/);
  assert.match(
    check(root, 2, "--ref", "missing-ref"),
    /Invalid Git commit reference/,
  );
  assert.match(check(root, 2, "--changed", "extra"), /Usage:/);
});

test("reports unsupported contract syntax as unavailable rather than guessing", (t) => {
  const root = fixture(t);
  write(root, formatter, "export function formatMessage() {}");
  assert.match(
    check(root, 1, "--changed"),
    /UNAVAILABLE .*formatMessage replacement pattern/,
  );
});

test("normalizes root locale links while keeping distinct non-locale paths", (t) => {
  const root = fixture(t);
  write(root, page("en"), fixtures.en + "\n[Home](/en) [Jump](/en#setup)\n");
  write(
    root,
    page("cn"),
    fixtures.cn + "\n[\u9996\u9875](/cn) [\u8df3\u8f6c](/cn#setup)\n",
  );
  assert.match(check(root, 0, "--changed"), /0 FAIL, 0 WARN, 0 UNAVAILABLE/);

  write(root, page("en"), fixtures.en + "\n[Enable](/enable)\n");
  write(root, page("cn"), fixtures.cn + "\n[\u9996\u9875](/cn)\n");
  assert.match(check(root, 1, "--changed"), /Changed MDX links/);

  write(root, page("en"), fixtures.en + "\n[Ext](//evil.example/a#h)\n");
  write(root, page("cn"), fixtures.cn + "\n[Same](/cn//evil.example/a#h)\n");
  assert.match(check(root, 1, "--changed"), /Changed MDX links/);
});

test("unwraps nested as const and satisfies expressions in dictionary entries", (t) => {
  const root = fixture(t);
  write(
    root,
    dictionary,
    [
      "export const dict = {",
      "  en: ({ items: ['{name}'] as const, nested: { label: ('ok' satisfies string) } }) as const,",
      "  cn: { items: ['{name}'] as const, nested: { label: '\u5df2\u5b8c\u6210' } },",
      "};",
    ].join("\n"),
  );
  assert.match(check(root, 0, "--changed"), /0 FAIL, 0 WARN, 0 UNAVAILABLE/);

  write(
    root,
    dictionary,
    [
      "export const dict = {",
      "  en: { items: ['{name}'] as const },",
      "  cn: { items: ['\u7f3a\u5931'] as const },",
      "};",
    ].join("\n"),
  );
  assert.match(
    check(root, 1, "--changed"),
    /Changed field shape or placeholder counts/,
  );
});

test("reports omitted count when diagnostics exceed 8 per status", (t) => {
  const root = fixture(t);
  for (let i = 1; i <= 10; i++) {
    write(root, `apps/docs/content/docs/en/extra-${i}.mdx`, fixtures.en);
    write(
      root,
      `apps/docs/content/docs/cn/extra-${i}.mdx`,
      fixtures.cn + "\nUse `Widget`.\n",
    );
  }
  const output = check(root, 0, "--changed");
  assert.match(output, /0 FAIL, 10 WARN, 0 UNAVAILABLE/);
  assert.match(output, /\.\.\. 2 more WARN diagnostic\(s\) omitted/);
});
