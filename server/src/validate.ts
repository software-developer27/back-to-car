// Checks what the app sends (R46). The server accepts only a push service's address and one or two
// times; anything else is refused, so it cannot be used to call other sites or to store other data.

/** The push services of Chrome, Firefox, Safari and Edge. PUSH_HOSTS can replace the list. */
export const DEFAULT_PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'];
export const MAX_AHEAD_MS = 25 * 3600 * 1000; // a meter is at most 24 h (R32), plus slack
export const MAX_BODY_BYTES = 4096;

export interface Reminder {
  endpoint: string;
  times: number[];
}

export type Checked = { ok: true; reminder: Reminder } | { ok: false; why: string };

export function hostAllowed(host: string, hosts: string[]): boolean {
  const h = host.toLowerCase();
  return hosts.some((x) => (x.startsWith('.') ? h.endsWith(x) && h.length > x.length : h === x));
}

/**
 * `{ subscription: { endpoint }, times: [ms, ms?] }`. The subscription's keys are not needed (the
 * push is empty) and are not kept. Times: 1 or 2 whole ms values, ascending, in the next 25 h.
 */
export function checkReminder(body: unknown, now: number, hosts: string[], allowLocalHttp = false): Checked {
  if (typeof body !== 'object' || body === null) return { ok: false, why: 'body' };
  const b = body as { subscription?: { endpoint?: unknown }; times?: unknown };
  const endpoint = b.subscription?.endpoint;
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return { ok: false, why: 'endpoint' };
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return { ok: false, why: 'endpoint' };
  }
  const local = allowLocalHttp && url.protocol === 'http:' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost');
  if (!local && (url.protocol !== 'https:' || url.username || url.password || url.port || !hostAllowed(url.hostname, hosts))) return { ok: false, why: 'endpoint' };
  const t = b.times;
  if (!Array.isArray(t) || t.length < 1 || t.length > 2) return { ok: false, why: 'times' };
  for (let i = 0; i < t.length; i++) {
    const v = t[i];
    if (typeof v !== 'number' || !Number.isInteger(v) || v <= now || v > now + MAX_AHEAD_MS) return { ok: false, why: 'times' };
    if (i > 0 && v <= (t[i - 1] as number)) return { ok: false, why: 'times' };
  }
  return { ok: true, reminder: { endpoint: url.toString(), times: t as number[] } };
}
