// Runs every *.test.ts file with Node's own test runner (through tsx).
// No shell and no globs, so it works on Windows, macOS and Linux and in folders with spaces [LESSONS 13, 14].
import { spawn } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const only = process.argv.slice(2); // optional name filters, e.g. `npm test -- wmm`

function find(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) find(p, out);
    else if (name.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

let files = [...find(join(root, 'src')), ...find(join(root, 'tests'))].sort();
if (only.length) files = files.filter((f) => only.some((o) => f.includes(o)));
if (!files.length) {
  console.error('No test files found.');
  process.exit(1);
}
console.log(`Running ${files.length} test files:\n` + files.map((f) => '  ' + relative(root, f)).join('\n'));

const child = spawn(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=spec', ...files], {
  cwd: root,
  stdio: 'inherit',
  // Fixed time zone so formatting tests give the same result on every computer.
  env: { ...process.env, TZ: 'Europe/Ljubljana' },
});
child.on('exit', (code) => process.exit(code ?? 1));
