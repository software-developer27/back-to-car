// Reproduces the review's interface findings (6, 7, 10, 13, 16) in Chrome on the production
// build, as REVIEW_TRIAGE asks before fixing them. Each line says whether the problem shows.
//   npm run build && node scripts/repro-review.mjs
import { preview } from 'vite';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await preview({ root, preview: { port: 4183, strictPort: false, open: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const browser = await launchBrowser();
const out = [];
const note = (finding, shows, detail) => out.push(`${shows ? 'SHOWS  ' : 'absent '} finding ${finding}: ${detail}`);

async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, timezoneId: 'Europe/Ljubljana', ...opts });
  await ctx.addInitScript(() => {
    const add = window.addEventListener.bind(window);
    window.__ori = [];
    window.addEventListener = (type, fn, o) => {
      if (type === 'deviceorientationabsolute' || type === 'deviceorientation') window.__ori.push(fn);
      else add(type, fn, o);
    };
    const rm = window.removeEventListener.bind(window);
    window.removeEventListener = (type, fn, o) => {
      if (type === 'deviceorientationabsolute' || type === 'deviceorientation') window.__ori = window.__ori.filter((f) => f !== fn);
      else rm(type, fn, o);
    };
  });
  return { ctx, p: await ctx.newPage() };
}
const text = (p, s) => p.getByText(s, { exact: false }).first().isVisible().catch(() => false);

// 6: a set meter cannot be changed on Car saved
{
  const { ctx, p } = await page();
  await p.goto(`${base}?mode=preview&preset=saved-meter&noslider#/`);
  await p.waitForTimeout(1200);
  const pill = await p.getByRole('button', { name: /^Parking/ }).count();
  const chips = await p.getByRole('button', { name: '2 h', exact: true }).count();
  note(6, pill === 0 && chips === 0, `Car saved with a meter: meter pill ${pill}, chips ${chips}`);
  await ctx.close();
}

// 7: stacked overlays both close on one Back
{
  const { ctx, p } = await page();
  await p.goto(`${base}?mode=preview&preset=settings&noslider#/settings`);
  await p.waitForTimeout(800);
  const file = join(root, 'shots', 'repro-backup.json');
  writeFileSync(file, JSON.stringify({ app: 'back-to-car', schemaVersion: 1, exportedAt: '2026-12-12T10:00:00+01:00', spots: [], settings: {} }));
  await p.locator('input[type=file]').setInputFiles(file);
  await p.getByRole('button', { name: 'Replace my data' }).click();
  await p.getByRole('button', { name: 'Replace', exact: true }).waitFor();
  await p.goBack();
  await p.waitForTimeout(300);
  const importOpen = await text(p, 'Spots in this backup');
  const confirmOpen = await text(p, 'Replace deletes');
  note(7, !importOpen && !confirmOpen, `one Back with Import + confirm open → Import dialog open: ${importOpen}, confirm open: ${confirmOpen}`);
  await ctx.close();
}

// 10: Park at 200 % text and with the test panel: overlap or cut-off
{
  const { ctx, p } = await page();
  await p.goto(`${base}?mode=preview&preset=park-location-refused&noslider#/`);
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('body, body *')];
    const sizes = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
    els.forEach((e, i) => e.style.setProperty('font-size', `${sizes[i] * 2}px`));
  });
  await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim().includes('I parked here'));
    const banner = document.querySelector('[role=alert]');
    const line = [...document.querySelectorAll('p')].find((x) => x.textContent?.includes('Saves where'));
    const b = btn?.getBoundingClientRect();
    const a = banner?.getBoundingClientRect();
    // Below the fold is fine when the screen scrolls; cut off means it can't be scrolled into view.
    line?.scrollIntoView({ block: 'end' });
    const l = line?.getBoundingClientRect();
    return { overlap: !!(a && b && a.bottom > b.top), cut: !!(l && l.bottom > window.innerHeight + 1) };
  });
  note(10, r.overlap || r.cut, `Park at 200 % with a banner: banner covers the button ${r.overlap}, line cut off ${r.cut}`);
  await ctx.close();
}

// 13: sensors keep running on Tips
{
  const { ctx, p } = await page({ permissions: ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer'], geolocation: { latitude: 46.0514, longitude: 14.506, accuracy: 6 } });
  await p.goto(`${base}#/`);
  await p.getByRole('button', { name: 'I parked here' }).click();
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Done' }).click();
  await p.getByRole('button', { name: 'Guide me back' }).click();
  await p.waitForTimeout(500);
  const onFind = await p.evaluate(() => window.__ori.length);
  await p.goto(`${base}#/tips`);
  await p.waitForTimeout(500);
  const onTips = await p.evaluate(() => window.__ori.length);
  note(13, onTips > 0, `compass listeners on Find ${onFind}, after opening Tips ${onTips}`);
  await ctx.close();
}

// 16: Escape, focus, native validation
{
  const { ctx, p } = await page();
  await p.goto(`${base}?mode=preview&preset=saved&noslider#/`);
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Other', exact: true }).click();
  const focusInside = await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));
  await p.locator('[role=dialog] input').fill('0');
  await p.getByRole('button', { name: 'Set', exact: true }).click();
  await p.waitForTimeout(200);
  const appError = await text(p, 'Enter 1 to 1440 minutes.');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  const stillOpen = await p.locator('[role=dialog]').count();
  const radioLabel = await p.evaluate(() => [...document.querySelectorAll('[role=radiogroup]')].every((g) => g.getAttribute('aria-label')));
  note('16', !appError || stillOpen > 0 || !focusInside, `Other dialog: focus inside ${focusInside}; app error for 0 shown ${appError} (browser validation otherwise); Escape closes ${stillOpen === 0}; radiogroups labelled ${radioLabel}`);
  await ctx.close();
}

// idea 3: the Close view's scale matches the drawn rim (car drawn at d × rim ÷ n, with n the rim label)
{
  const { ctx, p } = await page();
  await p.goto(`${base}?mode=preview&preset=close&panel&noslider#/`);
  await p.waitForTimeout(1000);
  const r = await p.evaluate(() => {
    const svg = document.querySelector('svg[viewBox="-100 -100 200 200"]');
    const g = svg?.querySelector('g[transform^="translate"]');
    const m = g?.getAttribute('transform')?.match(/translate\(([-\d.]+) ([-\d.]+)\)/);
    const rimLabel = [...(svg?.querySelectorAll('text') ?? [])].map((x) => x.textContent ?? '').find((x) => /m$/.test(x.trim())) ?? '';
    const n = parseFloat(rimLabel.replace(/[^\d.]/g, ''));
    const dt = [...document.querySelectorAll('dt')].find((x) => x.textContent === 'dist');
    const d = parseFloat(dt?.nextElementSibling?.textContent ?? 'NaN');
    const drawn = m ? (Math.hypot(+m[1], +m[2]) / 96) * n : NaN;
    return { n, d, drawn };
  });
  note('idea 3', !(Math.abs(r.drawn - r.d) <= 0.3), `Close view scale: car drawn at ${r.drawn.toFixed(2)} m on a ${r.n} m rim, distance ${r.d} m`);
  await ctx.close();
}

await browser.close();
await new Promise((r) => server.httpServer.close(r));
console.log(out.join('\n'));
