Project: back-to-car | Step: 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Back to Car alarm server (optional)

Gives the parking-meter alarm when Back to Car is **closed** (PROTOCOL_SPEC R46). Without it the app works exactly as before: the alarm rings only while the app is on screen, and the calendar file covers the rest.

## What it stores, and for how long

| Stored | Why | Deleted |
|---|---|---|
| The push address Chrome made for this phone (a long random URL at Google's push service) | To wake the phone | After the last alarm of that meter, when you change or clear the parking time, tap Found it (without a connection: the next time you open the app), or when Chrome reports the address gone |
| One or two times (lead time and meter end) | When to wake it | Same |
| A hash of a random delete token | So only your app can cancel it | Same |

It never receives a position, a name, an account, the meter's text or the phone's encryption keys. The push it sends is **empty**: the phone's service worker builds the notification from what is stored on the phone. The server writes no logs of its own.

## Deploy (Cloudflare, free plan, about 15 minutes)

You need a Cloudflare account (the same one as Pages) and Node 20 or newer.

1. **Keys.** In the app folder: `npm run vapid-keys mailto:you@example.com`. Keep the output open.
2. **Server settings.** In `server/wrangler.toml` set `ALLOWED_ORIGIN` to the app's address exactly as Chrome shows it (for example `https://back-to-car-app.pages.dev`, no slash at the end), and paste `VAPID_PUBLIC_KEY` and `VAPID_SUBJECT` from step 1.
3. **Install and log in.** In `server/`: `npm install`, then `npx wrangler login` (opens the browser once).
4. **Private key.** In `server/`: `npx wrangler secret put VAPID_PRIVATE_KEY` and paste the private value from step 1. It is stored by Cloudflare, not in any file.
5. **Deploy.** In `server/`: `npm run deploy`. Wrangler prints the address, for example `https://back-to-car-push.<you>.workers.dev`.
6. **App build.** In Cloudflare Pages → your project → Settings → Environment variables, add `VITE_PUSH_URL` (the address from step 5) and `VITE_VAPID_PUBLIC_KEY` (from step 1), then redeploy the app. (Locally: put both lines in `.env.local` and run `npm run build`.) The build then allows exactly that one address in its Content Security Policy.
7. **Phone.** Open the app (installed is best), Settings → Parking time → **Alarm when the app is closed** → allow notifications. Set a parking time of 30 min, close the app, and wait for the notification 10 minutes before the end (Settings → Reminder before parking ends).

Changing the notification sound: Android lets you choose it per app: phone Settings → Apps → Back to Car (or Chrome, if not installed) → Notifications. A web page cannot set it.

## Limits and costs

- Free plan: Durable Objects with SQLite storage, alarms and 100 000 requests a day are included; one meter uses about 5 requests.
- Accepted push services: Chrome/Android (`fcm.googleapis.com`), Firefox, Safari, Edge. Anything else is refused, so the server cannot be used to call other sites.
- Only the app's own address may call it (CORS and an Origin check). For more protection against abuse, add a Cloudflare rate-limiting binding named `LIMITER` (see Cloudflare's docs for the current config syntax); the code uses it when present.
- A push more than 10 minutes late is not sent. If Google's push service is down, Cloudflare retries the alarm.

## Files

| File | What |
|---|---|
| `src/index.ts` | The Worker's entry: exports only the fetch handler and the Durable Object class |
| `src/app.ts` | Routes, CORS, the Durable Object (`ReminderObject`) and its alarm |
| `src/validate.ts` | What is accepted: push-service address, 1–2 times within 25 h |
| `src/webpush.ts` | Empty Web Push with VAPID (ES256) using WebCrypto only |

Tests: `tests/alarm.test.ts` in the app runs this code in Node (`npm test`). It was also run in Cloudflare's local runtime (`wrangler dev --local`) against a fake push service: lead push (TTL 300 s) and end push (TTL 900 s), empty bodies, VAPID signatures valid, a failed push retried.
