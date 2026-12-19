// End-to-end walk-through of the production build in desktop Chrome (step 05, Verify).
// Location comes from Chrome's geolocation emulation; the compass is simulated by feeding
// orientation events to the app's listener (desktop Chrome has no compass). Not a substitute
// for the phone checks: GPS quality, the real compass, buzz and the calendar import stay open.
//   npm run build && npm run walkthrough
import { preview } from 'vite';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { launchBrowser, launchPersistent } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'shots');
mkdirSync(out, { recursive: true });
const CAR = { lat: 46.0514, lon: 14.506 };
const R = 6371000;
const at = (x, y) => ({
  latitude: CAR.lat + (y / R) * (180 / Math.PI),
  longitude: CAR.lon + (x / (R * Math.cos((CAR.lat * Math.PI) / 180))) * (180 / Math.PI),
});

const server = await preview({ root, preview: { port: 4181, strictPort: false, open: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const origin = new URL(base).origin;
const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 2,
  timezoneId: 'Europe/Ljubljana',
  locale: 'en-GB',
  permissions: ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer'],
  geolocation: { ...at(0, 0), accuracy: 6 },
  acceptDownloads: true,
});
// Simulated compass: capture the app's orientation listener and feed it ourselves.
await ctx.addInitScript(() => {
  const add = window.addEventListener.bind(window);
  window.__ori = [];
  window.addEventListener = (type, fn, opts) => {
    if (type === 'deviceorientationabsolute' || type === 'deviceorientation') window.__ori.push(fn);
    else add(type, fn, opts);
  };
  const rm = window.removeEventListener.bind(window);
  window.removeEventListener = (type, fn, opts) => {
    if (type === 'deviceorientationabsolute' || type === 'deviceorientation') window.__ori = window.__ori.filter((f) => f !== fn);
    else rm(type, fn, opts);
  };
  if (!('ondeviceorientationabsolute' in window)) window.ondeviceorientationabsolute = null;
  window.__emitOri = (heading) => {
    const e = { alpha: (360 - heading) % 360, beta: 0, gamma: 0, absolute: true };
    for (const f of window.__ori) f(e);
  };
});
const requests = [];
ctx.on('request', (r) => requests.push(r.url()));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const results = [];
async function step(name, fn) {
  try {
    const note = await fn();
    results.push({ name, ok: true, note: note ?? '' });
  } catch (e) {
    results.push({ name, ok: false, note: String(e.message ?? e).split('\n')[0] });
    await page.screenshot({ path: join(out, `walkthrough-FAIL-${results.length}.png`) }).catch(() => {});
  }
  process.stdout.write(results.at(-1).ok ? '.' : 'F');
}
const shot = (n) => page.screenshot({ path: join(out, `walkthrough-${n}.png`) });
// Spaces in the search text also match the non-breaking spaces the app puts between numbers and units.
const loose = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s\u00A0]'));
const see = (text, timeout = 5000) => page.getByText(loose(text)).first().waitFor({ timeout });
const setPos = (x, y, acc = 6) => ctx.setGeolocation({ ...at(x, y), accuracy: acc });
const ori = (h) => page.evaluate((v) => window.__emitOri(v), h);
const wait = (ms) => page.waitForTimeout(ms);
async function download(click) {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  return { name: dl.suggestedFilename(), text: readFileSync(await dl.path(), 'utf8') };
}
const idbSpots = () =>
  page.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open('back-to-car');
        r.onsuccess = () => {
          const q = r.result.transaction('spots').objectStore('spots').getAll();
          q.onsuccess = () => {
            res(q.result);
            r.result.close();
          };
        };
      }),
  );

await step('First open: Park screen (R1)', async () => {
  await page.goto(`${base}#/`);
  await see('I parked here');
  await see('Saves where you are now');
  await shot('01-park');
});
await step('Service worker installed (offline after the first visit)', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  return 'ready';
});
await step('I parked here → Saving → "hold still", then Car saved by itself after at least 10 s at ±6 m (R6–R8, rev 3)', async () => {
  const t0 = Date.now();
  await page.getByRole('button', { name: 'I parked here' }).click();
  for (let i = 0; i < 6; i++) {
    await setPos(i % 2 ? 0.4 : 0, 0, 6);
    await wait(800);
  }
  await see('hold still');
  if (await page.getByText('Car saved').count()) throw new Error('stopped before 10 s');
  for (let i = 0; i < 8 && !(await page.getByText('Car saved').count()); i++) {
    await setPos(i % 2 ? 0.4 : 0, 0, 6);
    await wait(800);
  }
  await see('Car saved', 8000);
  const took = (Date.now() - t0) / 1000;
  if (took < 10) throw new Error(`saved after ${took} s`);
  await shot('02-car-saved');
  const spots = await idbSpots();
  if (spots.length !== 1 || spots[0].status !== 'active') throw new Error('no active spot in IndexedDB');
  return `IndexedDB: 1 active spot, ±${spots[0].accuracyM} m, after ${took.toFixed(1)} s`;
});
await step('Meter 1 h → countdown and Add to calendar → calendar file (R32, R34)', async () => {
  await page.getByRole('button', { name: '1 h', exact: true }).click();
  await see('Parking: 1');
  const f = await download(() => page.getByRole('button', { name: 'Add to calendar' }).click());
  if (!/^parking-time_\d{4}\.ics$/.test(f.name)) throw new Error(`file name ${f.name}`);
  if (!f.text.includes('BEGIN:VCALENDAR') || !f.text.includes('TRIGGER:-PT10M') || /GEO|LOCATION/.test(f.text)) throw new Error('calendar file content');
  await see('Calendar file made for');
  return f.name;
});
await step('Car saved with a meter: pill opens the sheet; 2 h, then No time limit keeps the calendar note (R32, R35 rev 2)', async () => {
  await page.getByRole('button', { name: /^Parking: 1 h/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Parking time' });
  await sheet.getByRole('button', { name: '2 h', exact: true }).click();
  await sheet.getByText(loose('Your calendar may still have the reminder for')).first().waitFor({ timeout: 3000 });
  await sheet.getByRole('button', { name: 'No time limit', exact: true }).click();
  await sheet.getByText(loose('Your calendar may still have the reminder for')).first().waitFor({ timeout: 3000 });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached', timeout: 3000 });
  if (await page.getByRole('button', { name: /^Parking/ }).count()) throw new Error('pill still shown without a meter');
  await see('Your calendar may still have the reminder for');
  return 'pill → sheet → 2 h → No time limit; note kept on Car saved';
});
await step('Other: 0 minutes shows the app message; Escape closes; 1 h and Add to calendar again (R32, finding 16)', async () => {
  await page.getByRole('button', { name: 'Other', exact: true }).click();
  const dlg = page.getByRole('dialog', { name: 'Parking time' });
  await dlg.getByRole('textbox').fill('0');
  await dlg.getByRole('button', { name: 'Set' }).click();
  await dlg.getByText('Enter 1 to 1440 minutes.').waitFor({ timeout: 3000 });
  await page.keyboard.press('Escape');
  await dlg.waitFor({ state: 'detached', timeout: 3000 });
  await page.getByRole('button', { name: '1 h', exact: true }).click();
  await see('Parking: 1');
  await download(() => page.getByRole('button', { name: 'Add to calendar' }).click());
  await see('Calendar file made for');
});
await step('Guide me back → Find: arrow, distance, walking time (R16, R30)', async () => {
  await page.getByRole('button', { name: 'Guide me back' }).click();
  await setPos(-150, -185, 8);
  for (let i = 0; i < 10; i++) {
    await ori(10);
    await wait(60);
  }
  await see('240 m');
  await see('about 3 min');
  // The screen-reader label updates at most every 5 s (5.6).
  let label = '';
  for (let i = 0; i < 30 && !/^Car /.test(label); i++) {
    await ori(10);
    await wait(250);
    label = (await page.getByRole('img').first().getAttribute('aria-label')) ?? '';
  }
  if (!/^Car /.test(label)) throw new Error(`arrow label "${label}"`);
  if (!/ahead, slightly right/.test(label)) throw new Error(`expected the car ahead, slightly right: "${label}"`);
  await shot('03-find');
  return label;
});
await step('Tips stops the compass; Back to Find starts it again (A10, finding 13)', async () => {
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Tips', exact: true }).click();
  await see('Tips');
  const onTips = await page.evaluate(() => window.__ori.length);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await see('Found it');
  await wait(300);
  const back = await page.evaluate(() => window.__ori.length);
  if (onTips !== 0 || back < 1) throw new Error(`compass listeners: Tips ${onTips}, back on Find ${back}`);
  if (!page.url().endsWith('#/')) throw new Error(page.url());
  return `listeners on Tips ${onTips}, back on Find ${back}`;
});
await step('Reload during Find: opens Find again, the meter keeps its end (R1, R32)', async () => {
  await page.reload();
  await setPos(-150, -185, 8);
  await ori(10);
  await see('Found it');
  await see('Parking: ');
  return (await page.getByRole('button', { name: /^Parking/ }).getAttribute('aria-label')) ?? '';
});
await step('No compass events for 3 s → walking mode; walking gives a sentence (R19, R20)', async () => {
  await page.reload();
  await setPos(-150, -185, 8);
  await see('The compass is not working', 8000);
  for (let i = 1; i <= 4; i++) {
    await setPos(-150 + i * 7, -185 + i * 9, 5);
    await wait(700);
  }
  await see('The car is', 5000);
  await shot('04-walking');
  return (await page.getByText('The car is').first().textContent()) ?? '';
});
await step('Close view near the car: "within about N m" (R25)', async () => {
  await page.reload();
  await ori(0);
  await setPos(-6, -8, 5);
  for (let i = 0; i < 5; i++) {
    await ori(0);
    await wait(100);
  }
  await see('Your car is probably within about');
  await shot('05-close');
});
await step('Found it → toast with Undo; Undo restores the spot and Find (R31)', async () => {
  await page.getByRole('button', { name: 'Found it' }).click();
  await see('Moved to History.');
  await see('Your calendar reminder stays');
  await page.getByRole('button', { name: 'Undo' }).click();
  await see('Spot restored.');
  await see('Found it');
  await page.getByRole('button', { name: 'Found it' }).click();
  await see('I parked here');
  const spots = await idbSpots();
  return `status ${spots[0].status}, guided by ${spots[0].guidanceMode}`;
});
await step('History: the found spot, then its details (R37)', async () => {
  // Today's date as the app writes it (CONTENT 0): "Thu 17 Dec", "17 Dec 2026" (was hard-coded).
  const d = new Date();
  const short = `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
  const long = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })} ${d.getFullYear()}`;
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await see(short);
  await shot('06-history');
  await page.getByText(short).first().click();
  await see(`Parked on ${long}`);
  await see('Location');
});
let backup;
await step('Export CSV and backup JSON (R38)', async () => {
  await page.goto(`${base}#/settings`);
  const csv = await download(() => page.getByText('Export spots (CSV)').click());
  if (!/^back-to-car-data_\d{4}-\d{2}-\d{2}\.csv$/.test(csv.name) || !csv.text.startsWith('id,status,saved_at,')) throw new Error(csv.name);
  backup = await download(() => page.getByText('Export backup (JSON)').click());
  const j = JSON.parse(backup.text);
  if (j.app !== 'back-to-car' || j.spots.length !== 1) throw new Error('backup content');
  return `${csv.name}, ${backup.name}`;
});
await step('Import the backup: summary, Replace with a second confirm (R39)', async () => {
  const file = join(out, 'walkthrough-backup.json');
  writeFileSync(file, backup.text);
  await page.locator('input[type=file]').setInputFiles(file);
  await see('Spots in this backup: 1');
  await page.getByRole('button', { name: 'Replace my data' }).click();
  await see('Replace deletes all spots and settings');
  await page.getByRole('button', { name: 'Replace', exact: true }).click();
  await see('Spots imported: 1.');
});
await step('Back and overlays: Cancel on the confirm, then one Back closes Import; Back closes one layer at a time (A16, acceptance 10)', async () => {
  const file = join(out, 'walkthrough-backup.json');
  await page.locator('input[type=file]').setInputFiles(file);
  await see('Spots in this backup: 1');
  await page.getByRole('button', { name: 'Replace my data' }).click();
  await see('Replace deletes all spots and settings');
  // Only the topmost overlay can be reached: the Import dialog beneath is inert.
  const lowerInert = await page.evaluate(() => document.querySelector('[role=dialog]')?.hasAttribute('inert'));
  if (!lowerInert) throw new Error('Import dialog beneath the confirm is not inert');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await see('Spots in this backup: 1');
  // Cancel took its history entry with it, so the next Back closes Import itself.
  await page.goBack();
  await wait(300);
  if (await page.getByText(loose('Spots in this backup: 1')).count()) throw new Error('after Cancel, one Back did not close Import');
  if (!page.url().endsWith('#/settings')) throw new Error(`left Settings: ${page.url()}`);
  await page.locator('input[type=file]').setInputFiles(file);
  await see('Spots in this backup: 1');
  await page.getByRole('button', { name: 'Replace my data' }).click();
  await see('Replace deletes all spots and settings');
  await page.goBack();
  await wait(300);
  if (await page.getByText(loose('Replace deletes all spots and settings')).count()) throw new Error('confirm still open after Back');
  await see('Spots in this backup: 1');
  await page.goBack();
  await wait(300);
  if (await page.getByText(loose('Spots in this backup: 1')).count()) throw new Error('Import still open after the second Back');
  if (!page.url().endsWith('#/settings')) throw new Error(`left Settings: ${page.url()}`);
  return 'Cancel → one Back closes Import; Back: confirm, then Import; still on #/settings';
});
await step('Alarm sound: Beeps is kept after a reload; Play does not error (R33 rev 3)', async () => {
  await page.getByRole('radio', { name: 'Beeps' }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(300);
  await page.reload();
  if ((await page.getByRole('radio', { name: 'Beeps' }).getAttribute('aria-checked')) !== 'true') throw new Error('not kept');
  await page.getByRole('radio', { name: 'Chime' }).click();
  return 'Beeps kept, back to Chime';
});
await step('Colours: Dark, kept after a reload; back to System (DESIGN_SYSTEM §2)', async () => {
  await page.getByRole('radio', { name: 'Dark' }).click();
  // The setting is written first and shown after (A14), so wait for it before reloading.
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
  await page.reload();
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (theme !== 'dark') throw new Error(`data-theme ${theme}`);
  await shot('07-settings-dark');
  await page.getByRole('radio', { name: 'System' }).click();
});
await step('Offline reload: the app opens from the service worker (5.12)', async () => {
  await ctx.setOffline(true);
  await page.goto(`${base}#/`);
  await see('I parked here');
  await ctx.setOffline(false);
});
await step('Chrome reports the app as installable (5.12)', async () => {
  // Needs a normal (not incognito) profile.
  const dir = mkdtempSync(join(tmpdir(), 'btc-profile-'));
  const pctx = await launchPersistent(dir);
  const p = await pctx.newPage();
  await p.goto(`${base}#/`);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForTimeout(500);
  const cdp = await pctx.newCDPSession(p);
  const r = await cdp.send('Page.getInstallabilityErrors');
  await pctx.close();
  if (r.installabilityErrors.length) throw new Error(JSON.stringify(r.installabilityErrors));
  return 'no installability errors';
});
await step('Back from About → Settings → main, then Back leaves the app (A11, finding 7)', async () => {
  const p2 = await ctx.newPage();
  try {
    await p2.goto('about:blank');
    await p2.goto(`${base}#/`);
    await p2.getByRole('button', { name: 'Menu', exact: true }).click();
    await p2.getByRole('button', { name: 'Settings', exact: true }).click();
    await p2.getByText('About', { exact: true }).click();
    await p2.waitForURL(/#\/about$/);
    await p2.getByRole('button', { name: 'Back', exact: true }).click();
    await p2.waitForURL(/#\/settings$/);
    await p2.getByRole('button', { name: 'Back', exact: true }).click();
    await p2.waitForURL(/#\/$/);
    await p2.goBack();
    await p2.waitForTimeout(300);
    if (p2.url() !== 'about:blank') throw new Error(`one more Back went to ${p2.url()}`);
    return 'About → Settings → main → left the app';
  } finally {
    await p2.close();
  }
});
await step('Reset after its confirm: no spots, default settings (R40)', async () => {
  await page.goto(`${base}#/settings`);
  await page.getByText('Reset', { exact: true }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await see('Everything deleted.');
  const spots = await idbSpots();
  if (spots.length) throw new Error(`${spots.length} spots left`);
});
await step('No request to another site during the whole walk-through (5.12)', async () => {
  const other = requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'));
  if (other.length) throw new Error(other.join(', '));
  return `${requests.length} requests, all to ${origin}`;
});
await step('No page errors or console errors', async () => {
  if (errors.length) throw new Error(errors.join(' | '));
});

await browser.close();
await new Promise((r) => server.httpServer.close(r));
const lines = results.map((r) => `| ${r.ok ? 'pass' : '**FAIL**'} | ${r.name} | ${r.note.replace(/\|/g, '/')} |`);
const md = `| Result | Step | Note |\n|---|---|---|\n${lines.join('\n')}\n`;
writeFileSync(join(out, 'walkthrough.md'), md);
console.log('\n' + md);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
