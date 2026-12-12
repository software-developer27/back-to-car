// Optional browser check (ENGINE_PATTERNS §1, acceptance 29): screenshots of every preview preset
// at 375 px in light and dark, plus 200 % text, using the production build (so the CSP is in force).
// Reports console errors, CSP violations, horizontal clipping and vertical overflow (5.13 revision 2:
// inside a container that does not scroll, no element may be taller than its box), at 200 % text
// and with the test panel open.
//   npm run build && npm run shots              all presets → shots/
//   npm run shots -- park find-compass          only these
//   npm run shots -- --install                  also the three install screenshots → public/screenshots/
import { preview } from 'vite';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const install = args.includes('--install');
const big = !args.includes('--no-200');
const names = args.filter((a) => !a.startsWith('--'));

const presetsFile = readFileSync(join(root, 'src/preview/presets.ts'), 'utf8');
const presetsSrc = presetsFile.slice(presetsFile.indexOf('export const PRESETS'), presetsFile.indexOf('export const defaultSim'));
const all = [...presetsSrc.matchAll(/^\s{2}'?([a-z0-9-]+)'?: \{/gm)].map((m) => m[1]).filter((n) => n !== 'route');
const routes = Object.fromEntries([...presetsSrc.matchAll(/^\s{2}'?([a-z0-9-]+)'?: \{[^\n]*route: '([^']+)'/gm)].map((m) => [m[1], m[2]]));
const list = names.length ? names : all;

const outDir = join(root, 'shots');
mkdirSync(outDir, { recursive: true });

const server = await preview({ root, preview: { port: 4179, strictPort: false, open: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const browser = await launchBrowser();
const problems = [];

async function shoot(preset, scheme, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport ?? { width: 375, height: 812 },
    deviceScaleFactor: opts.dpr ?? 2,
    colorScheme: scheme,
    timezoneId: 'Europe/Ljubljana',
    locale: 'en-GB',
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`));
  });
  const route = routes[preset] ?? '/';
  await page.goto(`${base}?mode=preview&preset=${preset}&noslider${opts.panel ? '&panel' : ''}${opts.nobadge ? '&nobadge' : ''}#${route}`);
  await page.waitForTimeout(opts.wait ?? 1400);
  if (opts.textScale) {
    // Like Android's text scaling: every element's computed font size times the factor (px sizes too).
    await page.evaluate((k) => {
      const els = [...document.querySelectorAll('body, body *')];
      const sizes = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
      els.forEach((e, i) => e.style.setProperty('font-size', `${sizes[i] * k}px`));
    }, opts.textScale);
    await page.waitForTimeout(300);
  }
  const tag = `${preset} ${scheme}${opts.textScale ? ' 200%' : ''}${opts.panel ? ' +panel' : ''}`;
  const clip = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (clip) problems.push(`${tag}: content wider than the screen`);
  const overflow = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (!(el instanceof HTMLElement)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' || cs.display === 'contents' || cs.display === 'none') continue;
      if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') continue; // scrolls: fine
      if (el.classList.contains('sr-only')) continue; // visually hidden on purpose (screen readers)
      if (el.clientHeight === 0) continue;
      const wide = cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1;
      if (wide && !(el instanceof HTMLInputElement)) {
        out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')} is wider than its box (${el.scrollWidth} > ${el.clientWidth})`);
        continue;
      }
      if (el.scrollHeight > el.clientHeight + 1) {
        const id = el.tagName.toLowerCase() + (el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 3).join('.') : '');
        out.push(`${id} (${el.scrollHeight} > ${el.clientHeight})`);
      }
    }
    return out.slice(0, 3);
  });
  for (const o of overflow) problems.push(`${tag}: overflow: ${o}`);
  const png = await page.screenshot({ fullPage: false });
  for (const e of errors) problems.push(`${preset} ${scheme}: ${e}`);
  await ctx.close();
  return png;
}

for (const p of list) {
  for (const scheme of ['light', 'dark']) {
    writeFileSync(join(outDir, `${p}-${scheme}.png`), await shoot(p, scheme));
  }
  if (big) {
    writeFileSync(join(outDir, `${p}-light-200.png`), await shoot(p, 'light', { textScale: 2 }));
    if (!routes[p]) writeFileSync(join(outDir, `${p}-light-200-panel.png`), await shoot(p, 'light', { textScale: 2, panel: true }));
  }
  process.stdout.write('.');
}
console.log(`\n${list.length} presets → shots/ (light, dark, 200 % text, and 200 % text with the test panel on main states)`);

if (install) {
  const dir = join(root, 'public', 'screenshots');
  mkdirSync(dir, { recursive: true });
  for (const [preset, file] of [['park', 'park'], ['find-compass', 'find'], ['close', 'close']]) {
    writeFileSync(join(dir, `${file}.png`), await shoot(preset, 'light', { viewport: { width: 360, height: 780 }, dpr: 3, nobadge: true }));
  }
  console.log('install screenshots → public/screenshots/');
}

await browser.close();
await new Promise((r) => server.httpServer.close(r));
if (problems.length) {
  console.log('\nProblems:\n' + problems.map((p) => '  ' + p).join('\n'));
  process.exitCode = 1;
} else console.log('No console errors, CSP violations or clipping.');
