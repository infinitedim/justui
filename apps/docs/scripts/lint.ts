import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const environmentRules =
  process.env.NODE_ENV === 'production' ? [] : ['--rule', 'no-console: off'];

// Next's generated declaration was included by the old full-project lint.
// Native Bun skips gitignored files unless they are named explicitly.
const fullProject =
  args.length === 0 || (args.length === 1 && args[0] === '--fix');
const generatedTypes =
  fullProject && existsSync('next-env.d.ts') ? ['.', 'next-env.d.ts'] : [];

const result = spawnSync(
  process.execPath,
  ['lint', '--no-script', ...environmentRules, ...args, ...generatedTypes],
  { stdio: 'inherit' }
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
