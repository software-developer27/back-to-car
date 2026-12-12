// Rules that live in the runtime (state layer): R37, R39–R42, R44, with in-memory storage,
// simulated sensors and an injected clock.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AppRuntime } from '../src/state/runtime';
import { MemoryStore } from '../src/storage/store';
import { SimSensors } from '../src/sensors/sim';
import { defaultSettings, type Settings, type Spot } from '../src/engine/types';
import { isoLocal } from '../src/engine/format';
import { CAR, T0, makeSpot } from './helpers';

class CountingStore extends MemoryStore {
  writes = 0;
  async putSpot(s: Spot) {
    this.writes++;
    return super.putSpot(s);
  }
  async putSettings(s: Settings) {
    this.writes++;
    return super.putSettings(s);
  }
}

const live: { done: () => void }[] = [];
// Stop every runtime after each test, also when the test fails, so no timer keeps Node running.
afterEach(() => live.splice(0).forEach((h) => h.done()));

async function make(spots: Spot[] = [], settings: Settings | null = null, store = new CountingStore(spots, settings)) {
  let now = T0;
  const clock = { now: () => now };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok' }, clock);
  let persistCalls = 0;
  const persist = sensors.persist.bind(sensors);
  sensors.persist = async () => {
    persistCalls++;
    return persist();
  };
  const files: { name: string; mime: string; content: string }[] = [];
  const rt = new AppRuntime(store, sensors, clock, {
    declination: () => 5,
    random: () => 0.5,
    download: (name, mime, content) => void files.push({ name, mime, content }),
  });
  await rt.start();
  const h = {
    rt,
    store,
    files,
    advance: (ms: number) => (now += ms),
    persistCalls: () => persistCalls,
    done: () => rt.stop(),
  };
  live.push(h);
  return h;
}

const found = (id: string, hoursAgo: number) =>
  makeSpot({ id, status: 'found', savedAt: isoLocal(T0 - hoursAgo * 3600000), foundAt: isoLocal(T0 - hoursAgo * 3600000 + 1800000), guidanceMode: 'compass' });

test('R37 History: current spot first, then found and replaced, newest first; delete with Undo for 10 s (acceptance 18)', async () => {
  const h = await make([found('a', 30), makeSpot({ id: 'cur' }), found('b', 5)]);
  assert.equal(h.rt.activeSpot()!.id, 'cur');
  assert.deepEqual(h.rt.historySpots().map((s) => s.id), ['b', 'a']);
  await h.rt.deleteHistory('cur');
  assert.ok(h.rt.activeSpot(), 'the current spot has no Delete');
  await h.rt.deleteHistory('b');
  assert.deepEqual(h.rt.historySpots().map((s) => s.id), ['a']);
  assert.equal(h.store.spots.has('b'), false);
  assert.equal(h.rt.toast!.action, 'undoDelete');
  h.advance(9000);
  await h.rt.undoDelete();
  assert.ok(h.store.spots.has('b'));
  await h.rt.deleteHistory('b');
  h.advance(10500);
  await h.rt.undoDelete();
  assert.equal(h.store.spots.has('b'), false, 'no Undo after 10 s');
  h.done();
});

test('R38, R39/acceptance 24: export JSON, then Replace restores identical data; CSV has the right name', async () => {
  const settings = { ...defaultSettings(isoLocal(T0)), reminderLeadMin: 15 as const };
  const spots = [makeSpot({ id: 'cur' }), found('a', 30), found('b', 5)];
  const a = await make(spots, settings);
  a.rt.exportJson();
  a.rt.exportCsv();
  assert.equal(a.files[0].name, 'back-to-car-backup_2026-12-12.json');
  assert.equal(a.files[1].name, 'back-to-car-data_2026-12-12.csv');
  a.done();

  const b = await make([found('other', 2)]);
  const r = b.rt.checkImport(a.files[0].content);
  assert.ok(r.ok);
  if (r.ok) await b.rt.importReplace(r.backup);
  const sortById = (x: Spot[]) => [...x].sort((p, q) => p.id.localeCompare(q.id));
  assert.deepEqual(sortById([...b.store.spots.values()]), sortById(spots));
  assert.deepEqual(b.store.settings, settings);
  assert.equal(b.rt.engine.mode, 'find', 'the imported current spot is guided to');
  assert.equal(b.rt.toast!.msg.key, 'import.doneReplace');
  b.done();
});

test('R39 Merge: duplicate ids keep the later copy, two current spots → newest stays current, settings stay', async () => {
  const mine = await make([makeSpot({ id: 'mine', savedAt: isoLocal(T0 - 3600000) })], { ...defaultSettings('x'), vibration: false });
  const theirs = JSON.stringify({
    app: 'back-to-car',
    schemaVersion: 1,
    exportedAt: isoLocal(T0),
    spots: [makeSpot({ id: 'theirs', savedAt: isoLocal(T0 - 600000) }), found('a', 3)],
    settings: defaultSettings('y'),
  });
  const r = mine.rt.checkImport(theirs);
  assert.ok(r.ok);
  if (r.ok) await mine.rt.importMerge(r.backup);
  assert.equal(mine.store.spots.get('theirs')!.status, 'active');
  assert.equal(mine.store.spots.get('mine')!.status, 'replaced');
  assert.equal(mine.store.settings!.vibration, false, 'settings stay');
  assert.equal(mine.rt.toast!.extra!.key, 'import.mergeReplacedNote');
  assert.deepEqual(mine.rt.toast!.msg.vars, { added: 2, updated: 0 });
  mine.done();
});

test('R40 Reset: no spots, the active one too, and default settings (acceptance 24)', async () => {
  const h = await make([makeSpot(), found('a', 3)], { ...defaultSettings('x'), vibration: false, colours: 'dark' });
  await h.rt.reset();
  assert.equal(h.store.spots.size, 0);
  assert.deepEqual({ ...h.store.settings!, updatedAt: '' }, { ...defaultSettings(''), updatedAt: '' });
  assert.equal(h.rt.engine.mode, 'park');
  assert.equal(h.rt.toast!.msg.key, 'reset.done');
  h.done();
});

test('R41 persistent storage is asked in the Park tap and by Ask again', async () => {
  const h = await make();
  h.rt.send('tapPark');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(h.persistCalls(), 1);
  await h.rt.askPersist();
  assert.equal(h.persistCalls(), 2);
  assert.equal(h.rt.persisted, true);
  h.done();
});

test('R42 damaged data opens Recovery; Download raw copy works before any reset; Start again → empty data (acceptance 25)', async () => {
  const store = new CountingStore();
  store.failLoad = { spots: [{ id: 7 }] };
  const h = await make([], null, store);
  assert.equal(h.rt.phase, 'recovery');
  h.rt.downloadRaw();
  assert.equal(h.files[0].name, 'back-to-car-raw_2026-12-12.json');
  assert.deepEqual(JSON.parse(h.files[0].content), { spots: [{ id: 7 }] });
  await h.rt.recoveryReset();
  assert.equal(h.rt.phase, 'ready');
  assert.equal(h.rt.engine.mode, 'park');
  h.done();
});

test('R44 the test panel and Copy store nothing (acceptance 28)', async () => {
  const h = await make([makeSpot()], { ...defaultSettings('x'), testing: { ...defaultSettings('x').testing, panel: true } });
  const before = h.store.writes;
  for (let i = 0; i < 20; i++) {
    h.rt.engine.panel();
    h.rt.engine.copyLine();
  }
  assert.equal(h.store.writes, before);
  h.done();
});
