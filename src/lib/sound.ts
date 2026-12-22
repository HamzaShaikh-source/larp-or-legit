// Tiny procedural sound effects (no assets) so the desk has feedback without any network cost.

const STORAGE_KEY = 'larp-or-legit:muted:v1';

let ctx: AudioContext | null = null;
let muted = false;
try {
  muted = window.localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  muted = false;
}

function ensure(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', peak = 0.06, endFreq?: number): void {
  const ac = ensure();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + at;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  } catch {
    /* audio is optional */
  }
}

export const sound = {
  isMuted(): boolean {
    return muted;
  },
  setMuted(value: boolean): void {
    muted = value;
    try {
      window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
    } catch {
      /* ignore */
    }
  },
  flip(): void {
    blip(520, 0, 0.07, 'triangle', 0.05, 300);
    blip(260, 0.02, 0.07, 'sine', 0.03);
  },
  pin(): void {
    blip(720, 0, 0.06, 'square', 0.022);
    blip(960, 0.05, 0.07, 'triangle', 0.03);
  },
  wager(): void {
    blip(380, 0, 0.05, 'triangle', 0.035);
  },
  click(): void {
    blip(300, 0, 0.04, 'triangle', 0.03);
  },
  start(): void {
    blip(392, 0, 0.1, 'triangle', 0.06);
    blip(523.25, 0.09, 0.16, 'triangle', 0.07);
  },
  stamp(): void {
    blip(95, 0, 0.16, 'sine', 0.13, 45);
    blip(190, 0, 0.05, 'square', 0.03);
  },
  correct(): void {
    blip(523.25, 0.02, 0.12, 'triangle', 0.07);
    blip(659.25, 0.11, 0.12, 'triangle', 0.07);
    blip(783.99, 0.2, 0.24, 'triangle', 0.08);
  },
  wrong(): void {
    blip(160, 0.02, 0.22, 'sawtooth', 0.05, 90);
    blip(120, 0.17, 0.3, 'sawtooth', 0.045, 70);
  },
  tick(): void {
    blip(880, 0, 0.03, 'square', 0.018);
  },
  timeout(): void {
    blip(220, 0, 0.35, 'sawtooth', 0.055, 70);
  },
};
