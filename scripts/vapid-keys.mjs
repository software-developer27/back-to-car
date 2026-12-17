// Makes the key pair for the optional closed-app alarm (R46). Run once: `npm run vapid-keys`.
// Prints the public key for the app's build (VITE_VAPID_PUBLIC_KEY) and the private key for the
// server (a Worker secret). Keep the private key secret; anyone with it can send pushes as your server.
const subject = process.argv[2] ?? 'mailto:you@example.com';
const b64url = (buf) => Buffer.from(buf).toString('base64url');
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = b64url(await crypto.subtle.exportKey('raw', pair.publicKey));
const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d;
console.log(`App build (.env.local or the host's environment variables):
  VITE_PUSH_URL=https://back-to-car-push.<your-subdomain>.workers.dev
  VITE_VAPID_PUBLIC_KEY=${pub}

Server (server/wrangler.toml [vars]):
  VAPID_PUBLIC_KEY = "${pub}"
  VAPID_SUBJECT = "${subject}"

Server secret (run in server/, paste the value below when asked):
  npx wrangler secret put VAPID_PRIVATE_KEY
  ${priv}
`);
