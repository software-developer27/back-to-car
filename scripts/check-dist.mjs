// Checks the built app (part of `npm run check`): CSP in force, no inline scripts, manifest and
// service worker present (5.12); with --store, no Testing, preview mode or Inspector (R43).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const store = process.argv.includes('--store');
const dist = join(root, store ? 'dist-store' : 'dist');
const fail = [];
const ok = (cond, msg) => (cond ? null : fail.push(msg));

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
ok(csp, 'index.html has no Content-Security-Policy meta tag');
if (csp) {
  for (const d of ["default-src 'self'", "connect-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'self'"]) ok(csp[1].includes(d), `CSP lacks ${d}`);
  ok(!/script-src[^;]*unsafe/.test(csp[1]), 'CSP allows unsafe scripts');
}
const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].filter((m) => m[1].trim());
ok(inline.length === 0, `index.html has ${inline.length} inline script(s); the CSP would block them`);
ok(!/\son[a-z]+="/i.test(html), 'index.html has inline event handlers');

const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
for (const k of ['name', 'short_name', 'start_url', 'scope', 'id', 'display', 'icons', 'theme_color', 'background_color']) ok(manifest[k], `manifest lacks ${k}`);
ok(manifest.display === 'standalone' && manifest.orientation === 'portrait', 'manifest: standalone and portrait');
ok(manifest.icons.some((i) => i.sizes === '192x192') && manifest.icons.some((i) => i.sizes === '512x512') && manifest.icons.some((i) => i.purpose === 'maskable'), 'manifest icons: 192, 512 and maskable');
// 5.13 rev 2: a reviewer who rebuilt the project from the source bundle has no PNGs, so missing images only warn.
const warn = [];
const png = (path, msg) => (existsSync(join(dist, path)) ? null : warn.push(msg));
for (const i of manifest.icons) png(i.src, `icon missing: ${i.src} (run npm run icons)`);
for (const s of manifest.screenshots ?? []) png(s.src, `install screenshot missing: ${s.src} (run npm run shots -- --install)`);
ok(!('prefer_related_applications' in manifest), 'manifest must not prefer related applications');
ok(existsSync(join(dist, 'sw.js')), 'service worker missing');
ok(existsSync(join(dist, 'licences.txt')), 'licences.txt missing');
const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
ok(sw.includes('index.html') && sw.includes('licences.txt'), 'service worker does not precache the app shell');
// R45: a new version waits; it takes over only when asked (Reload now) or at the next cold start.
ok(sw.includes('SKIP_WAITING') && (sw.match(/skipWaiting/g) ?? []).length === 1, 'service worker skips waiting by itself (R45)');
ok(!sw.includes('clientsClaim'), 'service worker claims open pages (R45)');
// Revision 3 (R46): the closed-app alarm handler is loaded, and it makes no network requests.
ok(sw.includes('push-sw.js'), 'service worker does not load push-sw.js (R46)');
ok(existsSync(join(dist, 'push-sw.js')), 'push-sw.js missing');
if (existsSync(join(dist, 'push-sw.js'))) ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(readFileSync(join(dist, 'push-sw.js'), 'utf8')), 'push-sw.js makes network requests');
// connect-src: only the app itself, plus at most the one push server origin a build names (R46).
if (csp) {
  const connect = (csp[1].match(/connect-src ([^;]+)/) ?? [])[1]?.trim().split(/\s+/) ?? [];
  ok(connect[0] === "'self'" && connect.length <= 2 && connect.slice(1).every((o) => /^https:\/\/[^/]+$/.test(o)), `connect-src allows more than the app and one push server: ${connect.join(' ')}`);
}
// No runtime caching of other sites (5.12).
ok(!/registerRoute\(/.test(sw.replace(/NavigationRoute/g, '')) || !/https?:\/\//.test(sw), 'service worker caches other sites');

const assets = readdirSync(join(dist, 'assets'));
const js = assets.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dist, 'assets', f), 'utf8')).join('\n');
ok(js.includes('WMM-2025'), 'the magnetic model is not in the bundle');
if (store) {
  ok(!assets.some((f) => /^(Inspector|boot|presets)-/.test(f)), 'store build contains preview mode or the Inspector');
  ok(!js.includes('mode=preview') && !js.includes('createPreview'), 'store build contains preview code');
  ok(!/\("testing\.(panel|title|ignoreCompass)"\)/.test(js), 'store build shows the Testing section');
}
// No request to another site: the bundle must not fetch absolute URLs.
ok(!/fetch\(\s*["'`]https?:/.test(js), 'bundle fetches an absolute URL');

for (const w of warn) console.warn(`check-dist warning: ${w}; the PNG check is skipped.`);
if (fail.length) {
  console.error(`check-dist (${store ? 'store' : 'personal'} build) failed:\n  ` + fail.join('\n  '));
  process.exit(1);
}
console.log(`check-dist: ${store ? 'store' : 'personal'} build OK (CSP, no inline scripts, manifest, service worker, licences${store ? ', no Testing/preview/Inspector' : ''}).`);
