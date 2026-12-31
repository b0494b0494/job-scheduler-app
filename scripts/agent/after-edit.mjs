// PostToolUse hook: format and lint the file that was just edited.
// Exit code 2 sends stderr back to the agent so it can fix the problem right away.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
if (!file || relative(root, file).startsWith('..')) process.exit(0);

const run = (cmd, args, cwd) => {
  const result = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (result.error) return; // tool not installed: the Stop hook and CI still check
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout}${result.stderr}`);
    process.exit(2);
  }
};

if (/\.(ts|tsx|js|mjs|json)$/.test(file)) {
  run('npx', ['--no-install', 'biome', 'check', '--write', '--no-errors-on-unmatched', file], root);
} else if (file.endsWith('.py')) {
  const cwd = resolve(root, 'llm-service');
  run('uv', ['run', 'ruff', 'check', '--fix', file], cwd);
  run('uv', ['run', 'ruff', 'format', file], cwd);
}
