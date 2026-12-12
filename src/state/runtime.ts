// Wires the pure engine to storage, sensors, timers and the page (ENGINE_PATTERNS §2: src/state).
import { SessionEngine, type Effect, type EngineEvent } from '../engine/session';
import type { BannerId } from '../engine/banners';
import type { Settings, Spot } from '../engine/types';
import { defaultSettings } from '../engine/types';
import { checkBackup, makeBackup, mergeSpots, enforceOneActive, type Backup } from '../engine/backup';
import { spotsToCsv, csvFileName, backupFileName, rawFileName } from '../engine/csv';
import { isoLocal, parseIso } from '../engine/format';
import type { StringKey, Vars } from '../data/content';
import { RecoveryNeeded, mirrorColours, type Store } from '../storage/store';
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

export class AppRuntime {
  readonly engine: SessionEngine;
  phase: Phase = 'loading';
  spots: Spot[] = [];
  settings: Settings = defaultSettings(isoLocal(Date.now()));
  toast: Toast | null = null;
  announcement = '';
  persisted: boolean | null = null;
  recoveryRaw: unknown = null;
  updateReady: (() => void) | null = null;
  offlineReady = false;
  installPrompt: { prompt(): Promise<void> } | null = null;
  private version = 0;
  private listeners = new Set<() => void>();
  private lastNotify = 0;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private deleted: { spot: Spot; until: number } | null = null;
  private toastSeq = 0;

  constructor(
    readonly store: Store,
    readonly sensors: SensorHub,
    readonly clock: Clock,
    deps: { declination: (lat: number, lon: number, now: number) => number; random?: () => number; download?: typeof downloadFile },
  ) {
    this.engine = new SessionEngine({ declination: deps.declination, random: deps.random ?? Math.random });
    this.download = deps.download ?? downloadFile;
  }
  private readonly download: typeof downloadFile;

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
  async start(): Promise<void> {
    try {
      const { spots, settings } = await this.store.load();
      const fixed = enforceOneActive(spots, isoLocal(this.clock.now()));
      this.spots = fixed.spots;
      if (fixed.demoted) await this.store.putSpots(fixed.spots.filter((s) => s.status === 'replaced'));
      this.settings = settings;
      mirrorColours(settings.colours);
    } catch (e) {
      // R42: never a loop; offer the raw copy first.
      this.phase = 'recovery';
      this.recoveryRaw = e instanceof RecoveryNeeded ? e.raw : { error: String(e) };
      this.notify();
      return;
    }
    const env = await this.sensors.env();
    this.sensors.onGeoPermission((state) => this.dispatch({ type: 'geoPermission', now: this.clock.now(), state }));
    this.sensors.onWakeReleased(() => this.dispatch({ type: 'wake', now: this.clock.now(), state: 'released' }));
    this.sensors.persisted().then((p) => {
      this.persisted = p;
      this.notify();
    });
    const active = this.spots.find((s) => s.status === 'active') ?? null;
    this.phase = 'ready';
    this.dispatch({ type: 'init', now: this.clock.now(), spot: active, env, settings: this.settings });
    this.tickTimer = setInterval(() => this.dispatch({ type: 'tick', now: this.clock.now() }), 250);
  }

  stop(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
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
  send(type: Exclude<EngineEvent['type'], 'init' | 'settings' | 'fix' | 'orientation' | 'geoError' | 'wake' | 'setMeter' | 'hideBanner' | 'visibility' | 'geoPermission'>): void {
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
        void this.sensors.requestSensorPermission();
        break;
      case 'save':
        this.upsertLocal(f.spot);
        this.store.putSpot(f.spot).catch(() => this.showToast({ key: 'error.saveFailed' }));
        break;
      case 'delete':
        this.spots = this.spots.filter((s) => s.id !== f.id);
        void this.store.deleteSpot(f.id);
        break;
      case 'download':
        this.download(f.name, f.mime, f.content);
        break;
      case 'announce':
        this.announcement = f.text;
        break;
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

  showToast(msg: { key: StringKey; vars?: Vars }, ms = 4000, action?: Toast['action']): void {
    this.toast = { id: ++this.toastSeq, msg, action, until: this.clock.now() + ms };
    this.notify();
  }
  dismissToast(): void {
    this.toast = null;
    this.notify();
  }

  undoFound(): void {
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

  // ───────── settings and data ─────────
  async updateSettings(change: (s: Settings) => Settings): Promise<void> {
    const next = change(structuredClone(this.settings));
    next.updatedAt = isoLocal(this.clock.now());
    this.settings = next;
    mirrorColours(next.colours);
    this.dispatch({ type: 'settings', now: this.clock.now(), settings: next });
    await this.store.putSettings(next);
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
    const nowIso = isoLocal(this.clock.now());
    const { spots } = enforceOneActive(b.spots, nowIso);
    await this.store.replaceAll(spots, b.settings);
    this.showToast({ key: 'import.doneReplace', vars: { n: spots.length } }, 5000);
    await this.reloadEngine(spots, b.settings);
  }

  /** R39 Merge: adds spots with new ids; known ids keep the later updatedAt; settings stay. */
  async importMerge(b: Backup): Promise<void> {
    const nowIso = isoLocal(this.clock.now());
    const m = mergeSpots(this.spots, b.spots, nowIso);
    await this.store.putSpots(m.spots);
    this.toast = {
      id: ++this.toastSeq,
      msg: { key: 'import.doneMerge', vars: { added: m.added, updated: m.updated } },
      extra: m.replacedNote ? { key: 'import.mergeReplacedNote' } : undefined,
      until: this.clock.now() + 6000,
    };
    await this.reloadEngine(m.spots, this.settings);
  }

  /** R40 Reset: deletes all spots, the active one too, and restores default settings. */
  async reset(): Promise<void> {
    await this.store.reset();
    const s = defaultSettings(isoLocal(this.clock.now()));
    await this.store.putSettings(s);
    this.showToast({ key: 'reset.done' });
    await this.reloadEngine([], s);
  }

  private async reloadEngine(spots: Spot[], settings: Settings): Promise<void> {
    this.spots = spots;
    this.settings = settings;
    const env = await this.sensors.env();
    const active = spots.find((s) => s.status === 'active') ?? null;
    this.dispatch({ type: 'init', now: this.clock.now(), spot: active, env, settings });
  }

  /** R37: delete a History entry (not the current spot), with Undo for 10 s. */
  async deleteHistory(id: string): Promise<void> {
    const s = this.spots.find((x) => x.id === id);
    if (!s || s.status === 'active') return;
    this.spots = this.spots.filter((x) => x.id !== id);
    await this.store.deleteSpot(id);
    this.deleted = { spot: s, until: this.clock.now() + 10000 };
    this.showToast({ key: 'history.deleted' }, 10000, 'undoDelete');
  }
  async undoDelete(): Promise<void> {
    if (!this.deleted || this.clock.now() > this.deleted.until) return;
    const s = this.deleted.spot;
    this.deleted = null;
    await this.store.putSpot(s);
    this.upsertLocal(s);
    this.dismissToast();
  }

  // ───────── recovery (R42) ─────────
  downloadRaw(): void {
    this.download(rawFileName(this.clock.now()), 'application/json', JSON.stringify(this.recoveryRaw, null, 2));
  }
  async recoveryReset(): Promise<void> {
    await this.store.reset();
    this.phase = 'loading';
    this.recoveryRaw = null;
    await this.start();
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
