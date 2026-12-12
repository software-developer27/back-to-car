// Service worker registration (R45): a new version waits for the next cold start, or Reload now
// in Settings. Never reloads by itself, so Find is never interrupted.
import { registerSW } from 'virtual:pwa-register';
import type { AppRuntime } from './runtime';

export function setupPwa(rt: AppRuntime): void {
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      rt.updateReady = () => void update(true); // Settings shows settings.update with Reload now
    },
    onOfflineReady() {
      rt.offlineReady = true;
      rt.showToast({ key: 'settings.offlineReady' }, 4000);
    },
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    rt.installPrompt = e as unknown as { prompt(): Promise<void> };
  });
  window.addEventListener('appinstalled', () => {
    rt.installPrompt = null;
  });
}
