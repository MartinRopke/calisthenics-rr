// WHY: iOS leaves the AudioContext "interrupted" or even "closed" after the screen locks, so wake()
// resumes any context that is not running and replaces a closed one. Chimes share one queue so they never
// overlap, but a countdown beep (tick, go) must sound exactly when the number changes, so it never waits.
const MAX_WAIT = 1.2;
const GAP = 0.04;

type Tone = readonly [freq: number, at: number, dur: number, vol: number];
type Cue = Readonly<{ len: number; onTime: boolean; tones: readonly Tone[]; vibrate?: number }>;
export type SoundName = 'tick' | 'go' | 'chime';

const CUES: Readonly<Record<SoundName, Cue>> = {
  tick: { len: 0.14, onTime: true, tones: [[660, 0, 0.12, 0.25]] },
  go: { len: 0.47, onTime: true, tones: [[1175, 0, 0.45, 0.3]], vibrate: 120 },
  chime: {
    len: 0.56,
    onTime: false,
    tones: [
      [660, 0, 0.14, 0.2],
      [880, 0.12, 0.14, 0.2],
      [1320, 0.24, 0.3, 0.2],
    ],
  },
};

// WHY: the parts of the Web Audio API this file uses, so tests can pass a small fake.
// WHY: a method, so the browser's AudioNode, whose connect takes a node, fits it too.
type Node = Readonly<{ connect(to: unknown): unknown }>;
type Oscillator = Node &
  Readonly<{
    frequency: { value: number };
    start: (at: number) => void;
    stop: (at: number) => void;
  }>;
type Gain = Node &
  Readonly<{
    gain: Readonly<{
      setValueAtTime: (v: number, at: number) => unknown;
      exponentialRampToValueAtTime: (v: number, at: number) => unknown;
    }>;
  }>;
type Context = {
  readonly state: string;
  readonly currentTime?: number;
  readonly destination?: unknown;
  resume: () => Promise<void> | undefined;
  createOscillator?: () => Oscillator;
  createGain?: () => Gain;
};
type SoundsOptions = Readonly<{
  AudioContextClass?: (new () => Context) | undefined;
  vibrate?: ((ms: number) => unknown) | undefined;
}>;
type Sounds = Readonly<{
  play: (name: string) => void;
  wake: () => Context | null;
  state: () => string | null;
}>;

const isCue = (name: string): name is SoundName => Object.hasOwn(CUES, name);

export const createSounds = ({ AudioContextClass, vibrate }: SoundsOptions = {}): Sounds => {
  let ctx: Context | null = null;
  let busyUntil = 0;

  const wake = (): Context | null => {
    if (!AudioContextClass) return null;
    try {
      if (!ctx || ctx.state === 'closed') ctx = new AudioContextClass();
      if (ctx.state !== 'running') {
        const p = ctx.resume();
        if (p) p.catch(() => undefined);
      }
    } catch {
      // WHY: sound is optional, so a failure here must never break the workout.
    }
    return ctx;
  };

  const tone = (
    c: Context,
    osc: () => Oscillator,
    gain: () => Gain,
    at: number,
    [freq, t, dur, vol]: Tone
  ) => {
    const o = osc(),
      g = gain(),
      start = at + t;
    o.frequency.value = freq;
    o.connect(g);
    g.connect(c.destination);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.start(start);
    o.stop(start + dur + 0.02);
  };

  const play = (name: string) => {
    if (!isCue(name)) return;
    const cue = CUES[name];
    if (cue.vibrate && vibrate) {
      try {
        vibrate(cue.vibrate);
      } catch {
        // WHY: vibration is optional, so a failure is ignored.
      }
    }
    try {
      const c = wake();
      if (!c?.createOscillator || !c.createGain) return;
      const osc = c.createOscillator.bind(c),
        gain = c.createGain.bind(c);
      const now = c.currentTime ?? 0;
      let offset = 0;
      if (cue.onTime) busyUntil = Math.max(busyUntil, now + cue.len + GAP);
      else {
        offset = Math.max(0, busyUntil - now);
        if (offset > MAX_WAIT) return;
        busyUntil = now + offset + cue.len + GAP;
      }
      for (const t of cue.tones) tone(c, osc, gain, now + offset, t);
    } catch {
      // WHY: sound is optional, so a failure here must never break the workout.
    }
  };

  return { play, wake, state: () => (ctx ? ctx.state : null) };
};
