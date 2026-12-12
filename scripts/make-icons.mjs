// Draws the app icons as PNG from one SVG design (PROTOCOL_SPEC 7) with Playwright's Chromium.
// Run once after changing the design: `npm run icons`. The PNGs are committed, so a normal
// build needs no image library (simpler on Windows).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const ARROW = 'M0 -84 L48 -20 L18 -20 L18 66 L-18 66 L-18 -20 L-48 -20 Z';
const any = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#FAF8F4"/>
  <g transform="translate(256 262) rotate(45) scale(2.05)"><path d="${ARROW}" fill="#1E7FA6" stroke="#FAF8F4" stroke-width="4" stroke-linejoin="round"/></g>
</svg>`;
// Maskable: the arrow inside the central 80% safe zone, full-bleed accent-soft background.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#D2E2E6"/>
  <g transform="translate(256 262) rotate(45) scale(1.45)"><path d="${ARROW}" fill="#1E7FA6" stroke="#D2E2E6" stroke-width="4" stroke-linejoin="round"/></g>
</svg>`;

const browser = await launchBrowser();
const page = await browser.newPage();
async function render(svg, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  writeFileSync(join(out, file), png);
  console.log('wrote', file);
}
await render(any, 192, 'icon-192.png');
await render(any, 512, 'icon-512.png');
await render(maskable, 512, 'icon-512-maskable.png');
await browser.close();
