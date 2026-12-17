// Back to Car alarm server, logic (PROTOCOL_SPEC revision 3, R46); index.ts is the Worker's entry.
// A Cloudflare Worker with one Durable
// Object per meter. It stores a push address and one or two times, sends an empty push at each,
// and deletes everything after the last one. No accounts, no positions, no logs of addresses.
//
//   POST   /api/reminders       { subscription: { endpoint }, times: [ms, ms?] } → 201 { id, token }
//   DELETE /api/reminders/:id   Authorization: Bearer <token>                   → 204
//
// Only the app's own origin (ALLOWED_ORIGIN) may call it (CORS and an Origin check).
import { checkReminder, DEFAULT_PUSH_HOSTS, MAX_BODY_BYTES, type Reminder } from './validate';
import { b64url, sendEmptyPush, type FetchLike, type VapidKeys } from './webpush';

// Minimal shapes of the Cloudflare APIs used here (no extra type package needed).
export interface DoId {
  toString(): string;
}
export interface DoNamespace {
  newUniqueId(): DoId;
  idFromString(id: string): DoId;
  get(id: DoId): { fetch(req: Request): Promise<Response> };
}
export interface DoStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(time: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
export interface DoState {
  storage: DoStorage;
}

export interface Env {
  REMINDERS: DoNamespace;
  ALLOWED_ORIGIN: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  /** Optional: comma-separated push hosts instead of the default list. */
  PUSH_HOSTS?: string;
  /** Only for a local test run (wrangler dev): allows http://127.0.0.1 push addresses. */
  LOCAL_TEST?: string;
  /** Optional Cloudflare rate-limiting binding. */
  LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

interface Stored extends Reminder {
  tokenHash: string;
}

/** A push more than this late is not sent: an alarm 10 min after the meter ended helps nobody. */
export const STALE_MS = 10 * 60 * 1000;

async function sha256(s: string): Promise<string> {
  return b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}

function cors(env: Env, origin: string | null): Record<string, string> {
  return origin && origin === env.ALLOWED_ORIGIN
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, DELETE', 'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
    : { Vary: 'Origin' };
}

function json(status: number, body: unknown, headers: Record<string, string>): Response {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...headers, ...(body === null ? {} : { 'content-type': 'application/json' }), 'cache-control': 'no-store' } });
}

const keysOf = (env: Env): VapidKeys => ({ publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT });

export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const h = cors(env, origin);
  const m = url.pathname.match(/^\/api\/reminders(?:\/([A-Za-z0-9]{1,128}))?\/?$/);
  if (!m) return json(404, { error: 'not found' }, h);
  if (req.method === 'OPTIONS') return new Response(null, { status: origin === env.ALLOWED_ORIGIN ? 204 : 403, headers: h });
  if (origin !== env.ALLOWED_ORIGIN) return json(403, { error: 'origin' }, h);
  if (env.LIMITER) {
    const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
    if (!(await env.LIMITER.limit({ key: ip })).success) return json(429, { error: 'slow down' }, h);
  }

  if (req.method === 'POST' && !m[1]) {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'too large' }, h);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return json(400, { error: 'json' }, h);
    }
    const hosts = env.PUSH_HOSTS ? env.PUSH_HOSTS.split(',').map((x) => x.trim()).filter(Boolean) : DEFAULT_PUSH_HOSTS;
    const c = checkReminder(body, now, hosts, env.LOCAL_TEST === '1');
    if (!c.ok) return json(400, { error: c.why }, h);
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const id = env.REMINDERS.newUniqueId();
    const stored: Stored = { ...c.reminder, tokenHash: await sha256(token) };
    const r = await env.REMINDERS.get(id).fetch(new Request('https://do/create', { method: 'POST', body: JSON.stringify(stored) }));
    if (r.status !== 204) return json(500, { error: 'store' }, h);
    return json(201, { id: id.toString(), token }, h);
  }

  if (req.method === 'DELETE' && m[1]) {
    const auth = req.headers.get('Authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return json(401, { error: 'token' }, h);
    let id: DoId;
    try {
      id = env.REMINDERS.idFromString(m[1]);
    } catch {
      return json(404, { error: 'not found' }, h);
    }
    const r = await env.REMINDERS.get(id).fetch(new Request('https://do/delete', { method: 'POST', headers: { 'x-token-hash': await sha256(token) } }));
    return json(r.status === 204 ? 204 : r.status === 403 ? 403 : 404, null, h);
  }

  return json(405, { error: 'method' }, h);
}

/** One meter's alarm: holds the push address and times; its alarm sends the pushes. */
export class ReminderObject {
  constructor(
    private readonly state: DoState,
    private readonly env: Env,
    private readonly fetchFn: FetchLike = (u, i) => fetch(u, i),
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path === '/create') {
      const r = (await req.json()) as Stored;
      await this.state.storage.put('r', r);
      await this.state.storage.setAlarm(r.times[0]);
      return new Response(null, { status: 204 });
    }
    if (path === '/delete') {
      const r = await this.state.storage.get<Stored>('r');
      if (!r) return new Response(null, { status: 404 });
      if (r.tokenHash !== req.headers.get('x-token-hash')) return new Response(null, { status: 403 });
      await this.state.storage.deleteAlarm();
      await this.state.storage.deleteAll();
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  }

  /** Sends the push that is due (one, even if the alarm ran late), then sets the next or forgets everything. */
  async alarm(): Promise<void> {
    const r = await this.state.storage.get<Stored>('r');
    if (!r) return;
    const now = this.clock();
    const due = r.times.filter((t) => t <= now + 2000);
    const rest = r.times.filter((t) => t > now + 2000);
    const latest = due.length ? due[due.length - 1] : null;
    if (latest !== null && now - latest <= STALE_MS) {
      const status = await sendEmptyPush(r.endpoint, keysOf(this.env), rest.length ? 300 : 900, now, this.fetchFn);
      if (status === 404 || status === 410) {
        // The phone dropped this subscription: nothing more to send.
        await this.state.storage.deleteAll();
        return;
      }
      // Throwing makes Cloudflare retry the alarm later (rate limits, push service down).
      if (status === 429 || status >= 500) throw new Error(`push service ${status}`);
    }
    if (rest.length) {
      await this.state.storage.put('r', { ...r, times: rest });
      await this.state.storage.setAlarm(rest[0]);
    } else await this.state.storage.deleteAll();
  }
}

