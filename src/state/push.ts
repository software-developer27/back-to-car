// Closed-app meter alarm through the optional push server (revision 3, your test notes 2 and 3).
//
// Off unless the build sets VITE_PUSH_URL and VITE_VAPID_PUBLIC_KEY and you turn it on in Settings.
// The server then holds, for each meter, only a push address (made by Chrome, no name or account)
// and two times; it never receives a position. At those times it sends an empty push, and the
// service worker (public/push-sw.js) shows the notification from what is stored on the phone.
import type { Clock } from '../sensors/types';
import type { Store } from '../storage/store';

import type { PushConfig } from './pushConfig';
export { pushConfigFromEnv, type PushConfig } from './pushConfig';

export type EnableResult = 'ok' | 'denied' | 'unsupported' | 'failed';

export interface PushApi {
  /** Ask Chrome for notifications (call inside a tap) and make sure a push subscription exists. */
  enable(): Promise<EnableResult>;
  /** Ask the server to send an empty push at each time (ms). */
  schedule(times: number[]): Promise<{ id: string; token: string }>;
  cancel(id: string, token: string): Promise<void>;
}

export interface PushJob {
  id: string;
  token: string;
  /** The meter end and lead it was made for: `${end}|${leadMin}`. */
  key: string;
}

const META_KEY = 'push';
/** Revision 4 (G1): jobs whose cancel has not reached the server yet; sent again later. */
const CANCEL_KEY = 'pushCancel';
/** No new job when less than this is left: the alarm on screen and the calendar cover it. */
const MIN_AHEAD_MS = 60000;
const DEBOUNCE_MS = 1500;

/**
 * Keeps the server in step with the meter: one job per meter end and lead time. A change of the
 * meter cancels the old job and makes a new one, after 1.5 s without further changes (chips).
 */
export class PushScheduler {
  job: PushJob | null = null;
  /** The last attempt failed (offline, server down): the meter block says so. */
  failed = false;
  /** Cancels still to be sent (revision 4): offline, for example in an underground car park. */
  private toCancel: { id: string; token: string }[] = [];
  private wantedKey: string | null | undefined = undefined;
  private wanted: { end: number; leadMin: number } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly api: PushApi,
    private readonly clock: Clock,
    private readonly store: () => Store,
    private readonly notify: () => void,
  ) {}

  async load(): Promise<void> {
    try {
      const v = (await this.store().getMeta(META_KEY)) as Partial<PushJob> | undefined;
      this.job = v && typeof v.id === 'string' && typeof v.token === 'string' && typeof v.key === 'string' ? { id: v.id, token: v.token, key: v.key } : null;
      const c = await this.store().getMeta(CANCEL_KEY);
      if (Array.isArray(c)) this.toCancel = c.filter((x): x is { id: string; token: string } => typeof x?.id === 'string' && typeof x?.token === 'string').slice(-5);
    } catch {
      this.job = null;
    }
  }

  enable(): Promise<EnableResult> {
    return this.api.enable().catch(() => 'failed' as const);
  }

  /** Called after every engine event; cheap when nothing changed. */
  want(w: { end: number; leadMin: number } | null): void {
    const key = w ? `${w.end}|${w.leadMin}` : null;
    if (key === this.wantedKey) return;
    this.wantedKey = key;
    this.wanted = w;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.sync(), DEBOUNCE_MS);
  }

  /**
   * Revision 4 (G1): what is waiting runs now, because the page is going away or the data is being
   * deleted. Does nothing when nothing waits, so hiding the app before it has started is safe.
   */
  flush(): Promise<void> {
    return this.timer || this.toCancel.length ? this.sync() : this.chain;
  }

  /** Runs the pending change now. */
  sync(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.chain = this.chain.then(() => this.syncNow());
    return this.chain;
  }

  private async syncNow(): Promise<void> {
    if (this.wantedKey === undefined) return; // the engine has not said yet what it wants
    const key = this.wantedKey;
    const w = this.wanted;
    if (this.job && this.job.key !== key) {
      this.toCancel.push({ id: this.job.id, token: this.job.token });
      this.job = null;
    }
    if (this.toCancel.length) {
      // Written down and sent at the same time: the page may be closing, and if the request is lost,
      // the next start finds the note and sends it again.
      const noted = this.persist();
      const left: typeof this.toCancel = [];
      for (const c of this.toCancel) {
        // An answer of any kind is final (already sent or gone is fine); only no connection is tried again.
        await this.api.cancel(c.id, c.token).catch(() => void left.push(c));
      }
      await noted;
      this.toCancel = left;
      await this.persist();
    }
    if (!key || !w || this.job) {
      if (this.failed && !key) {
        this.failed = false;
        this.notify();
      }
      return;
    }
    const now = this.clock.now();
    if (w.end - now < MIN_AHEAD_MS) return;
    const lead = w.end - w.leadMin * 60000;
    const times = lead - now >= 30000 ? [lead, w.end] : [w.end];
    try {
      const r = await this.api.schedule(times);
      this.job = { id: r.id, token: r.token, key };
      this.failed = false;
    } catch {
      this.failed = true;
    }
    await this.persist();
    this.notify();
  }

  private async persist(): Promise<void> {
    try {
      await this.store().putMeta(META_KEY, this.job);
      await this.store().putMeta(CANCEL_KEY, this.toCancel.length ? this.toCancel : null);
    } catch {
      /* in-memory mode or storage full: the job lives in memory */
    }
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}

const b64urlToBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
};

function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** The real thing: Chrome's Notification and Push APIs and the server's two endpoints. */
export function browserPush(cfg: PushConfig): PushApi {
  const subscription = async (): Promise<PushSubscription | null> => {
    const reg = await within(navigator.serviceWorker.ready, 5000);
    return reg.pushManager.getSubscription();
  };
  return {
    async enable() {
      if (typeof Notification === 'undefined' || !('serviceWorker' in navigator) || typeof PushManager === 'undefined') return 'unsupported';
      // First call inside the tap: Chrome asks only during a user gesture.
      const p = await Notification.requestPermission();
      if (p !== 'granted') return 'denied';
      try {
        const reg = await within(navigator.serviceWorker.ready, 5000);
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await within(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(cfg.vapidKey) }), 15000));
        return sub ? 'ok' : 'failed';
      } catch {
        return 'failed'; // no connection to the push service, or no service worker yet
      }
    },
    async schedule(times) {
      const sub = await subscription();
      if (!sub) throw new Error('no push subscription');
      const res = await within(
        fetch(`${cfg.url}/api/reminders`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ subscription: sub.toJSON(), times }),
        }),
        10000,
      );
      if (!res.ok) throw new Error(`push server ${res.status}`);
      const j = (await res.json()) as { id?: unknown; token?: unknown };
      if (typeof j.id !== 'string' || typeof j.token !== 'string') throw new Error('bad answer');
      return { id: j.id, token: j.token };
    },
    async cancel(id, token) {
      // keepalive: the request may finish after the page has gone (revision 4, G1).
      await within(fetch(`${cfg.url}/api/reminders/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` }, keepalive: true }), 10000);
    },
  };
}
