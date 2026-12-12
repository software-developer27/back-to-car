// Lists every text in src/data/content.ts that differs from docs/CONTENT.md ("Done when: all text
// from CONTENT.md is in the app"). Informational: you may change wording in content.ts on purpose.
//   npm run content-diff
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { strings } from '../src/data/content.ts';

const md = readFileSync(fileURLToPath(new URL('../docs/CONTENT.md', import.meta.url)), 'utf8');
const lines = md.split(/\r?\n/);
const expected = new Map();
for (let i = 0; i < lines.length; i++) {
  const row = lines[i].match(/^\|\s*`([a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)+)`\s*\|\s*(.*?)\s*\|/);
  if (row) expected.set(row[1], row[2]);
  const tip = lines[i].match(/^###\s+`(tips\.[a-zA-Z]+)`:\s*(.+)$/);
  if (tip) {
    expected.set(`${tip[1]}.title`, tip[2].trim());
    const body = [];
    for (let j = i + 1; j < lines.length && !lines[j].startsWith('*Basis'); j++) if (lines[j].trim()) body.push(lines[j].trim());
    expected.set(`${tip[1]}.text`, body.join(' '));
  }
}
const tipsTitle = md.match(/`tips\.title`\s*=\s*\*\*(.+?)\*\*/);
if (tipsTitle) expected.set('tips.title', tipsTitle[1]);

let same = 0;
const diffs = [];
for (const [k, v] of expected) {
  if (!(k in strings)) diffs.push(`MISSING ${k}`);
  else if (strings[k] === v) same++;
  else diffs.push(`${k}\n    CONTENT.md: ${v}\n    app:        ${strings[k]}`);
}
console.log(`${expected.size} texts in CONTENT.md: ${same} identical in the app, ${diffs.length} different.`);
if (diffs.length) console.log(diffs.join('\n'));
