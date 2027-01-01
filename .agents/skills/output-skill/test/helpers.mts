import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import type { OutputReport } from "../scripts/check_output.mts";

export const SKILL_DIR = fileURLToPath(new URL("../", import.meta.url));
export const CHECKER = join(SKILL_DIR, "scripts", "check_output.mts");

export function runChecker(args: string[], input?: string | Buffer) {
  const result = spawnSync(process.execPath, [CHECKER, ...args], {
    encoding: "utf8",
    input,
    timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

export function runJson(
  args: string[],
  expectedCode = 0,
  input?: string | Buffer,
): OutputReport {
  const result = runChecker([...args, "--json"], input);
  assert.equal(result.status, expectedCode, result.stderr || result.stdout);
  assert.equal(result.stderr, "");
  return JSON.parse(result.stdout);
}

export function makeFixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "output-skill-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (relPath: string, contents: string | Buffer) => {
    const full = join(dir, relPath);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, contents);
    return full;
  };
  const writeJson = (relPath: string, data: unknown) =>
    write(relPath, JSON.stringify(data, null, 2));
  return { dir, write, writeJson };
}

export function gitRun(cwd: string, ...args: string[]) {
  return execFileSync(
    "git",
    [
      "-c",
      "init.defaultBranch=main",
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=Test Runner",
      "-c",
      "user.email=test@example.com",
      ...args,
    ],
    { cwd, encoding: "utf8" },
  );
}
