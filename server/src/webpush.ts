// Web Push without a payload (RFC 8030) with VAPID (RFC 8292). Only WebCrypto: runs in Cloudflare
// Workers and in Node 20+. An empty push needs no message encryption, so the push service and this
// server never carry any text: the phone's service worker builds the notification itself.

const enc = new TextEncoder();

export function b64url(data: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof data === 'string' ? enc.encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

export interface VapidKeys {
  /** Uncompressed P-256 public key (65 bytes), base64url: the app's applicationServerKey. */
  publicKey: string;
  /** The private key's d value (32 bytes), base64url: one plain token, kept as a Worker secret. */
  privateKey: string;
  /** mailto: or https: contact for the push services (RFC 8292). */
  subject: string;
}

/** The Authorization header value: `vapid t=<JWT>, k=<public key>`; the JWT is valid for 12 h. */
export async function vapidAuthorization(endpoint: string, keys: VapidKeys, nowMs: number): Promise<string> {
  const aud = new URL(endpoint).origin;
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64url(JSON.stringify({ aud, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: keys.subject }));
  const key = await crypto.subtle.importKey('jwk', privateJwk(keys), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  // WebCrypto gives the raw r‖s signature that JWS ES256 wants.
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64url(sig)}, k=${keys.publicKey}`;
}

/** The JWK WebCrypto needs, from the private d and the public key's x and y (bytes 1–32 and 33–64). */
function privateJwk(keys: VapidKeys): JsonWebKey {
  const pub = b64urlDecode(keys.publicKey);
  const d = b64urlDecode(keys.privateKey.trim());
  if (pub.length !== 65 || pub[0] !== 4 || d.length !== 32) throw new Error('VAPID keys: expected a 65-byte public key and a 32-byte private key');
  return { kty: 'EC', crv: 'P-256', x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)), d: b64url(d), ext: true };
}

export type FetchLike = (url: string, init: RequestInit) => Promise<{ status: number }>;

/** Sends one empty push. Returns the push service's HTTP status (201 = accepted). */
export async function sendEmptyPush(endpoint: string, keys: VapidKeys, ttlSeconds: number, nowMs: number, fetchFn: FetchLike): Promise<number> {
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuthorization(endpoint, keys, nowMs),
      TTL: String(Math.max(0, Math.round(ttlSeconds))),
      Urgency: 'high',
      'Content-Length': '0',
    },
  });
  return res.status;
}

/** New VAPID keys (scripts/vapid-keys.mjs uses the same steps). */
export async function makeVapidKeys(subject: string): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64url(raw), privateKey: jwk.d!, subject };
}
