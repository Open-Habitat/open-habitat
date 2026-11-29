// Own modal synthesis; no audio samples ship. Direction A of the accepted
// 2026-11-29-aanet-laatu-2 prototype: lower register, sustained upper modes,
// a near-centred strike and a diffuse tail. B/C's tick and bloom are omitted.
// Keep the arithmetic order: soundSynth.test.ts fingerprints all twenty
// renders against the selected prototype, not against this implementation.

export const SAMPLE_RATE = 48000;
const TARGET_LUFS = -17;
const PEAK_CEIL = 0.708; // −3 dBFS
const LENGTHS = { short: 0.8, long: 1.6 };
const TAU = 2 * Math.PI;

export const soundIds = [
  "kalimba",
  "marimba",
  "vibrafoni",
  "tunnus-puu",
  "pisara",
  "lasit",
  "tuulikello",
  "kuplat",
  "kulho",
  "jaapuikot",
] as const;
export type SoundId = (typeof soundIds)[number];
export type SoundLength = "short" | "long";
export const defaultSound: SoundId = "kalimba";

export function isSoundId(value: unknown): value is SoundId {
  return (soundIds as readonly unknown[]).includes(value);
}

type Mode = [ratio: number, amplitude: number, decay: number];
type Family = { modes: [number, number][]; alpha: number };
type Sound = {
  family: string;
  notes: [number, string | number, number, number][];
  down: number;
  contact: number;
  tau: number;
  split: number;
  tremolo?: [number, number];
  pitch?: [number, number];
  rise?: number;
  wet?: boolean;
  keepShort?: boolean;
  attack?: number;
};
type Voice = {
  at: number;
  f: number;
  amp: number;
  seed: number;
  pan: number;
  width: number;
  modes: Mode[];
  contact: number;
  split: { cents: number; level: number; decay: number } | null;
  jitter: number;
  attack: number;
  pitch?: [number, number];
  rise?: number;
  tremolo?: [number, number];
};
type Reverb = { t60: number; mix: number; predelay: number; damp: number };
type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

const NAMES: Record<string, number> = {
  C: -9,
  "C#": -8,
  D: -7,
  "D#": -6,
  E: -5,
  F: -4,
  "F#": -3,
  G: -2,
  "G#": -1,
  A: 0,
  "A#": 1,
  B: 2,
};
const hz = (n: string | number) => {
  if (typeof n === "number") return n;
  const m = /^([A-G]#?)(\d)$/.exec(n) as RegExpExecArray;
  return 440 * 2 ** ((NAMES[m[1]] + 12 * (Number(m[2]) - 4)) / 12);
};

// A thin ring's bending modes, f_m ∝ m(m²−1)/√(m²+1), m = 2…9, relative to m = 2.
const RING = [2, 3, 4, 5, 6, 7, 8, 9]
  .map((m) => (m * (m * m - 1)) / Math.sqrt(m * m + 1))
  .map((v, _, a) => v / a[0]);

// Upper modes keep ringing with the fundamental; wood decays faster than metal.
// tau_m = tau_1 · ratio^−alpha.
const FAMILY: Record<string, Family> = {
  tine: {
    modes: [
      [1, 1],
      [5.95, 0.22],
      [13.3, 0.08],
    ],
    alpha: 0.15,
  },
  bar: {
    modes: [
      [1, 1],
      [3.99, 0.25],
      [9.9, 0.07],
    ],
    alpha: 0.5,
  },
  vibe: {
    modes: [
      [1, 1],
      [4, 0.16],
      [10, 0.05],
      [17.6, 0.02],
    ],
    alpha: 0.15,
  },
  drop: {
    modes: [
      [1, 1],
      [2.04, 0.06],
    ],
    alpha: 1.2,
  },
  glass: {
    modes: RING.slice(0, 6).map((r, i) => [
      r,
      [1, 0.25, 0.13, 0.085, 0.055, 0.035][i],
    ]),
    alpha: 0.15,
  },
  tube: {
    modes: [
      [1, 1],
      [2.756, 0.3],
      [5.404, 0.14],
      [8.933, 0.07],
      [13.34, 0.035],
    ],
    alpha: 0.15,
  },
  bubble: {
    modes: [
      [1, 1],
      [2.1, 0.03],
    ],
    alpha: 1.2,
  },
  bowl: {
    modes: [
      [1, 1],
      [2.74, 0.34],
      [5.17, 0.12],
      [8.4, 0.06],
      [12.5, 0.03],
    ],
    alpha: 0.15,
  },
  ice: {
    modes: [
      [1, 1],
      [2.62, 0.28],
      [4.95, 0.12],
      [7.9, 0.06],
      [11.6, 0.03],
    ],
    alpha: 0.15,
  },
};

// Notes retain the accepted gestures, transposed down by `down` semitones.
// tau is the fundamental's long-length decay time constant in seconds.
const SOUNDS: Record<SoundId, Sound> = {
  kalimba: {
    family: "tine",
    notes: [
      [0, "B5", 0.85, 0.35],
      [0.12, "G5", 0.8, -0.4],
      [0.24, "D6", 0.9, 0.15],
    ],
    down: 12,
    contact: 0.08,
    tau: 0.16,
    split: 3.5,
  },
  marimba: {
    family: "bar",
    notes: [
      [0, "E5", 0.8, -0.35],
      [0.1, "G5", 0.85, 0],
      [0.2, "C6", 1, 0.35],
    ],
    down: 12,
    contact: 0.25,
    tau: 0.11,
    split: 1.5,
  },
  vibrafoni: {
    family: "vibe",
    notes: [
      [0, "F5", 0.9, -0.3],
      [0.025, "A5", 0.8, 0.3],
    ],
    down: 12,
    contact: 0.2,
    tau: 0.22,
    split: 1.2,
    tremolo: [5.5, 0.3],
  },
  "tunnus-puu": {
    family: "bar",
    notes: [
      [0, "D5", 0.85, -0.3],
      [0.12, "A5", 1, 0.2],
      [0.26, "F#6", 0.42, 0.05],
    ],
    down: 12,
    contact: 0.25,
    tau: 0.11,
    split: 1.5,
  },
  pisara: {
    family: "drop",
    notes: [
      [0, 1000, 1, -0.2],
      [0.17, 1350, 0.65, 0.3],
      [0.29, 1700, 0.35, 0.05],
    ],
    down: 7,
    contact: 0,
    tau: 0.075,
    split: 0,
    pitch: [0.55, 0.016],
    rise: 0.6,
    wet: true,
  },
  lasit: {
    family: "glass",
    notes: [
      [0, "A5", 0.8, -0.25],
      [0.16, "D6", 0.7, 0.3],
    ],
    down: 12,
    contact: 0.05,
    tau: 0.15,
    split: 4,
  },
  tuulikello: {
    family: "tube",
    notes: [
      [0, "C6", 0.75, -0.1],
      [0.07, "E6", 0.55, 0.5],
      [0.16, "A5", 0.85, -0.55],
      [0.235, "D6", 0.5, 0.25],
      [0.34, "G5", 0.6, -0.3],
    ],
    down: 12,
    contact: 0.06,
    tau: 0.17,
    split: 3.6,
  },
  kuplat: {
    family: "bubble",
    notes: [
      [0, 620, 0.9, -0.35],
      [0.07, 820, 0.75, 0.3],
      [0.15, 700, 0.8, -0.05],
      [0.2, 980, 0.6, 0.45],
    ],
    down: 2,
    contact: 0,
    tau: 0.04,
    split: 0,
    pitch: [0.6, 0.01],
    rise: 1.6,
    keepShort: true,
  },
  kulho: {
    family: "bowl",
    notes: [[0, "G4", 1, 0]],
    down: 0,
    contact: 0.4,
    tau: 0.25,
    split: 10,
    attack: 0.002,
  },
  jaapuikot: {
    family: "ice",
    notes: [
      [0, "E6", 0.6, 0.35],
      [0.13, "C6", 0.7, -0.1],
      [0.26, "A5", 0.85, -0.35],
    ],
    down: 12,
    contact: 0.04,
    tau: 0.12,
    split: 6,
  },
};

function plan(id: SoundId, length: SoundLength) {
  const s = SOUNDS[id];
  const fam = FAMILY[s.family];
  const dur = LENGTHS[length];
  const short = length === "short";
  const fade = 0.09;
  const voices: Voice[] = s.notes.map(([onset, note, amp, pan], k) => {
    const at = short ? onset * 0.8 : onset;
    const room = dur - fade - at;
    const t1 = Math.min(s.tau * (short && !s.keepShort ? 0.6 : 1), room / 6.9);
    const modes: Mode[] = fam.modes.map(([r, a]) => [
      r,
      a,
      Math.max(0.012, Math.min(t1, t1 * r ** -fam.alpha)),
    ]);
    return {
      at,
      f: hz(note) * 2 ** (-s.down / 12),
      amp,
      // Preserve direction A's deterministic excitation (65 is its seed offset).
      seed: 2000 + 37 * k + id.length * 7 + 65,
      pan: pan * 0.35,
      width: 0.3,
      modes,
      contact: s.contact,
      split: s.split ? { cents: s.split, level: 0.55, decay: 1.15 } : null,
      jitter: s.family === "ice" ? 4 : 2,
      attack: s.attack ?? 0.0004,
      pitch: s.pitch,
      rise: s.rise,
      tremolo: s.tremolo,
    };
  });
  return {
    dur,
    fade,
    voices,
    reverb: s.wet
      ? { t60: short ? 0.55 : 1.0, mix: 0.3, predelay: 0.016, damp: 7000 }
      : { t60: short ? 0.6 : 1.1, mix: 0.28, predelay: 0.012, damp: 9000 },
  };
}

export type Strike = { at: number; amp: number; ring: number };
/** The strikes of a sound, for the emblem's ripples. */
export function soundStrikes(id: SoundId, length: SoundLength): Strike[] {
  const p = plan(id, length);
  return p.voices.map((v) => ({
    at: v.at,
    amp: v.amp,
    ring: Math.max(0.5, (p.dur - v.at) * 0.85),
  }));
}

/** How long a sound plays, in seconds. */
export function soundDuration(_id: SoundId, length: SoundLength) {
  return LENGTHS[length];
}

// ---------- Renderer ----------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function biquad(type: "lp" | "hp", f: number, q: number, sr = SAMPLE_RATE) {
  const w = (TAU * f) / sr,
    cw = Math.cos(w),
    al = Math.sin(w) / (2 * q);
  let b0: number, b1: number, b2: number;
  if (type === "lp") {
    b0 = (1 - cw) / 2;
    b1 = 1 - cw;
    b2 = b0;
  } else {
    b0 = (1 + cw) / 2;
    b1 = -(1 + cw);
    b2 = b0;
  }
  const a0 = 1 + al;
  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: (-2 * cw) / a0,
    a2: (1 - al) / a0,
  };
}
function filter(x: Float64Array, c: Biquad) {
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}
const panGains = (p = 0) => {
  const a = ((Math.max(-1, Math.min(1, p)) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
};
const rcos = (t: number, len: number) =>
  t <= 0 ? 0 : t >= len ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * t) / len);

function renderVoice(v: Voice, L: Float64Array, R: Float64Array, sr: number) {
  const start = Math.round(v.at * sr),
    n = L.length;
  const rand = mulberry32(v.seed);
  const gauss = () => {
    const u = rand() || 1e-9,
      w = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * w);
  };
  const tc = v.contact / 1000;
  // A half-sine contact force of length tc falls 12 dB/octave above ~0.6/tc.
  const weight = (f: number) =>
    tc ? 1 / Math.sqrt(1 + ((f * tc) / 0.6) ** 4) : 1;
  const w0 = weight(v.f);
  const comps: { r: number; a: number; k: number; g: number[]; ph: number }[] =
    [];
  v.modes.forEach(([ratio, a, decay], m) => {
    if (v.f * ratio > 18000) return;
    const cents = v.jitter * gauss() * (m ? 1 : 0.3);
    const r = ratio * 2 ** (cents / 1200);
    const side = m % 2 ? 1 : -1;
    const base = (a * weight(v.f * r)) / w0;
    comps.push({
      r,
      a: base,
      k: Math.exp(-1 / (decay * sr)),
      g: panGains(v.pan + side * v.width),
      ph: TAU * rand() * (m ? 1 : 0),
    });
    if (v.split && decay > 0.03) {
      // The near-degenerate partner: a few cents away, its own decay. Their
      // slow beating is the object's shimmer.
      const c2 =
        v.split.cents *
        (0.7 + 0.6 * rand()) *
        (rand() < 0.5 ? -1 : 1) *
        (m ? 1.4 : 1);
      comps.push({
        r: r * 2 ** (c2 / 1200),
        a: base * v.split.level,
        k: Math.exp(-1 / (decay * v.split.decay * sr)),
        g: panGains(v.pan - side * v.width),
        ph: TAU * rand(),
      });
    }
  });
  const env = comps.map(() => 1),
    phase = comps.map((c) => c.ph);
  for (let i = start; i < n; i++) {
    const t = (i - start) / sr;
    let bend = v.pitch ? 1 + (v.pitch[0] - 1) * Math.exp(-t / v.pitch[1]) : 1;
    if (v.rise) bend *= 1 + v.rise * t;
    const tr = v.tremolo
      ? 1 - v.tremolo[1] * (0.5 - 0.5 * Math.cos(TAU * v.tremolo[0] * t))
      : 1;
    const k = v.amp * rcos(t, v.attack) * tr;
    let l = 0,
      r = 0;
    for (let m = 0; m < comps.length; m++) {
      const c = comps[m];
      if (env[m] < 1e-7) continue;
      const s = c.a * env[m] * Math.sin(phase[m]);
      l += s * c.g[0];
      r += s * c.g[1];
      env[m] *= c.k;
      phase[m] += (TAU * v.f * c.r * bend) / sr;
    }
    L[i] += l * k;
    R[i] += r * k;
  }
}

// 8-line FDN with a Householder matrix, fed through four allpasses; left and
// right are taken from different lines, so the tail is decorrelated.
const FDN = [1433, 1601, 1867, 2053, 2251, 2399, 2677, 2969];
function reverb(L: Float64Array, R: Float64Array, o: Reverb, sr: number) {
  const n = L.length,
    N = FDN.length;
  const pre = Math.round(o.predelay * sr),
    dampK = Math.exp((-TAU * o.damp) / sr);
  const lines = FDN.map((len) => ({
    len,
    buf: new Float64Array(len),
    w: 0,
    z: 0,
    g: 10 ** ((-3 * len) / (o.t60 * sr)),
  }));
  const aps = [
    [142, 0.62],
    [107, 0.62],
    [379, 0.6],
    [277, 0.6],
  ].map(([len, g]) => ({ len, g, buf: new Float64Array(len), w: 0 }));
  const wetL = new Float64Array(n),
    wetR = new Float64Array(n),
    outs = new Float64Array(N);
  for (let i = 0; i < n; i++) {
    let x = i >= pre ? 0.5 * (L[i - pre] + R[i - pre]) : 0;
    for (const a of aps) {
      const d = a.buf[a.w];
      const y = -a.g * x + d;
      a.buf[a.w] = x + a.g * y;
      a.w = (a.w + 1) % a.len;
      x = y;
    }
    let sum = 0;
    for (let j = 0; j < N; j++) {
      const ln = lines[j];
      ln.z = (1 - dampK) * ln.buf[ln.w] + dampK * ln.z;
      outs[j] = ln.z * ln.g;
      sum += outs[j];
    }
    const hh = (2 / N) * sum;
    let l = 0,
      r = 0;
    for (let j = 0; j < N; j++) {
      const ln = lines[j];
      ln.buf[ln.w] = outs[j] - hh + (j % 2 ? -x : x);
      ln.w = (ln.w + 1) % ln.len;
      if (j % 2) r += (j % 4 === 1 ? 1 : -1) * outs[j];
      else l += (j % 4 === 0 ? 1 : -1) * outs[j];
    }
    wetL[i] = l * 0.5;
    wetR[i] = r * 0.5;
  }
  for (let i = 0; i < n; i++) {
    L[i] += o.mix * wetL[i];
    R[i] += o.mix * wetR[i];
  }
}

const K1 = {
  b0: 1.53512485958697,
  b1: -2.69169618940638,
  b2: 1.19839281085285,
  a1: -1.69065929318241,
  a2: 0.73248077421585,
};
const K2 = {
  b0: 1,
  b1: -2,
  b2: 1,
  a1: -1.99004745483398,
  a2: 0.99007225036621,
};
function momentaryMax(L: Float64Array, R: Float64Array) {
  const n = L.length,
    W = Math.round(0.4 * SAMPLE_RATE),
    hop = Math.round(0.01 * SAMPLE_RATE);
  const cum = new Float64Array(n + 1);
  for (const ch of [L, R]) {
    const x = Float64Array.from(ch);
    filter(x, K1);
    filter(x, K2);
    for (let i = 0; i < n; i++) cum[i + 1] += x[i] * x[i];
  }
  for (let i = 0; i < n; i++) cum[i + 1] += cum[i];
  let best = 0;
  for (let e = hop; e < n + W; e += hop)
    best = Math.max(best, (cum[Math.min(n, e)] - cum[Math.max(0, e - W)]) / W);
  return -0.691 + 10 * Math.log10(best);
}

export type RenderedSound = { left: Float32Array; right: Float32Array };
const cache = new Map<string, RenderedSound>();
/** One sound, rendered and normalised at 48 kHz. */
export function renderSound(id: SoundId, length: SoundLength): RenderedSound {
  const key = `${id}/${length}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const p = plan(id, length),
    sr = SAMPLE_RATE,
    n = Math.round(p.dur * sr);
  const L = new Float64Array(n),
    R = new Float64Array(n);
  for (const v of p.voices) renderVoice(v, L, R, sr);
  reverb(L, R, p.reverb, sr);
  for (const ch of [L, R]) {
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: the accepted renderer's coefficient, not sqrt(1/2).
    filter(ch, biquad("hp", 90, 0.707));
    // biome-ignore lint/suspicious/noApproximativeNumericConstant: preserve the accepted filter and its PCM fingerprint.
    filter(ch, biquad("lp", 17000, 0.707));
  }
  const fin = Math.round(0.001 * sr),
    fout = Math.round(p.fade * sr);
  for (const ch of [L, R]) {
    for (let i = 0; i < fin; i++)
      ch[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fin);
    for (let i = 0; i < fout; i++)
      ch[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fout);
    ch[0] = 0;
    ch[n - 1] = 0;
  }
  const lufs = momentaryMax(L, R);
  let peak = 0;
  for (let i = 0; i < n; i++)
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  let gain = 10 ** ((TARGET_LUFS - lufs) / 20);
  if (peak * gain > PEAK_CEIL) gain = PEAK_CEIL / peak;
  const out = {
    left: Float32Array.from(L, (x) => x * gain),
    right: Float32Array.from(R, (x) => x * gain),
  };
  cache.set(key, out);
  return out;
}

/** Gain for this device's volume (0–100): squared, so the slider feels even. */
export function volumeGain(volume: number) {
  return (Math.max(0, Math.min(100, volume)) / 100) ** 2;
}
