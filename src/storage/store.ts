// The only code that touches browser storage (ENGINE_PATTERNS §2, PROTOCOL_SPEC section 6).
// IndexedDB database `back-to-car`, version 1: stores spots, settings, meta.
import { openDB, type IDBPDatabase } from 'idb';
import type { Settings, Spot } from '../engine/types';
import { defaultSettings } from '../engine/types';
import { normaliseSettings, normaliseSpot } from '../engine/backup';
import { isoLocal } from '../engine/format';

export const DB_NAME = 'back-to-car';
export const DB_VERSION = 1;
export const SCHEMA_VERSION = 1;
export const COLOURS_KEY = 'back-to-car-colours';

export interface Loaded {
  spots: Spot[];
  settings: Settings;
}

/** Thrown when the database opens but holds data that fails the check (R42): Recovery. */
export class RecoveryNeeded extends Error {
  constructor(
    message: string,
    readonly raw: unknown,
  ) {
    super(message);
  }
}

/** Thrown when IndexedDB cannot be opened at all (R42 revision 2): the app runs on in-memory storage. */
export class StorageUnavailable extends Error {}

export type DestroyResult = 'ok' | 'blocked' | 'error';

export interface Store {
  load(): Promise<Loaded>;
  putSpot(s: Spot): Promise<void>;
  deleteSpot(id: string): Promise<void>;
  putSettings(s: Settings): Promise<void>;
  replaceAll(spots: Spot[], settings: Settings): Promise<void>;
  /** Merge writes spots only; settings stay. */
  putSpots(spots: Spot[]): Promise<void>;
  reset(): Promise<void>;
  rawDump(): Promise<unknown>;
  /** Delete all and start again (R42): close our connection, delete the database and wait for the result. */
  destroy(): Promise<DestroyResult>;
  /** Small app records in the meta store (revision 3: the closed-app alarm's job). */
  getMeta(key: string): Promise<unknown>;
  putMeta(key: string, value: unknown): Promise<void>;
}

/** Mirror of the colour choice, read before the database opens (section 6). */
export function mirrorColours(c: Settings['colours'] | null): void {
  try {
    if (c === null || c === 'system') localStorage.removeItem(COLOURS_KEY);
    else localStorage.setItem(COLOURS_KEY, c);
  } catch {
    /* storage may be blocked; the theme then follows the phone */
  }
}

export class IdbStore implements Store {
  private db: IDBPDatabase | null = null;

  private async open(): Promise<IDBPDatabase> {
    if (this.db) return this.db;
    const self = this;
    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // Version 1. Later versions add their own steps here, keyed on oldVersion.
        if (oldVersion < 1) {
          const spots = db.createObjectStore('spots', { keyPath: 'id' });
          spots.createIndex('status', 'status');
          spots.createIndex('savedAt', 'savedAt');
          db.createObjectStore('settings');
          db.createObjectStore('meta');
        }
      },
      blocked() {
        /* another tab holds an old version; it will close on reload */
      },
      blocking() {
        // Another tab upgrades or deletes the database: let it.
        self.db?.close();
        self.db = null;
      },
    });
    return this.db;
  }

  async load(): Promise<Loaded> {
    let db: IDBPDatabase;
    try {
      if (typeof indexedDB === 'undefined') throw new Error('no IndexedDB');
      db = await this.open();
    } catch (e) {
      this.db = null;
      throw new StorageUnavailable(`IndexedDB cannot be opened: ${String(e)}`);
    }
    const rawSpots: unknown[] = await db.getAll('spots');
    const rawSettings: unknown = await db.get('settings', 'settings');
    const meta: unknown = await db.get('meta', 'meta');
    const spots: Spot[] = [];
    for (const r of rawSpots) {
      const s = normaliseSpot(r);
      if (!s) throw new RecoveryNeeded('a spot failed the check', { spots: rawSpots, settings: rawSettings, meta });
      spots.push(s);
    }
    const now = isoLocal(Date.now());
    const version = typeof meta === 'object' && meta !== null ? (meta as { schemaVersion?: unknown }).schemaVersion : undefined;
    const known = typeof version === 'number' && Number.isInteger(version) && version >= 1;
    if (known && version > SCHEMA_VERSION) throw new RecoveryNeeded('data from a newer version', { spots: rawSpots, settings: rawSettings, meta });
    // Missing, or damaged (revision 4, G7): written again. Every spot was checked above, so nobody
    // has to delete a good spot because of a damaged version note.
    if (!known) await db.put('meta', { schemaVersion: SCHEMA_VERSION, createdAt: now }, 'meta');
    const settings = rawSettings ? normaliseSettings(rawSettings, now) : defaultSettings(now);
    return { spots, settings };
  }

  async putSpot(s: Spot): Promise<void> {
    await (await this.open()).put('spots', s);
  }
  async getMeta(key: string): Promise<unknown> {
    return (await this.open()).get('meta', key);
  }
  async putMeta(key: string, value: unknown): Promise<void> {
    const db = await this.open();
    if (value === null || value === undefined) await db.delete('meta', key);
    else await db.put('meta', value, key);
  }
  async deleteSpot(id: string): Promise<void> {
    await (await this.open()).delete('spots', id);
  }
  async putSettings(s: Settings): Promise<void> {
    await (await this.open()).put('settings', s, 'settings');
    mirrorColours(s.colours);
  }
  async putSpots(spots: Spot[]): Promise<void> {
    const db = await this.open();
    const tx = db.transaction('spots', 'readwrite');
    for (const s of spots) await tx.store.put(s);
    await tx.done;
  }
  async replaceAll(spots: Spot[], settings: Settings): Promise<void> {
    const db = await this.open();
    const tx = db.transaction(['spots', 'settings'], 'readwrite');
    await tx.objectStore('spots').clear();
    for (const s of spots) await tx.objectStore('spots').put(s);
    await tx.objectStore('settings').put(settings, 'settings');
    await tx.done;
    mirrorColours(settings.colours);
  }
  async reset(): Promise<void> {
    try {
      const db = await this.open();
      const tx = db.transaction(['spots', 'settings', 'meta'], 'readwrite');
      await Promise.all([tx.objectStore('spots').clear(), tx.objectStore('settings').clear(), tx.objectStore('meta').clear()]);
      await tx.done;
    } catch {
      // The database itself is broken: delete it.
      this.db?.close();
      this.db = null;
      // Revision 4 (G7): not deleted (an error, or another tab holds it) is a failure, not a success.
      const r = await this.destroy();
      if (r !== 'ok') throw new Error(`the database could not be deleted: ${r}`);
    }
    mirrorColours(null);
  }
  async destroy(): Promise<DestroyResult> {
    this.db?.close();
    this.db = null;
    if (typeof indexedDB === 'undefined') return 'error';
    return new Promise<DestroyResult>((res) => {
      try {
        const r = indexedDB.deleteDatabase(DB_NAME);
        r.onsuccess = () => res('ok');
        r.onerror = () => res('error');
        r.onblocked = () => res('blocked'); // another tab holds it open
      } catch {
        res('error');
      }
    });
  }
  async rawDump(): Promise<unknown> {
    try {
      const db = await this.open();
      return {
        spots: await db.getAll('spots'),
        settings: await db.get('settings', 'settings'),
        meta: await db.get('meta', 'meta'),
      };
    } catch (e) {
      return { error: String(e) };
    }
  }
}

/** In-memory store for preview mode and tests. */
export class MemoryStore implements Store {
  spots = new Map<string, Spot>();
  settings: Settings | null = null;
  failLoad: unknown = null;
  meta = new Map<string, unknown>();
  async getMeta(key: string) {
    return this.meta.get(key);
  }
  async putMeta(key: string, value: unknown) {
    if (value === null || value === undefined) this.meta.delete(key);
    else this.meta.set(key, structuredClone(value));
  }
  constructor(spots: Spot[] = [], settings: Settings | null = null) {
    for (const s of spots) this.spots.set(s.id, { ...s });
    this.settings = settings;
  }
  async load(): Promise<Loaded> {
    if (this.failLoad) throw new RecoveryNeeded('preview: damaged data', this.failLoad);
    return { spots: [...this.spots.values()].map((s) => ({ ...s })), settings: this.settings ?? defaultSettings(isoLocal(Date.now())) };
  }
  async putSpot(s: Spot) {
    this.spots.set(s.id, { ...s });
  }
  async deleteSpot(id: string) {
    this.spots.delete(id);
  }
  async putSettings(s: Settings) {
    this.settings = s;
  }
  async putSpots(spots: Spot[]) {
    for (const s of spots) this.spots.set(s.id, { ...s });
  }
  async replaceAll(spots: Spot[], settings: Settings) {
    this.spots = new Map(spots.map((s) => [s.id, { ...s }]));
    this.settings = settings;
  }
  async reset() {
    this.spots.clear();
    this.settings = null;
    this.failLoad = null;
    this.meta.clear();
  }
  async rawDump() {
    return this.failLoad ?? { spots: [...this.spots.values()], settings: this.settings };
  }
  async destroy(): Promise<DestroyResult> {
    await this.reset();
    return 'ok';
  }
}
