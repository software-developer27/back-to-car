import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strings } from './src/data/content';
import { pushConfigFromEnv } from './src/state/pushConfig';

// Content Security Policy (PROTOCOL_SPEC 5.12): only in production builds, because the dev
// server needs inline scripts for hot reload. scripts/check-dist.mjs checks the built page.
// Revision 3 (R46): a build with a push server may also connect to that one origin, nothing else.
export const cspFor = (pushOrigin: string | null) =>
  `default-src 'self'; connect-src 'self'${pushOrigin ? ` ${pushOrigin}` : ''}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; ` +
  "script-src 'self'; object-src 'none'; base-uri 'self'";
export const CSP = cspFor(null);

function csp(pushOrigin: string | null): Plugin {
  return {
    name: 'back-to-car-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${cspFor(pushOrigin)}" />`);
    },
  };
}

/** licences.txt with the licence notices of the libraries in the bundle (About → Open-source licences). */
function licences(): Plugin {
  return {
    name: 'back-to-car-licences',
    apply: 'build',
    generateBundle() {
      const root = path.dirname(fileURLToPath(import.meta.url));
      const seen = new Set<string>();
      const parts: string[] = [];
      const visit = (name: string) => {
        if (seen.has(name)) return;
        seen.add(name);
        const dir = path.join(root, 'node_modules', name);
        if (!fs.existsSync(path.join(dir, 'package.json'))) return;
        const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
        const file = fs.readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
        const text = file ? fs.readFileSync(path.join(dir, file), 'utf8').trim() : `License: ${pkg.license ?? 'see package'}`;
        parts.push(`${pkg.name} ${pkg.version}\n${'-'.repeat(40)}\n${text}\n`);
        for (const dep of Object.keys(pkg.dependencies ?? {})) visit(dep);
      };
      const app = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
      for (const dep of [...Object.keys(app.dependencies), 'workbox-window']) visit(dep);
      parts.sort();
      this.emitFile({
        type: 'asset',
        fileName: 'licences.txt',
        source:
          'Back to Car uses these open-source libraries. Their licence notices follow.\n' +
          'Magnetic model: World Magnetic Model 2025 (NOAA NCEI and BGS), public domain, U.S. Government material not subject to copyright (17 U.S.C. 403).\n\n' +
          parts.join('\n'),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const store = mode === 'store';
  const push = pushConfigFromEnv(loadEnv(mode, process.cwd(), 'VITE_'));
  const pushOrigin = push ? new URL(push.url).origin : null;
  return {
    base: './',
    build: {
      outDir: store ? 'dist-store' : 'dist',
      target: 'es2022',
      sourcemap: false,
      // Keep the inline-asset limit off so nothing ends up as an inline script.
      assetsInlineLimit: 0,
    },
    plugins: [
      react(),
      csp(pushOrigin),
      licences(),
      VitePWA({
        registerType: 'prompt', // R45: a new version waits; never reloads by itself
        injectRegister: null, // registered in src/state/pwa.ts (no inline script, CSP-safe)
        includeAssets: ['favicon.svg', 'theme-init.js', 'push-sw.js', 'icons/*.png'],
        manifest: {
          id: './',
          name: strings['manifest.name'],
          short_name: strings['manifest.shortName'],
          description: strings['manifest.description'],
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FAF8F4',
          theme_color: '#1E7FA6',
          lang: 'en',
          categories: ['navigation', 'utilities'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          screenshots: [
            { src: 'screenshots/park.png', sizes: '1080x2340', type: 'image/png', form_factor: 'narrow', label: strings['manifest.shot.park'] },
            { src: 'screenshots/find.png', sizes: '1080x2340', type: 'image/png', form_factor: 'narrow', label: strings['manifest.shot.find'] },
            { src: 'screenshots/close.png', sizes: '1080x2340', type: 'image/png', form_factor: 'narrow', label: strings['manifest.shot.close'] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,txt,webmanifest}'],
          globIgnores: ['screenshots/**'],
          navigateFallback: 'index.html',
          runtimeCaching: [], // no runtime caching of other sites
          cleanupOutdatedCaches: true,
          // Revision 3 (R46): shows the closed-app meter alarm; makes no network requests.
          importScripts: ['push-sw.js'],
        },
        devOptions: { enabled: false },
      }),
    ],
  };
});
