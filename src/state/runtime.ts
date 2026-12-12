// Wires the pure engine to storage, sensors, timers and the page (ENGINE_PATTERNS §2: src/state).
import { SessionEngine, type Effect, type EngineEvent } from '../engine/session';
import type { BannerId } from '../engine/banners';
import type { Settings, Spot } from '../engine/types';
import { defaultSettings } from '../engine/types';
import { checkBackup, makeBackup, mergeSpots, enforceOneActive, type Backup } from '../engine/backup';
import { spotsToCsv, csvFileName, backupFileName, rawFileName } from '../engine/csv';
import { isoLocal, parseIso } from '../engine/format';
import type { StringKey, Vars } from '../data/content';
import { MemoryStore, RecoveryNeeded, mirrorColours, type Store } from '../storage/store';
import type { Clock, SensorHub } from '../sensors/types';
import { downloadFile } from './download';

export interface Toast {
  id: number;
  msg: { key: StringKey; vars?: Vars };
  extra?: { key: StringKey; vars?: Vars };
  action?: 'undoFound' | 'undoDelete' | 'restored';
  until: number;
}

export type Phase = 'loading' | 'ready' | 'recovery';

export interface RuntimeDeps {
  declination: (lat: number, lon: number, now: number) => number;
  wmmOutdated?: (now: number) => boolean;
  random?: () => number;
  download?: typeof downloadFile;
  /** Store build (R43): the engine always runs with the default testing switches. */
  storeBuild?: boolean;
}

export class AppRuntime {
  readonly engine: SessionEngine;
  phase: Phase = 'loading';
  spots: Spot[] = [];
  /** The settings as stored (a store build stores testing switches but does not use them). */
  settings: Settings = defaultSettings(isoLocal(Date.now()));
  toast: Toast | null = null;
  announcement = '';
  persisted: boolean | null = null;
  recoveryRaw: unknown = null;
  /** Start again was blocked by another tab (R42). */
  recoveryBlocked = false;
  /** IndexedDB could not be opened: spots live in memory for this visit (R42). */
  memoryMode = false;
  updateReady: (() => void) | null = null;
  offlineReady = false;
  installPrompt: { prompt(): Promise<unknown> } | null = null;
  private version = 0;
  private listeners = new Set<() => void>();
  private lastNotify = 0;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private deleted: { spot: Spot; until: number } | null = null;
  private toastSeq = 0;
  private resyncing = false;
  private listening = false;
  private readonly download: typeof downloadFile;
  private readonly storeBuild: boolean;

  constructor(
    public store: Store,
    readonly sensors: SensorHub,
    readonly clock: Clock,
    deps: RuntimeDeps,
  ) {
    this.engine = new SessionEngine({ declination: deps.declination, random: deps.random ?? Math.random, wmmOutdated: deps.wmmOutdated });
    this.download = deps.download ?? downloadFile;
    this.storeBuild = !!deps.storeBuild;
  }

  /** What the engine runs with: a store build ignores stored or imported testing switches (R43). */
  private engineSettings(s: Settings): Settings {
    return this.storeBuild ? { ...s, testing: defaultSettings(s.updatedAt).testing } : s;
  }

  // ───────── subscription (useSyncExternalStore) ─────────
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };
  getVersion = () => this.version;
  private notify(force = true): void {
    const now = performance.now();
    if (!force && now - this.lastNotify < 250) return; // at most 4 times a second for sensor events
    this.lastNotify = now;
    this.version++;
    for (const l of this.listeners) l();
  }

  // ───────── start ─────────
  async start(afterReset = false): Promise<void> {
    try {
      const { spots, settings } = await this.store.load();
      const fixed = enforceOneActive(spots, isoLocal(this.clock.now()));
      this.spots = fixed.spots;
      if (fixed.demoted) await this.store.putSpots(fixed.spots.filter((s) => s.status === 'replaced'));
      this.settings = settings;
      mirrorColours(settings.colours);
    } catch (e) {
      if (e instanceof RecoveryNeeded && !afterReset) {
        // R42: the database opens but its data fails the check: offer the raw copy first.
        this.phase = 'recovery';
        this.recoveryRaw = e.raw;
        this.notify();
        return;
      }
      // R42: storage cannot open at all, or still fails after Start again: in-memory mode, never a loop.
      this.useMemory([], defaultSettings(isoLocal(this.clock.now())));
    }
    if (!this.listening) {
      this.listening = true;
      this.sensors.onGeoPermission((state) => this.dispatch({ type: 'geoPermission', now: this.clock.now(), state }));
      this.sensors.onWakeReleased(() => this.dispatch({ type: 'wake', now: this.clock.now(), state: 'released' }));
    }
    this.sensors.persisted().then((p) => {
      this.persisted = p;
      this.notify();
    });
    this.phase = 'ready';
    await this.initEngine();
    this.tickTimer ??= setInterval(() => this.dispatch({ type: 'tick', now: this.clock.now() }), 250);
  }

  private useMemory(spots: Spot[], settings: Settings): void {
    this.memoryMode = true;
    this.store = new MemoryStore(spots, settings);
    this.spots = spots;
    this.settings = settings;
  }

  private async initEngine(): Promise<void> {
    const env = { ...(await this.sensors.env()), noStorage: this.memoryMode };
    const active = this.spots.find((s) => s.status === 'active') ?? null;
    this.dispatch({ type: 'init', now: this.clock.now(), spot: active, env, settings: this.engineSettings(this.settings) });
  }

  stop(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    this.sensors.stopGps();
    this.sensors.stopCompass();
    this.sensors.releaseWake();
  }

  // ───────── engine events and effects ─────────
  dispatch(ev: EngineEvent): void {
    if (this.phase !== 'ready') return;
    const fx = this.engine.handle(ev);
    for (const f of fx) this.apply(f);
    if (this.toast && this.clock.now() > this.toast.until) this.toast = null;
    if (this.deleted && this.clock.now() > this.deleted.until) this.deleted = null;
    this.syncFoundToast();
    this.notify(ev.type !== 'orientation' && ev.type !== 'fix');
  }

  /** Shorthand for UI events. */
  send(
    type: Exclude<
      EngineEvent['type'],
      'init' | 'settings' | 'fix' | 'orientation' | 'geoError' | 'wake' | 'setMeter' | 'hideBanner' | 'visibility' | 'geoPermission' | 'sensorPermission' | 'route'
    >,
  ): void {
    this.dispatch({ type, now: this.clock.now() } as EngineEvent);
  }

  private apply(f: Effect): void {
    switch (f.type) {
      case 'gps':
        if (f.on)
          this.sensors.startGps(
            f.timeout,
            (fix) => this.dispatch({ type: 'fix', now: this.clock.now(), fix }),
            (code) => this.dispatch({ type: 'geoError', now: this.clock.now(), code }),
          );
        else this.sensors.stopGps();
        break;
      case 'compass':
        if (f.on) this.sensors.startCompass((s) => this.dispatch({ type: 'orientation', now: this.clock.now(), ...s }));
        else this.sensors.stopCompass();
        break;
      case 'wake':
        if (f.on) this.sensors.requestWake().then((state) => this.dispatch({ type: 'wake', now: this.clock.now(), state }));
        else this.sensors.releaseWake();
        break;
      case 'vibrate':
        this.sensors.vibrate(f.ms);
        break;
      case 'persist':
        // Asked inside the Park tap (R6, R41).
        this.sensors.persist().then((p) => {
          this.persisted = p;
          this.notify();
        });
        break;
      case 'requestSensorPermission':
        // The answer goes back to the engine (5.7); "unknown" (no answer without a tap) changes nothing.
        void this.sensors.requestSensorPermission().then((state) => {
          if (state === 'granted' || state === 'denied') this.dispatch({ type: 'sensorPermission', now: this.clock.now(), state });
        });
        break;
      case 'save':
        this.upsertLocal(f.spot);
        this.store.putSpot(f.spot).catch(() => void this.onWriteFailed(!!f.isNew));
        break;
      case 'delete':
        this.spots = this.spots.filter((s) => s.id !== f.id);
        this.store.deleteSpot(f.id).catch(() => void this.onWriteFailed(false));
        break;
      case 'download':
        this.download(f.name, f.mime, f.content);
        break;
      case 'announce':
        this.announcement = f.text;
        break;
      case 'toast':
        this.showToast({ key: f.key }, 5000);
        break;
    }
  }

  /**
   * 5.8: a failed write shows an error, and the screen goes back to what is stored. If the store
   * cannot even be read any more, the app goes on in memory with what it has (R42).
   */
  private async onWriteFailed(isNew: boolean): Promise<void> {
    if (this.resyncing) return;
    this.resyncing = true;
    try {
      try {
        const { spots, settings } = await this.store.load();
        this.spots = spots;
        this.settings = settings;
      } catch {
        this.useMemory(this.spots, this.settings);
      }
      this.clearUndo();
      await this.initEngine();
      this.showToast({ key: isNew ? 'error.saveFailed' : 'error.generic' }, 5000);
    } finally {
      this.resyncing = false;
    }
  }

  private upsertLocal(s: Spot): void {
    const i = this.spots.findIndex((x) => x.id === s.id);
    if (i >= 0) this.spots[i] = s;
    else this.spots.push(s);
    this.spots = [...this.spots];
  }

  private lastUndoSpotId: string | null = null;
  /** The Found it toast follows the engine's Undo window (R31). */
  private syncFoundToast(): void {
    const u = this.engine.undo;
    if (u && u.spot.id !== this.lastUndoSpotId) {
      this.lastUndoSpotId = u.spot.id;
      this.toast = {
        id: ++this.toastSeq,
        msg: { key: 'found.toast' },
        extra: u.reminderStays ? { key: 'found.reminderStays' } : undefined,
        action: 'undoFound',
        until: u.until,
      };
    }
    if (!u) {
      this.lastUndoSpotId = null;
      if (this.toast?.action === 'undoFound') this.toast = null;
    }
  }

  showToast(msg: { key: StringKey; vars?: Vars }, ms = 4000, action?: Toast['action'], extra?: Toast['extra']): void {
    this.toast = { id: ++this.toastSeq, msg, extra, action, until: this.clock.now() + ms };
    this.notify();
  }
  dismissToast(): void {
    this.toast = null;
    this.notify();
  }

  /** R39, R40 (revision 2): Reset and Import first end any open Undo and clear waiting toasts. */
  private clearUndo(): void {
    this.deleted = null;
    this.toast = null;
    this.lastUndoSpotId = null;
  }

  undoFound(): void {
    if (!this.engine.undo) return;
    this.dispatch({ type: 'undo', now: this.clock.now() });
    this.showToast({ key: 'found.restored' }, 3000);
  }

  setMeter(end: number | null): void {
    this.dispatch({ type: 'setMeter', now: this.clock.now(), end });
  }
  touch(): void {
    this.dispatch({ type: 'touch', now: this.clock.now() });
  }
  visibility(visible: boolean): void {
    this.dispatch({ type: 'visibility', now: this.clock.now(), visible });
  }
  hideBanner(id: BannerId): void {
    this.dispatch({ type: 'hideBanner', now: this.clock.now(), id });
  }
  /** The main route #/ shows or not (R17, R8). */
  setOnMain(onMain: boolean): void {
    this.dispatch({ type: 'route', now: this.clock.now(), onMain });
  }
  async install(): Promise<void> {
    const p = this.installPrompt;
    this.installPrompt = null; // the prompt can be used only once
    this.notify();
    await p?.prompt().catch(() => {});
  }

  // ───────── settings and data ─────────
  /** Writes first; the screen changes only when the write succeeded (5.8). */
  async updateSettings(change: (s: Settings) => Settings): Promise<void> {
    const next = change(structuredClone(this.settings));
    next.updatedAt = isoLocal(this.clock.now());
    try {
      await this.store.putSettings(next);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    this.settings = next;
    mirrorColours(next.colours);
    this.dispatch({ type: 'settings', now: this.clock.now(), settings: this.engineSettings(next) });
    this.notify();
  }

  async askPersist(): Promise<void> {
    this.persisted = await this.sensors.persist();
    this.notify();
  }

  exportCsv(): void {
    const now = this.clock.now();
    this.download(csvFileName(now), 'text/csv;charset=utf-8', spotsToCsv(this.spots));
    this.showToast({ key: 'settings.exported' });
  }
  exportJson(): void {
    const now = this.clock.now();
    this.download(backupFileName(now), 'application/json', makeBackup(this.spots, this.settings, isoLocal(now)));
    this.showToast({ key: 'settings.exported' });
  }

  checkImport(text: string) {
    return checkBackup(text);
  }

  /** R39 Replace: deletes all spots and settings and writes the backup's. */
  async importReplace(b: Backup): Promise<void> {
    this.clearUndo();
    const { spots } = enforceOneActive(b.spots, isoLocal(this.clock.now()));
    try {
      await this.store.replaceAll(spots, b.settings);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    await this.reloadEngine(spots, b.settings);
    this.showToast({ key: 'import.doneReplace', vars: { n: spots.length } }, 5000);
  }

  /** R39 Merge: adds spots with new ids; known ids keep the later updatedAt; settings stay. */
  async importMerge(b: Backup): Promise<void> {
    this.clearUndo();
    const m = mergeSpots(this.spots, b.spots, isoLocal(this.clock.now()));
    try {
      await this.store.putSpots(m.spots);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    await this.reloadEngine(m.spots, this.settings);
    this.showToast(
      { key: 'import.doneMerge', vars: { added: m.added, updated: m.updated } },
      6000,
      undefined,
      m.replacedNote ? { key: 'import.mergeReplacedNote' } : undefined,
    );
  }

  /** R40 Reset: deletes all spots, the active one too, and restores default settings. */
  async reset(): Promise<void> {
    this.clearUndo();
    this.dispatch({ type: 'init', now: this.clock.now(), spot: null, env: { ...(await this.sensors.env()), noStorage: this.memoryMode }, settings: this.engineSettings(this.settings) });
    const s = defaultSettings(isoLocal(this.clock.now()));
    try {
      await this.store.reset();
      await this.store.putSettings(s);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    await this.reloadEngine([], s);
    this.showToast({ key: 'reset.done' });
  }

  private async reloadEngine(spots: Spot[], settings: Settings): Promise<void> {
    this.spots = spots;
    this.settings = settings;
    mirrorColours(settings.colours);
    await this.initEngine();
  }

  /** R37: delete a History entry (not the current spot), with Undo for 10 s. The row goes only after the delete succeeded (5.8). */
  async deleteHistory(id: string): Promise<void> {
    const s = this.spots.find((x) => x.id === id);
    if (!s || s.status === 'active') return;
    try {
      await this.store.deleteSpot(id);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    this.spots = this.spots.filter((x) => x.id !== id);
    this.deleted = { spot: s, until: this.clock.now() + 10000 };
    this.showToast({ key: 'history.deleted' }, 10000, 'undoDelete');
  }
  async undoDelete(): Promise<void> {
    if (!this.deleted || this.clock.now() > this.deleted.until) return;
    const s = this.deleted.spot;
    this.deleted = null;
    try {
      await this.store.putSpot(s);
    } catch {
      this.showToast({ key: 'error.generic' });
      return;
    }
    this.upsertLocal(s);
    this.dismissToast();
  }

  // ───────── recovery (R42) ─────────
  downloadRaw(): void {
    this.download(rawFileName(this.clock.now()), 'application/json', JSON.stringify(this.recoveryRaw, null, 2));
  }
  /** Start again: close our connection, delete the database and wait. Blocked by another tab → recovery.blocked. */
  async recoveryReset(): Promise<void> {
    const r = await this.store.destroy();
    if (r === 'blocked') {
      this.recoveryBlocked = true;
      this.notify();
      return;
    }
    this.recoveryBlocked = false;
    this.phase = 'loading';
    this.recoveryRaw = null;
    this.notify();
    await this.start(true);
  }

  // ───────── helpers for screens ─────────
  activeSpot(): Spot | null {
    return this.spots.find((s) => s.status === 'active') ?? null;
  }
  historySpots(): Spot[] {
    return this.spots
      .filter((s) => s.status !== 'active')
      .sort((a, b) => (parseIso(b.savedAt) ?? 0) - (parseIso(a.savedAt) ?? 0));
  }
}
