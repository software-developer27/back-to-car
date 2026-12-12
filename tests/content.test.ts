import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { strings, tipIds, csvHeader, t, tu } from '../src/data/content';

const contentMd = readFileSync(fileURLToPath(new URL('../docs/CONTENT.md', import.meta.url)), 'utf8');

/** Keys in the first column of the CONTENT.md tables, plus the tip headings. */
function keysInContentMd(): string[] {
  const keys = new Set<string>();
  for (const line of contentMd.split(/\r?\n/)) {
    const row = line.match(/^\|\s*`([a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)+)`\s*\|/);
    if (row) keys.add(row[1]);
    const tip = line.match(/^###\s+`(tips\.[a-zA-Z]+)`/);
    if (tip) {
      keys.add(`${tip[1]}.title`);
      keys.add(`${tip[1]}.text`);
    }
  }
  return [...keys];
}

test('every text key in docs/CONTENT.md exists in content.ts', () => {
  const keys = keysInContentMd();
  assert.ok(keys.length > 300, `found only ${keys.length} keys; parser broken?`);
  const missing = keys.filter((k) => !(k in strings));
  assert.deepEqual(missing, []);
});

test('the 11 tips have a title and a text', () => {
  assert.equal(tipIds.length, 11);
  for (const id of tipIds) {
    assert.ok(`tips.${id}.title` in strings);
    assert.ok(`tips.${id}.text` in strings);
  }
});

test('the CSV header matches CONTENT section 8 exactly', () => {
  const block = contentMd.match(/\*\*CSV header row\*\*[\s\S]*?```\s*\n([^\n]+)\n```/);
  assert.ok(block);
  assert.equal(csvHeader, block[1].trim());
});

test('t() fills placeholders and leaves unknown ones visible', () => {
  assert.equal(t('saved.title', { time: '14:32', m: 6 }), 'Car saved 14:32 · ±6 m');
  assert.equal(t('find.meta', { dur: '3 min' }), 'about 3 min · ±{m} m');
});

test('no emojis or exclamation marks in app text [me]', () => {
  for (const [k, v] of Object.entries(strings)) {
    assert.ok(!/!/.test(v), `exclamation mark in ${k}`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(v.replace(/[©®™]/g, '')), `emoji in ${k}`);
  }
});

test('calendar texts have no commas, so nothing needs escaping (CONTENT 8)', () => {
  for (const k of ['ics.summary', 'ics.description', 'ics.alarm', 'ics.alarmNow'] as const) {
    assert.ok(!strings[k].includes(','), k);
  }
});

test('tu() keeps numbers and units together on screen; t() leaves file texts unchanged', () => {
  assert.equal(tu('saved.title', { time: '14:32', m: 45 }), 'Car saved 14:32 · ±45\u00A0m');
  assert.equal(tu('find.meta', { dur: '1 h 35 min', m: 10 }), 'about 1\u00A0h 35\u00A0min · ±10\u00A0m');
  assert.equal(tu('close.still'), t('close.still'));
  assert.equal(t('ics.alarm', { lead: 10 }), 'Parking meter ends in 10 min');
});
