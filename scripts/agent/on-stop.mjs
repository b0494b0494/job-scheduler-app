// Stop hook: the agent may not finish while the checks fail.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
// already continuing because of this hook: let it stop instead of looping forever
if (JSON.parse(readFileSync(0, 'utf8')).stop_hook_active) process.exit(0);

const git = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
if (git.status === 0 && !git.stdout.trim()) process.exit(0);

const result = spawnSync('scripts/verify.sh', { cwd: root, encoding: 'utf8' });
if (result.status !== 0) {
  const log = `${result.stdout ?? ''}${result.stderr ?? ''}`.split('\n').slice(-60).join('\n');
  process.stderr.write(`npm run verify failed. Fix it before finishing.\n${log}\n`);
  process.exit(2);
}
