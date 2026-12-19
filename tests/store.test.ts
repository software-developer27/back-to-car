// Storage layer against an in-memory IndexedDB (fake-indexeddb): R7, R40, R42, data model 6.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDB } from 'idb';
import { IdbStore, RecoveryNeeded, DB_NAME } from '../src/storage/store';
import { defaultSettings } from '../src/engine/types';
import { makeSpot } from './helpers';

async function fresh() {
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
}

test('6: database back-to-car v1 with stores spots (indexes status, savedAt), settings, meta; defaults on first load', async () => {
  await fresh();
  const s = new IdbStore();
  const { spots, settings } = await s.load();
  assert.deepEqual(spots, []);
  assert.equal(settings.reminderLeadMin, 10);
  const db = await openDB(DB_NAME);
  assert.equal(db.version, 1);
  assert.deepEqual([...db.objectStoreNames].sort(), ['meta', 'settings', 'spots']);
  assert.deepEqual([...db.transaction('spots').store.indexNames].sort(), ['savedAt', 'status']);
  assert.equal((await db.get('meta', 'meta')).schemaVersion, 1);
  db.close();
});

test('R7/acceptance 2: a spot written once survives the app being killed (a new store instance reads it)', async () => {
  await fresh();
  await new IdbStore().putSpot(makeSpot({ id: 'spot_kill' }));
  const { spots } = await new IdbStore().load();
  assert.equal(spots.length, 1);
  assert.deepEqual(spots[0], makeSpot({ id: 'spot_kill' }));
});

test('R42: a record that fails the check → RecoveryNeeded with the raw data; a newer schema too', async () => {
  await fresh();
  const s = new IdbStore();
  await s.load();
  const db = await openDB(DB_NAME);
  await db.put('spots', { id: 'bad', status: 'active', lat: 200 });
  db.close();
  await assert.rejects(new IdbStore().load(), (e: unknown) => e instanceof RecoveryNeeded && JSON.stringify(e.raw).includes('"bad"'));
  const raw = (await new IdbStore().rawDump()) as { spots: unknown[] };
  assert.equal(raw.spots.length, 1, 'the raw copy holds whatever could be read');

  await fresh();
  await new IdbStore().load();
  const db2 = await openDB(DB_NAME);
  await db2.put('meta', { schemaVersion: 2, createdAt: 'x' }, 'meta');
  db2.close();
  await assert.rejects(new IdbStore().load(), RecoveryNeeded);
});

test('R40, R42: reset deletes all spots and settings; afterwards the data loads again (no loop)', async () => {
  await fresh();
  const s = new IdbStore();
  await s.putSpot(makeSpot());
  await s.putSettings({ ...defaultSettings('2026-12-12T14:00:00+01:00'), vibration: false });
  await s.reset();
  const after = await new IdbStore().load();
  assert.deepEqual(after.spots, []);
  assert.equal(after.settings.vibration, true);
});

test('R39: replaceAll swaps spots and settings in one transaction; putSpots adds', async () => {
  await fresh();
  const s = new IdbStore();
  await s.putSpot(makeSpot({ id: 'old' }));
  await s.replaceAll([makeSpot({ id: 'new' })], { ...defaultSettings('x'), reminderLeadMin: 30 });
  let l = await new IdbStore().load();
  assert.deepEqual(l.spots.map((x) => x.id), ['new']);
  assert.equal(l.settings.reminderLeadMin, 30);
  await s.putSpots([makeSpot({ id: 'more', status: 'found' })]);
  l = await new IdbStore().load();
  assert.equal(l.spots.length, 2);
});

import { StorageUnavailable } from '../src/storage/store';

test('R42 A10: IndexedDB that cannot be opened throws StorageUnavailable (in-memory mode), not RecoveryNeeded', async () => {
  const open = indexedDB.open;
  (indexedDB as { open: unknown }).open = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  };
  try {
    await assert.rejects(new IdbStore().load(), (e: unknown) => e instanceof StorageUnavailable);
  } finally {
    (indexedDB as { open: unknown }).open = open;
  }
});

test('R42 A10: Delete all and start again closes our connection, deletes and waits; another tab blocking it → "blocked"', async () => {
  await fresh();
  const s = new IdbStore();
  await s.putSpot(makeSpot());
  assert.equal(await s.destroy(), 'ok');
  assert.deepEqual((await new IdbStore().load()).spots, []);
  // A connection from another tab that does not close on request:
  const other = await new Promise<IDBDatabase>((res) => {
    const r = indexedDB.open(DB_NAME);
    r.onsuccess = () => res(r.result);
  });
  other.onversionchange = null;
  assert.equal(await new IdbStore().destroy(), 'blocked');
  other.close();
});
