import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/index.css';
import { App } from './ui/App';
import { AppRuntime } from './state/runtime';
import { RuntimeProvider, STORE_BUILD } from './state/context';
import { IdbStore } from './storage/store';
import { RealSensors } from './sensors/real';
import { declinationAt, wmmOutdated } from './data/wmmModel';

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
    rt = new AppRuntime(new IdbStore(), new RealSensors(), { now: () => Date.now() }, { declination: declinationAt, wmmOutdated, storeBuild: STORE_BUILD });
  }

  document.addEventListener('visibilitychange', () => rt.visibility(document.visibilityState === 'visible'));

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
