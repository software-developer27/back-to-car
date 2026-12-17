// Meter alarm sound and vibration while the app is on screen (revision 3, your test note 2).
// The sounds are synthesised with Web Audio: no sound files, so the app stays small and offline.
// Chrome plays Web Audio at the media volume, and only after a touch since the page loaded.

import type { AlarmSoundId } from '../engine/types';
export type { AlarmSoundId };
export const ALARM_SOUNDS: Exclude<AlarmSoundId, 'off'>[] = ['chime', 'beeps', 'rising'];

/** Plays one cycle of a sound; returns the cycle length in ms. */
export interface ToneMaker {
  unlock(): void;
  cycle(id: Exclude<AlarmSoundId, 'off'>): number;
  silence(): void;
}

/** The end alarm rings for at most this long, then stops by itself; the dialog stays until Stop. */
export const ALARM_MAX_MS = 60000;
const SILENT_CYCLE_MS = 1700;

/**
 * Repeats sound cycles (and calls `onCycle` for the vibration) until stop() or ALARM_MAX_MS.
 * 'once' plays a single cycle (the "soon" alarm and the Settings preview).
 */
export class AlarmLoop {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  running = false;

  constructor(private readonly tones: ToneMaker | null) {}

  unlock(): void {
    try {
      this.tones?.unlock();
    } catch {
      /* no audio in this browser */
    }
  }

  start(sound: AlarmSoundId, mode: 'once' | 'loop', onCycle: () => void): void {
    this.stop();
    this.running = true;
    this.startedAt = Date.now();
    const step = () => {
      if (!this.running) return;
      let len = SILENT_CYCLE_MS;
      try {
        if (sound !== 'off' && this.tones) len = this.tones.cycle(sound);
      } catch {
        /* audio refused: vibration and the dialog still work */
      }
      onCycle();
      if (mode === 'once' || Date.now() - this.startedAt + len > ALARM_MAX_MS) {
        this.timer = setTimeout(() => (this.running = false), len);
        return;
      }
      this.timer = setTimeout(step, len);
    };
    step();
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    try {
      this.tones?.silence();
    } catch {
      /* nothing playing */
    }
  }
}

type Ctx = AudioContext;

/** Web Audio tones. Each cycle schedules its notes on the audio clock; silence() cuts them off. */
export class WebAudioTones implements ToneMaker {
  private ctx: Ctx | null = null;
  private bus: GainNode | null = null;

  private get audio(): Ctx | null {
    if (this.ctx) return this.ctx;
    const C = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    this.ctx = new C();
    return this.ctx;
  }

  unlock(): void {
    const ctx = this.audio;
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
  }

  private freshBus(ctx: Ctx): GainNode {
    const g = ctx.createGain();
    g.gain.value = 0.7;
    g.connect(ctx.destination);
    this.bus = g;
    return g;
  }

  private note(ctx: Ctx, out: AudioNode, at: number, freq: number, dur: number, type: OscillatorType, peak: number, toFreq?: number): void {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  cycle(id: Exclude<AlarmSoundId, 'off'>): number {
    const ctx = this.audio;
    if (!ctx) return SILENT_CYCLE_MS;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    const out = this.bus ?? this.freshBus(ctx);
    const t = ctx.currentTime + 0.03;
    if (id === 'chime') {
      // Two bell strikes, a falling third, with an overtone.
      for (const [dt, f] of [
        [0, 1318.5],
        [0.45, 1046.5],
      ] as const) {
        this.note(ctx, out, t + dt, f, 1.1, 'sine', 0.55);
        this.note(ctx, out, t + dt, f * 2.76, 0.5, 'sine', 0.12);
      }
      return 2000;
    }
    if (id === 'beeps') {
      // An alarm-clock pattern: four short beeps.
      for (let i = 0; i < 4; i++) this.note(ctx, out, t + i * 0.2, 988, 0.12, 'square', 0.18);
      return 1500;
    }
    // rising: a sweep up, twice.
    this.note(ctx, out, t, 520, 0.6, 'triangle', 0.6, 1560);
    this.note(ctx, out, t + 0.7, 520, 0.6, 'triangle', 0.6, 1560);
    return 1700;
  }

  silence(): void {
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    // Disconnect the bus: every note scheduled on it goes quiet at once.
    try {
      this.bus.gain.cancelScheduledValues(ctx.currentTime);
      this.bus.gain.setValueAtTime(0, ctx.currentTime);
      this.bus.disconnect();
    } catch {
      /* already gone */
    }
    this.bus = null;
  }
}
