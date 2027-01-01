import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

interface LintMessage {
  ruleId: string;
  severity: number;
  line: number;
}

const cwd = path.resolve(import.meta.dirname, '..');

function lint(
  source: string,
  filename: string,
  env: 'development' | 'production' = 'development'
) {
  const result = spawnSync(
    'bun',
    [
      'run',
      'lint',
      '--threads=1',
      '--stdin',
      '--stdin-filename',
      filename,
      '-f',
      'json',
    ],
    {
      cwd,
      input: source,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: env },
    }
  );
  if (result.error) throw result.error;
  expect([0, 1], result.stderr).toContain(result.status);
  const reports = JSON.parse(result.stdout) as Array<{
    messages: Array<LintMessage>;
  }>;
  return reports.flatMap((report) => report.messages);
}

describe('Bun lint compatibility', () => {
  it('keeps the native and JavaScript plugin checks active', () => {
    // Keep intentionally invalid utilities out of autofixable JSX literals.
    const noncanonicalClass = ['w', '[16px]'].join('-');
    const deprecatedClass = ['flex', 'shrink', '0'].join('-');
    const source = [
      'export function Good() { return <label><input type="checkbox" role="switch" defaultChecked /><span>Toggle</span></label>; }',
      `export function Bad() { return <div role="checkbox" className="made-up-justui-utility  p-2 p-2 p-4 ${noncanonicalClass} ${deprecatedClass}" />; }`,
      'export function BadImg() { return <img src="/test.png" />; }',
      'export function BadPromise() { Promise.resolve(1); }',
      "export function BadConcat(color: string) { return <div className={'bg-' + color} />; }",
    ].join('\n');

    const messages = lint(source, 'src/lint-probe.tsx');
    expect(messages.filter((message) => message.line === 1)).toEqual([]);
    const errors = messages
      .filter((message) => message.severity === 2)
      .map((message) => message.ruleId);
    expect(errors).toEqual(
      expect.arrayContaining([
        'jsx-a11y-compat/role-has-required-aria-props',
        'jsx-a11y/alt-text',
        'promise/catch-or-return',
        '@typescript-eslint/no-floating-promises',
        'better-tailwindcss/no-unknown-classes',
        'better-tailwindcss/no-unnecessary-whitespace',
        'better-tailwindcss/no-conflicting-classes',
        'better-tailwindcss/no-duplicate-classes',
        'better-tailwindcss/no-deprecated-classes',
        'better-tailwindcss/enforce-canonical-classes',
        'better-tailwindcss/no-concatenated-classes',
      ])
    );
  }, 30_000);

  it('keeps console checks production-only and excludes tests', () => {
    const source = 'console.log("probe");';
    expect(lint(source, 'scripts/lint-probe.ts')).toEqual([]);
    expect(lint(source, 'scripts/lint-probe.ts', 'production')).toEqual([
      expect.objectContaining({ ruleId: 'no-console', severity: 2 }),
    ]);
    expect(lint(source, 'test/lint-probe.test.ts', 'production')).toEqual([]);
  }, 30_000);
});
