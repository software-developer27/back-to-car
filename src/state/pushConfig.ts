// The optional push server's address and public key, set at build time (README: "Closed-app alarm").
// No imports: vite.config.ts uses this too, to allow that one origin in the CSP (R46).
export interface PushConfig {
  url: string;
  vapidKey: string;
}

/** Both VITE_PUSH_URL (https) and VITE_VAPID_PUBLIC_KEY (base64url) must be set, else null: no closed-app alarm. */
export function pushConfigFromEnv(env: Record<string, string | boolean | undefined>): PushConfig | null {
  const url = typeof env.VITE_PUSH_URL === 'string' ? env.VITE_PUSH_URL.trim().replace(/\/+$/, '') : '';
  const key = typeof env.VITE_VAPID_PUBLIC_KEY === 'string' ? env.VITE_VAPID_PUBLIC_KEY.trim() : '';
  return /^https:\/\/[^/\s]+/.test(url) && /^[A-Za-z0-9_-]{80,}$/.test(key) ? { url, vapidKey: key } : null;
}
