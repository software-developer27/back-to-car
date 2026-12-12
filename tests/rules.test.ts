// "Every rule in the spec has at least one test" (ENGINE_PATTERNS §3): fails if a rule R1–R45
// is not named in any test title (or, for build rules, in scripts/check-dist.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

export function ruleMap(): Map<number, string[]> {
  const files = [
    ...readdirSync(join(root, 'src/engine')).filter((f) => f.endsWith('.test.ts')).map((f) => `src/engine/${f}`),
    ...readdirSync(join(root, 'tests')).filter((f) => f.endsWith('.test.ts') && f !== 'rules.test.ts').map((f) => `tests/${f}`),
  ];
  const map = new Map<number, string[]>();
  const add = (r: number, where: string) => map.set(r, [...(map.get(r) ?? []), where]);
  for (const f of files) {
    const src = readFileSync(join(root, f), 'utf8');
    for (const m of src.matchAll(/^\s*test\('([^']+)'/gm)) for (const r of m[1].matchAll(/R(\d{1,2})\b/g)) add(Number(r[1]), `${f}: ${m[1]}`);
  }
  const dist = readFileSync(join(root, 'scripts/check-dist.mjs'), 'utf8');
  for (const r of dist.matchAll(/R(\d{1,2})\b/g)) add(Number(r[1]), 'scripts/check-dist.mjs (npm run check)');
  return map;
}

test('every rule R1–R45 has at least one test', () => {
  const map = ruleMap();
  const missing = Array.from({ length: 45 }, (_, i) => i + 1).filter((r) => !map.has(r));
  assert.deepEqual(missing, []);
});
