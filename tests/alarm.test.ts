// Revision 3: the meter alarm on screen (R33), the closed-app alarm (R46) and its server.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { AppRuntime, VIBRATE_END } from '../src/state/runtime';
import { MemoryStore } from '../src/storage/store';
import { SimSensors } from '../src/sensors/sim';
import { PushScheduler, type PushApi } from '../src/state/push';
import { pushConfigFromEnv } from '../src/state/pushConfig';
import type { ToneMaker } from '../src/state/alarm';
import { defaultSettings } from '../src/engine/types';
import { isoLocal } from '../src/engine/format';
import { strings } from '../src/data/content';
import { CAR, T0, makeSpot } from './helpers';
import { checkReminder, DEFAULT_PUSH_HOSTS } from '../server/src/validate';
import { b64urlDecode, makeVapidKeys, vapidAuthorization } from '../server/src/webpush';
import { handle, ReminderObject, STALE_MS, type DoNamespace, type DoStorage, type Env } from '../server/src/app';

const live: AppRuntime[] = [];
afterEach(() => live.splice(0).forEach((r) => r.stop()));

class FakeTones implements ToneMaker {
  cycles: string[] = [];
  unlocked = 0;
  silenced = 0;
  unlock() {
    this.unlocked++;
  }
  cycle(id: string) {
    this.cycles.push(id);
    return 50;
  }
  silence() {
    this.silenced++;
  }
}

async function make(spots = [makeSpot({ meterEnd: isoLocal(T0 + 11 * 60000) })], push: PushApi | null = null, settings = defaultSettings(isoLocal(T0))) {
  const now = { t: T0 };
  const clock = { now: () => now.t };
  const sensors = new SimSensors({ origin: CAR, you: null, compass: 'works', heading: 0, geoPermission: 'granted', wake: 'ok', touched: true }, clock);
  const vibs: (number | number[])[] = [];
  sensors.vibrate = (p) => void vibs.push(p ?? 0);
  const tones = new FakeTones();
  const store = new MemoryStore(spots, settings);
  const rt = new AppRuntime(store, sensors, clock, { declination: () => 5, random: () => 0.5, download: () => {}, tones, push });
  live.push(rt);
  await rt.start();
  const tick = (ms: number) => {
    const end = now.t + ms;
    while (now.t < end) {
      now.t = Math.min(end, now.t + 1000);
      rt.dispatch({ type: 'tick', now: now.t });
    }
  };
  return { rt, tones, vibs, tick, now, store };
}

// ── R33 revision 3: alarm while on screen ──

test('R33 rev 3: the end alarm opens the Time is up dialog, plays the chosen sound with long vibration, and Stop ends it', async () => {
  const h = await make();
  h.tick(60000);
  assert.equal(h.rt.toast?.msg.key, 'meter.alarm.soon', 'notice at the 10 min lead');
  assert.deepEqual(h.tones.cycles, ['chime']);
  h.tick(10 * 60000);
  assert.ok(h.rt.alarm, 'dialog open');
  assert.equal(h.rt.alarm!.end, T0 + 11 * 60000);
  assert.ok(h.tones.cycles.length >= 2);
  assert.ok(h.vibs.some((v) => Array.isArray(v) && v.length === VIBRATE_END.length && v[0] === VIBRATE_END[0]), 'long pattern, not one 300 ms buzz');
  h.rt.stopAlarm();
  assert.equal(h.rt.alarm, null);
  assert.ok(h.tones.silenced >= 1);
  assert.ok(h.vibs.includes(0), 'vibration stopped');
});

test('R33 rev 3: with the sound Off and Vibration off, the dialog still opens, silently', async () => {
  const h = await make(undefined, null, { ...defaultSettings(isoLocal(T0)), alarmSound: 'off', vibration: false });
  h.tick(11 * 60000 + 1000);
  assert.ok(h.rt.alarm);
  assert.deepEqual(h.tones.cycles, []);
  assert.equal(h.vibs.filter((v) => v !== 0).length, 0);
});

test('R33 rev 3: a touch unlocks the sound (autoplay rules); Settings can play a sound', async () => {
  const h = await make([]);
  h.rt.touch();
  assert.ok(h.tones.unlocked >= 1);
  h.rt.previewSound('beeps');
  assert.deepEqual(h.tones.cycles, ['beeps']);
});

test('R33 rev 3: old settings without the new fields get chime and closed-app alarm off', async () => {
  const { normaliseSettings } = await import('../src/engine/backup');
  const s = normaliseSettings({ vibration: true, reminderLeadMin: 15, colours: 'dark', testing: {} }, 'x');
  assert.equal(s.alarmSound, 'chime');
  assert.equal(s.pushAlarm, false);
  assert.equal(normaliseSettings({ alarmSound: 'siren' }, 'x').alarmSound, 'chime');
});

// ── R46: the closed-app alarm, app side ──

class FakeApi implements PushApi {
  scheduled: number[][] = [];
  cancelled: string[] = [];
  fail = false;
  enableResult: 'ok' | 'denied' | 'unsupported' | 'failed' = 'ok';
  async enable() {
    return this.enableResult;
  }
  async schedule(times: number[]) {
    if (this.fail) throw new Error('offline');
    this.scheduled.push(times);
    return { id: `id${this.scheduled.length}`, token: `tok${this.scheduled.length}` };
  }
  async cancel(id: string) {
    this.cancelled.push(id);
  }
}

test('R46: turning the closed-app alarm on schedules the lead time and the end; a meter change replaces the job; Found it cancels it', async () => {
  const api = new FakeApi();
  const h = await make([makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) })], api);
  await h.rt.setPushAlarm(true);
  assert.equal(h.rt.settings.pushAlarm, true);
  await h.rt.push!.sync();
  assert.deepEqual(api.scheduled, [[T0 + 50 * 60000, T0 + 60 * 60000]]);
  assert.deepEqual(await h.store.getMeta('push'), { id: 'id1', token: 'tok1', key: `${T0 + 60 * 60000}|10` }, 'kept for the next start');
  h.rt.setMeter(T0 + 120 * 60000);
  await h.rt.push!.sync();
  assert.deepEqual(api.cancelled, ['id1']);
  assert.deepEqual(api.scheduled[1], [T0 + 110 * 60000, T0 + 120 * 60000]);
  h.rt.send('found');
  await h.rt.push!.sync();
  assert.deepEqual(api.cancelled, ['id1', 'id2']);
  assert.equal(await h.store.getMeta('push'), undefined);
});

test('R46: blocked notifications → message, setting stays off; offline → failed note, tried again on the next change', async () => {
  const api = new FakeApi();
  api.enableResult = 'denied';
  const h = await make([makeSpot({ meterEnd: isoLocal(T0 + 60 * 60000) })], api);
  await h.rt.setPushAlarm(true);
  assert.equal(h.rt.settings.pushAlarm, false);
  assert.equal(h.rt.toast?.msg.key, 'settings.pushAlarm.denied');
  api.enableResult = 'ok';
  api.fail = true;
  await h.rt.setPushAlarm(true);
  await h.rt.push!.sync();
  assert.equal(h.rt.push!.failed, true);
  api.fail = false;
  h.rt.setMeter(T0 + 90 * 60000);
  await h.rt.push!.sync();
  assert.equal(h.rt.push!.failed, false);
  assert.equal(api.scheduled.length, 1);
});

test('R46: a meter with less than the lead left gets only the end; under a minute gets nothing', async () => {
  const api = new FakeApi();
  const store = new MemoryStore();
  const now = { t: T0 };
  const p = new PushScheduler(api, { now: () => now.t }, () => store, () => {});
  p.want({ end: T0 + 5 * 60000, leadMin: 10 });
  await p.sync();
  assert.deepEqual(api.scheduled, [[T0 + 5 * 60000]]);
  const p2 = new PushScheduler(new FakeApi(), { now: () => now.t }, () => store, () => {});
  p2.want({ end: T0 + 30000, leadMin: 10 });
  await p2.sync();
  assert.equal(p2.job, null);
  p.dispose();
  p2.dispose();
});

test('R46: the build turns the closed-app alarm on only with an https server and a key', () => {
  const key = 'B'.padEnd(87, 'x');
  assert.equal(pushConfigFromEnv({}), null);
  assert.equal(pushConfigFromEnv({ VITE_PUSH_URL: 'http://x.dev', VITE_VAPID_PUBLIC_KEY: key }), null);
  assert.deepEqual(pushConfigFromEnv({ VITE_PUSH_URL: 'https://push.example.workers.dev/', VITE_VAPID_PUBLIC_KEY: key }), { url: 'https://push.example.workers.dev', vapidKey: key });
});

test('R46: the service worker shows the notification from the stored meter, and its texts match CONTENT 8b', () => {
  const code = readFileSync(fileURLToPath(new URL('../public/push-sw.js', import.meta.url)), 'utf8');
  const self: Record<string, unknown> = { addEventListener: () => {} };
  vm.runInNewContext(code, { self, indexedDB: undefined, Date, isFinite, Math, String });
  const raw = self.btcPushMessage as (end: number | null, now: number) => { title: string; body: string; ended: boolean };
  const msg = (end: number | null, now: number) => JSON.parse(JSON.stringify(raw(end, now))); // from another realm
  const end = Date.parse('2026-12-12T14:30:00Z'); // 15:30 in Ljubljana
  assert.deepEqual(msg(end, end - 10 * 60000), { title: strings['push.title'], body: 'Ends in 10 min, at 15:30.', ended: false });
  assert.deepEqual(msg(end, end + 2000), { title: strings['push.title'], body: 'Time is up. It ended at 15:30.', ended: true });
  assert.equal(msg(null, end).body, strings['push.generic']);
  for (const [k, v] of [
    ['title', 'push.title'],
    ['soon', 'push.soon'],
    ['end', 'push.end'],
    ['generic', 'push.generic'],
  ] as const)
    assert.ok(code.includes(`${k}: ${JSON.stringify(strings[v]).replace(/"/g, "'")}`), `push-sw.js ${k} ≠ ${v}`);
  assert.ok(!/fetch\(|XMLHttpRequest/.test(code), 'no network from the service worker');
});

// ── R46: the server ──

test('R46 server: accepts only a push service address and 1–2 future times within 25 h', () => {
  const now = T0;
  const ok = (endpoint: string, times: unknown) => checkReminder({ subscription: { endpoint, keys: { p256dh: 'x', auth: 'y' } }, times }, now, DEFAULT_PUSH_HOSTS);
  const fcm = 'https://fcm.googleapis.com/fcm/send/abc:def';
  const good = ok(fcm, [now + 60000, now + 120000]);
  assert.ok(good.ok);
  assert.deepEqual(good.ok && Object.keys(good.reminder).sort(), ['endpoint', 'times'], 'the subscription keys are not kept');
  assert.ok(ok('https://web.push.apple.com/abc', [now + 60000]).ok);
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'not a url'])
    assert.equal(ok(bad, [now + 60000]).ok, false, bad);
  for (const t of [[], [now - 1], [now + 26 * 3600000], [now + 2000, now + 1000], [1, 2, 3], [now + 1.5], 'x'])
    assert.equal(ok(fcm, t).ok, false, JSON.stringify(t));
  assert.equal(checkReminder({ subscription: { endpoint: 'http://127.0.0.1:9/x' }, times: [now + 1000] }, now, DEFAULT_PUSH_HOSTS, true).ok, true, 'local test only');
});

test('R46 server: the VAPID header is a valid ES256 JWT for the push service origin, signed by the key', async () => {
  const keys = await makeVapidKeys('mailto:test@example.com');
  const auth = await vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', keys, T0);
  const m = auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/)!;
  assert.ok(m);
  assert.equal(m[4], keys.publicKey);
  const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(m[2])));
  assert.deepEqual(claims, { aud: 'https://fcm.googleapis.com', exp: Math.floor(T0 / 1000) + 12 * 3600, sub: 'mailto:test@example.com' });
  const pub = await crypto.subtle.importKey('raw', b64urlDecode(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, b64urlDecode(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  assert.equal(ok, true);
  assert.equal(b64urlDecode(keys.publicKey).length, 65);
});

class MemStorage implements DoStorage {
  data = new Map<string, unknown>();
  alarmAt: number | null = null;
  async get<T>(k: string) {
    return structuredClone(this.data.get(k)) as T | undefined;
  }
  async put(k: string, v: unknown) {
    this.data.set(k, structuredClone(v));
  }
  async deleteAll() {
    this.data.clear();
  }
  async setAlarm(t: number) {
    this.alarmAt = t;
  }
  async deleteAlarm() {
    this.alarmAt = null;
  }
}

async function server() {
  const keys = await makeVapidKeys('mailto:test@example.com');
  const objects = new Map<string, { storage: MemStorage; obj: ReminderObject }>();
  const sent: { url: string; init: RequestInit }[] = [];
  let status = 201;
  let now = T0;
  const env = {} as Env;
  const ns: DoNamespace = {
    newUniqueId: () => {
      const v = crypto.randomUUID().replace(/-/g, '');
      return { toString: () => v };
    },
    idFromString: (s: string) => {
      if (!/^[0-9a-f]{32}$/.test(s)) throw new Error('bad id');
      return { toString: () => s };
    },
    get: (id) => {
      const k = id.toString();
      if (!objects.has(k)) {
        const storage = new MemStorage();
        objects.set(k, {
          storage,
          obj: new ReminderObject({ storage }, env, async (url, init) => (sent.push({ url, init }), { status }), () => now),
        });
      }
      return objects.get(k)!.obj;
    },
  };
  Object.assign(env, { REMINDERS: ns, ALLOWED_ORIGIN: 'https://app.example', VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: keys.subject });
  const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    handle(new Request(`https://push.example${path}`, { method, headers: { Origin: 'https://app.example', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env, now);
  return {
    env,
    objects,
    sent,
    req,
    setStatus: (s: number) => (status = s),
    setNow: (t: number) => (now = t),
  };
}

test('R46 server: create, then each alarm sends one empty push and the record is deleted after the last', async () => {
  const s = await server();
  const endpoint = 'https://fcm.googleapis.com/fcm/send/xyz';
  const r = await s.req('POST', '/api/reminders', { subscription: { endpoint, keys: { p256dh: 'secret-ish', auth: 'a' } }, times: [T0 + 50 * 60000, T0 + 60 * 60000] });
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://app.example');
  const { id, token } = (await r.json()) as { id: string; token: string };
  assert.ok(id && token.length >= 40);
  const o = s.objects.get(id)!;
  const stored = JSON.stringify([...o.storage.data.values()]);
  assert.ok(!stored.includes('secret-ish') && !stored.includes(token), 'no subscription keys and no plain token stored');
  assert.equal(o.storage.alarmAt, T0 + 50 * 60000);

  s.setNow(T0 + 50 * 60000 + 500);
  await o.obj.alarm();
  assert.equal(s.sent.length, 1);
  const hd = s.sent[0].init.headers as Record<string, string>;
  assert.equal(s.sent[0].url, endpoint);
  assert.equal(s.sent[0].init.body, undefined, 'empty push');
  assert.equal(hd['Content-Length'], '0');
  assert.match(hd.Authorization, /^vapid t=.+, k=/);
  assert.equal(hd.Urgency, 'high');
  assert.equal(o.storage.alarmAt, T0 + 60 * 60000);

  s.setNow(T0 + 60 * 60000 + 900);
  await o.obj.alarm();
  assert.equal(s.sent.length, 2);
  assert.equal(o.storage.data.size, 0, 'nothing kept after the last push');
});

test('R46 server: only the app origin; delete needs the token; a late or dropped subscription sends nothing more', async () => {
  const s = await server();
  const endpoint = 'https://fcm.googleapis.com/fcm/send/xyz';
  const body = { subscription: { endpoint }, times: [T0 + 60000, T0 + 120000] };
  assert.equal((await s.req('POST', '/api/reminders', body, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await s.req('POST', '/api/reminders', { subscription: { endpoint: 'https://evil.example/x' }, times: [T0 + 60000] })).status, 400);
  const { id, token } = (await (await s.req('POST', '/api/reminders', body)).json()) as { id: string; token: string };
  assert.equal((await s.req('DELETE', `/api/reminders/${id}`, undefined, { Authorization: 'Bearer wrong' })).status, 403);
  assert.equal((await s.req('DELETE', `/api/reminders/${id}`, undefined, { Authorization: `Bearer ${token}` })).status, 204);
  assert.equal(s.objects.get(id)!.storage.data.size, 0);
  assert.equal((await s.req('DELETE', `/api/reminders/${id}`, undefined, { Authorization: `Bearer ${token}` })).status, 404);

  // late alarm: more than 10 min after the time → no push
  const b = (await (await s.req('POST', '/api/reminders', { subscription: { endpoint }, times: [T0 + 60000] })).json()) as { id: string };
  s.setNow(T0 + 60000 + STALE_MS + 1000);
  await s.objects.get(b.id)!.obj.alarm();
  assert.equal(s.sent.length, 0);
  assert.equal(s.objects.get(b.id)!.storage.data.size, 0);

  // dropped subscription (410): forget it
  s.setNow(T0);
  const c = (await (await s.req('POST', '/api/reminders', body)).json()) as { id: string };
  s.setStatus(410);
  s.setNow(T0 + 60000);
  await s.objects.get(c.id)!.obj.alarm();
  assert.equal(s.objects.get(c.id)!.storage.data.size, 0);

  // push service down (503): throw so Cloudflare retries, keep the record
  s.setNow(T0);
  const d = (await (await s.req('POST', '/api/reminders', body)).json()) as { id: string };
  s.setStatus(503);
  s.setNow(T0 + 60000);
  await assert.rejects(s.objects.get(d.id)!.obj.alarm());
  assert.equal(s.objects.get(d.id)!.storage.data.size, 1);
});
