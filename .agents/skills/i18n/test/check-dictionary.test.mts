import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(
  new URL("../scripts/check-dictionary.mts", import.meta.url),
);
const docs = fileURLToPath(new URL("../../../../apps/docs/", import.meta.url));
const dictionary = "apps/docs/src/lib/constants/not-found-translations.ts";
const charset = "test/ascii-purity.test.ts";
const formatter = "src/lib/helpers/format-message.ts";
const validDictionary = `export const translations = {
  en: { title: 'Page not found', runnerNote: 'Parts {first} to {last}.' },
  id: { title: 'Halaman tidak ditemukan', runnerNote: 'Part {first} sampai {last}.' },
  cn: { title: '\u9875\u9762\u4e0d\u5b58\u5728', runnerNote: '{first} - {last}' },
};`;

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

function write(root: string, file: string, data: string | Buffer) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

function fixture(t: TestContext, source = validDictionary) {
  const root = mkdtempSync(join(tmpdir(), "justui-dictionary-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  write(root, ".gitignore", "node_modules/\n");
  write(root, "apps/docs/package.json", "{}");
  symlinkSync(
    join(docs, "node_modules"),
    join(root, "apps/docs/node_modules"),
    "dir",
  );
  for (const file of [charset, formatter]) {
    write(root, `apps/docs/${file}`, readFileSync(join(docs, file)));
  }
  write(root, dictionary, source);
  write(
    root,
    "apps/docs/src/lib/unrelated-translations.ts",
    "export const invalid = {",
  );
  write(root, "apps/docs/content/docs/en/broken.mdx", "<Tabs");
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
  assert.ifError(result.error);
  assert.equal(result.status, expected, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

test("checks one unchanged dictionary in the worktree and in a tracked snapshot", (t) => {
  const root = fixture(t);
  for (const mode of [[], ["--ref", "HEAD"]]) {
    assert.match(
      check(root, 0, "--file", dictionary, ...mode),
      /Checked 1 dictionary.*0 FAIL/,
    );
  }
});

test("reads the historical formatter from the selected snapshot", (t) => {
  const root = fixture(t);
  const modernFormatter = `apps/docs/${formatter}`;
  const legacyFormatter = "apps/docs/src/lib/format-message.ts";
  write(root, legacyFormatter, readFileSync(join(root, modernFormatter)));
  rmSync(join(root, modernFormatter));
  git(root, "add", "-A");
  git(root, "commit", "-qm", "legacy formatter");
  write(root, modernFormatter, "export function formatMessage() {}");
  assert.match(check(root, 0, "--file", dictionary, "--ref", "HEAD"), /0 FAIL/);
  assert.match(
    check(root, 1, "--file", dictionary),
    /UNAVAILABLE.*formatMessage/,
  );
});

test("reports a worktree key removed from ID and reads the original from HEAD", (t) => {
  const root = fixture(t);
  write(
    root,
    dictionary,
    validDictionary.replace(", runnerNote: 'Part {first} sampai {last}.'", ""),
  );
  assert.match(
    check(root, 1, "--file", dictionary),
    /Missing dictionary field .*runnerNote.*in id/,
  );
  assert.match(check(root, 0, "--file", dictionary, "--ref", "HEAD"), /0 FAIL/);
});

test("reports a tracked CN placeholder mismatch against the source", (t) => {
  const root = fixture(
    t,
    validDictionary.replace("{first} - {last}", "{first} - {first}"),
  );
  write(root, dictionary, validDictionary);
  assert.match(check(root, 0, "--file", dictionary), /0 FAIL/);
  assert.match(
    check(root, 1, "--file", dictionary, "--ref", "HEAD"),
    /Changed field shape or placeholder counts.*runnerNote/,
  );
});

test("rejects inputs outside dictionary scope and missing files", (t) => {
  const root = fixture(t);
  const missing = "apps/docs/src/lib/missing-translations.ts";
  for (const mode of [[], ["--ref", "HEAD"]]) {
    assert.match(
      check(root, 2, "--file", "apps/docs/content/docs/en/broken.mdx", ...mode),
      /Usage/,
    );
    assert.match(
      check(root, 1, "--file", missing, ...mode),
      /UNAVAILABLE.*Missing/,
    );
  }
  assert.match(check(root, 2, "--file", `${dictionary}\n`), /Usage/);
  assert.match(
    check(root, 2, "--file", dictionary, "--ref", "missing-commit"),
    /Invalid Git commit reference/,
  );
});

test("rejects symlink dictionaries in the worktree and in tracked snapshots", (t) => {
  const root = fixture(t);
  const link = "apps/docs/src/lib/constants/link-translations.ts";
  symlinkSync("not-found-translations.ts", join(root, link));
  git(root, "add", "--", link);
  git(root, "commit", "-qm", "symlink fixture");
  for (const mode of [[], ["--ref", "HEAD"]]) {
    assert.match(
      check(root, 1, "--file", link, ...mode),
      /UNAVAILABLE.*regular file/,
    );
  }
});

test("bounds dictionary reads in the worktree and in tracked snapshots", (t) => {
  const root = fixture(t);
  truncateSync(join(root, dictionary), 8 * 1024 * 1024 + 1);
  git(root, "add", "--", dictionary);
  git(root, "commit", "-qm", "oversize fixture");
  for (const mode of [[], ["--ref", "HEAD"]]) {
    assert.match(
      check(root, 1, "--file", dictionary, ...mode),
      /UNAVAILABLE.*8 MiB input limit/,
    );
  }
});
