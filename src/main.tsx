import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/index.css';
import { App } from './ui/App';
import { AppRuntime } from './state/runtime';
import { RuntimeProvider, STORE_BUILD } from './state/context';
import { IdbStore } from './storage/store';
import { RealSensors } from './sensors/real';
import { declinationAt, wmmOutdated } from './data/wmmModel';
import { WebAudioTones } from './state/alarm';
import { browserPush, pushConfigFromEnv } from './state/push';
import { isMainRoute } from './ui/routes';

async function boot() {
  const params = new URLSearchParams(location.search);
  let rt: AppRuntime;
  let afterStart: (() => void) | null = null;
  let previewUi: React.ReactNode = null;

  // Preview mode (?mode=preview&preset=<name>): simulated sensors, in-memory storage, fixed clock.
  // Not in a store build (R43): this branch is removed at build time.
  if (!STORE_BUILD && params.get('mode') === 'preview') {
    const p = await import('./preview/boot');
    const made = p.createPreview(params.get('preset') ?? 'park');
    rt = made.rt;
    afterStart = made.afterStart;
    previewUi = made.ui;
  } else {
    // Revision 3: meter alarm sounds; the closed-app alarm only when the build names a push server.
    const push = import.meta.env.PROD ? pushConfigFromEnv(import.meta.env) : null;
    rt = new AppRuntime(new IdbStore(), new RealSensors(), { now: () => Date.now() }, {
      declination: declinationAt,
      wmmOutdated,
      storeBuild: STORE_BUILD,
      tones: new WebAudioTones(),
      push: push ? browserPush(push) : null,
      onMain: isMainRoute(location.hash), // G10: opened on Settings or History, no sensor starts
    });
  }

  document.addEventListener('visibilitychange', () => rt.visibility(document.visibilityState === 'visible'));
  window.addEventListener('pagehide', () => rt.flushPush()); // G1: closing the page without hiding it first

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RuntimeProvider rt={rt}>
        <App />
        {previewUi}
      </RuntimeProvider>
    </StrictMode>,
  );
  await rt.start();
  afterStart?.();
  if (import.meta.env.PROD && !afterStart) {
    const { setupPwa } = await import('./state/pwa');
    setupPwa(rt);
  }
}

void boot();
