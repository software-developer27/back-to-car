// Revision 4: shows the review's interface findings 6, 9 and 10 in Chrome on the production build.
// Works on 2.0.0 and later (button names of both), so the same checks ran before and after the fix.
//   npm run build && node scripts/repro-review4.mjs
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await preview({ root, preview: { port: 4185, strictPort: false, open: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const browser = await launchBrowser();
let shows = 0;
const note = (finding, bad, detail) => {
  if (bad) shows++;
  console.log(`${bad ? 'SHOWS  ' : 'absent '} finding ${finding}: ${detail}`);
};
const open = async (query, opts = {}, init) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, timezoneId: 'Europe/Ljubljana', ...opts });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  await p.goto(base + query);
  await p.waitForTimeout(1200);
  return { ctx, p };
};

// 6: a toast covers the test panel instead of sitting above the buttons
for (const preset of ['find-meter-soon', 'found-undo']) {
  const { ctx, p } = await open(`?mode=preview&preset=${preset}&noslider&panel#/`);
  const r = await p.evaluate(() => {
    const toast = document.querySelector('.bg-ink.shadow-lg')?.getBoundingClientRect();
    const panel = document.querySelector('section.font-mono').getBoundingClientRect();
    const footer = document.querySelector('footer')?.getBoundingClientRect();
    return { toast: toast?.bottom, panel: panel.top, footer: footer?.top };
  });
  const limit = r.footer ?? r.panel;
  note(6, !(r.toast <= limit), `${preset} with the test panel: toast ends at ${Math.round(r.toast)} px, ${r.footer ? 'buttons' : 'panel'} start at ${Math.round(limit)} px`);
  await ctx.close();
}

// 9: the Other dialog over the sheet
{
  const { ctx, p } = await open('?mode=preview&preset=saved-meter&noslider#/');
  await p.getByRole('button', { name: /^(Parking meter: |Parking: )/ }).click();
  await p.waitForTimeout(200);
  const other = p.getByRole('button', { name: 'Other', exact: true });
  await other.last().click();
  await p.waitForTimeout(200);
  const inert = await p.evaluate(() => !!document.querySelector('div[role=dialog]')?.hasAttribute('inert'));
  note(9, !inert, `the sheet under the Other dialog is inert: ${inert}`);
  await p.locator('form[role=dialog] input').fill('0');
  await p.getByRole('button', { name: 'Set', exact: true }).click();
  await p.locator('form[role=dialog]').getByRole('button', { name: 'Cancel' }).click();
  await p.waitForTimeout(300);
  const sheetBack = await p.evaluate(() => !document.querySelector('div[role=dialog]')?.hasAttribute('inert') && document.activeElement?.textContent === 'Other');
  await other.last().click();
  await p.waitForTimeout(200);
  const value = await p.locator('form[role=dialog] input').inputValue();
  const error = await p.locator('#meter-other-error').count();
  note(9, value !== '' || error > 0, `opened again after an error and Cancel: field "${value}", old message shown ${error > 0}`);
  note(9, !sheetBack, `after Cancel the sheet works again and has the focus back: ${sheetBack}`);
  await ctx.close();
}

// 10a: the circle near the car stays blue while the view is grey
{
  const { ctx, p } = await open('?mode=preview&preset=close-north-up&noslider#/');
  const r = await p.evaluate(() => {
    const c = document.querySelector('svg g g circle');
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim();
    const probe = document.createElement('i');
    probe.style.color = v;
    document.body.append(probe);
    return { fill: getComputedStyle(c).fill, blue: getComputedStyle(probe).color };
  });
  note(10, r.fill === r.blue, `grey view near the car: circle fill ${r.fill}, the blue is ${r.blue}`);
  await ctx.close();
}

// 10b: opened on Settings with a saved spot, the compass and GPS start for a moment
{
  const track = () => {
    window.__starts = [];
    const add = window.addEventListener.bind(window);
    window.addEventListener = (t, f, o) => {
      if (String(t).startsWith('deviceorientation')) window.__starts.push('compass');
      add(t, f, o);
    };
    const watch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
    navigator.geolocation.watchPosition = (...a) => (window.__starts.push('gps'), watch(...a));
  };
  const { ctx, p } = await open('#/', { permissions: ['geolocation'], geolocation: { latitude: 46.0514, longitude: 14.506, accuracy: 6 } }, track);
  await p.getByRole('button', { name: /^(Park here|I parked here)$/ }).click();
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Done' }).click();
  await p.goto('about:blank');
  await p.goto(`${base}#/settings`);
  await p.waitForTimeout(1000);
  const onSettings = await p.evaluate(() => [...window.__starts]);
  await p.getByRole('button', { name: 'Back', exact: true }).click();
  await p.waitForTimeout(500);
  const onFind = await p.evaluate(() => [...window.__starts]);
  note(10, onSettings.length > 0, `opened on Settings: started ${onSettings.join(', ') || 'nothing'}; after Back: ${onFind.join(', ') || 'nothing'}`);
  await ctx.close();
}

await browser.close();
await new Promise((r) => server.httpServer.close(r));
process.exitCode = shows ? 1 : 0;
