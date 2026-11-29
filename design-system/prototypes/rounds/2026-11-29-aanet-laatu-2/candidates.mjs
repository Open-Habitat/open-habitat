// Candidate attention-sound sets, round 2 (attention-sounds-quality). Our
// own synthesis, no samples: every sound is rendered from the numbers below.
// The targets come from measuring the macOS system sounds with this round's
// measure.mjs (numbers only, in macos-measurements.json); what each set
// changes answers one measured gap, listed in
// issues/attention-sounds-quality/research.md ("Round 2").
//
// The axis is how much of the reference sounds' measured structure our ten
// sounds take on, cumulatively:
//
//   A Matala ja soiva   the production gestures an octave lower (Glass is
//                       G4, 390 Hz; Ping C5; ours sit at A5–E6), with the
//                       object's upper modes ringing almost as long as the
//                       fundamental (Glass: 0.6–1.2× its T60; ours 0.25–0.4×),
//                       a dry, centred strike and a wide, decorrelated tail.
//   B Isku ja kukinta   A, plus the two things that happen in Glass's first
//                       100 ms: a bright tick (the object's highest modes,
//                       gone in 10–30 ms; Glass's first 20 ms centre on
//                       8.4 kHz, ours on the fundamental), and the
//                       fundamental swelling in over ~70 ms under it.
//   C Yksi isku         B as one event: the sound's main note only, as
//                       Glass, Ping, Tink and Submarine are. Sounds are told
//                       apart by their object and pitch, not by a figure.
//
// Every render is stereo 48 kHz, normalised like production: −17 LUFS
// maximum momentary loudness with a −3 dBFS peak ceiling, so the sets are
// loudness-matched with the current one by the same meter. Each voice's
// slowest decay is set so it has fallen ≥ 45 dB by the end of the length;
// only a 90 ms fade under that closes the buffer, nothing is cut off.

export const SAMPLE_RATE = 48000;
export const TARGET_LUFS = -17;
export const PEAK_CEIL = 0.708; // −3 dBFS
export const LENGTHS = { short: 0.8, long: 1.6 };
const TAU = 2 * Math.PI;

export const SETS = [
  { id: 'A', name: 'Matala ja soiva', line: 'Samat eleet oktaavia matalammalta; yläsävelet soivat lähes yhtä pitkään kuin perussävel, kuiva isku keskellä ja leveä jälkikaiku.' },
  { id: 'B', name: 'Isku ja kukinta', line: 'Lisäksi kirkas napsahdus iskun hetkellä (esineen korkeimmat moodit, ohi 10–30 ms:ssa) ja perussävel, joka paisuu esiin noin 70 ms:ssa.' },
  { id: 'C', name: 'Yksi isku', line: 'B yhtenä tapahtumana: vain äänen pääsävel, kuten Glassissa ja Pingissä. Äänet erottuvat esineestä ja sävelkorkeudesta.' },
];

const NAMES = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
const hz = (n) => {
  if (typeof n === 'number') return n;
  const m = /^([A-G]#?)(\d)$/.exec(n);
  return 440 * 2 ** ((NAMES[m[1]] + 12 * (Number(m[2]) - 4)) / 12);
};

// A thin ring's bending modes, f_m ∝ m(m²−1)/√(m²+1), m = 2…9, relative to m = 2.
const RING = [2, 3, 4, 5, 6, 7, 8, 9].map((m) => (m * (m * m - 1)) / Math.sqrt(m * m + 1)).map((v, _, a) => v / a[0]);

// Mode tables: [ratio, amplitude]. `alpha` sets how fast upper modes decay
// against the fundamental: tau_m = tau_1 · ratio^−alpha. Production and
// round 1 used 0.5–1.2 (a 6× mode dies 2.5–9× sooner, so the top is gone
// while the fundamental rings); Glass's 6× and 8× partials outlast its
// fundamental. Metal, glass and ice get 0.15; wood stays 0.5, as wood is.
// `tick`: the highest modes a hard contact excites, [ratio, amplitude, tau
// in seconds], added in B and C only.
// `bloom`: rise time constant (s) of the fundamental in B and C.
const FAMILY = {
  tine: { modes: [[1, 1], [5.95, 0.22], [13.3, 0.08]], tick: [[21.5, 0.45, 0.014], [30.7, 0.32, 0.009]], alpha: 0.15, bloom: 0.04 },
  bar: { modes: [[1, 1], [3.99, 0.25], [9.9, 0.07]], tick: [[16.2, 0.3, 0.01], [24.1, 0.2, 0.006]], alpha: 0.5, bloom: 0.02 },
  vibe: { modes: [[1, 1], [4, 0.16], [10, 0.05], [17.6, 0.02]], tick: [[17.6, 0.36, 0.014], [27.3, 0.22, 0.009]], alpha: 0.15, bloom: 0.045 },
  drop: { modes: [[1, 1], [2.04, 0.06]], tick: [[6.1, 0.08, 0.006]], alpha: 1.2, bloom: 0 },
  glass: { modes: RING.slice(0, 6).map((r, i) => [r, [1, 0.25, 0.13, 0.085, 0.055, 0.035][i]]), tick: [[RING[6], 0.5, 0.022], [RING[7], 0.38, 0.014]], alpha: 0.15, bloom: 0.06 },
  tube: { modes: [[1, 1], [2.756, 0.3], [5.404, 0.14], [8.933, 0.07], [13.34, 0.035]], tick: [[18.64, 0.45, 0.016], [24.8, 0.28, 0.01]], alpha: 0.15, bloom: 0.045 },
  bubble: { modes: [[1, 1], [2.1, 0.03]], tick: [], alpha: 1.2, bloom: 0 },
  bowl: { modes: [[1, 1], [2.74, 0.34], [5.17, 0.12], [8.4, 0.06], [12.5, 0.03]], tick: [[17.2, 0.36, 0.02], [22.6, 0.22, 0.014]], alpha: 0.15, bloom: 0.07 },
  ice: { modes: [[1, 1], [2.62, 0.28], [4.95, 0.12], [7.9, 0.06], [11.6, 0.03]], tick: [[16, 0.5, 0.014], [21.4, 0.34, 0.009]], alpha: 0.15, bloom: 0.04 },
};

// The ten production sounds. `notes`: [onset s, note, amp, pan] as in
// production. `down`: semitones lower (A, B, C). `main`: the note C keeps.
// `tau`: the fundamental's decay time constant (s) in the long length
// (Glass's fundamental T60 0.92 s ≈ tau 0.13 s; Ping 0.47 s).
const SOUNDS = {
  kalimba: { family: 'tine', notes: [[0, 'B5', 0.85, 0.35], [0.12, 'G5', 0.8, -0.4], [0.24, 'D6', 0.9, 0.15]], down: 12, main: 0, contact: 0.08, tau: 0.16, split: 3.5, click: 0.03 },
  marimba: { family: 'bar', notes: [[0, 'E5', 0.8, -0.35], [0.1, 'G5', 0.85, 0], [0.2, 'C6', 1, 0.35]], down: 12, main: 2, contact: 0.25, tau: 0.11, split: 1.5, click: 0.04 },
  vibrafoni: { family: 'vibe', notes: [[0, 'F5', 0.9, -0.3], [0.025, 'A5', 0.8, 0.3]], down: 12, main: 0, contact: 0.2, tau: 0.22, split: 1.2, click: 0.02, tremolo: [5.5, 0.3] },
  'tunnus-puu': { family: 'bar', notes: [[0, 'D5', 0.85, -0.3], [0.12, 'A5', 1, 0.2], [0.26, 'F#6', 0.42, 0.05]], down: 12, main: 1, contact: 0.25, tau: 0.11, split: 1.5, click: 0.04 },
  pisara: { family: 'drop', notes: [[0, 1000, 1, -0.2], [0.17, 1350, 0.65, 0.3], [0.29, 1700, 0.35, 0.05]], down: 7, main: 0, contact: 0, tau: 0.075, split: 0, click: 0.015, pitch: [0.55, 0.016], rise: 0.6, wet: true },
  lasit: { family: 'glass', notes: [[0, 'A5', 0.8, -0.25], [0.16, 'D6', 0.7, 0.3]], down: 12, main: 0, contact: 0.05, tau: 0.15, split: 4, click: 0.03 },
  tuulikello: { family: 'tube', notes: [[0, 'C6', 0.75, -0.1], [0.07, 'E6', 0.55, 0.5], [0.16, 'A5', 0.85, -0.55], [0.235, 'D6', 0.5, 0.25], [0.34, 'G5', 0.6, -0.3]], down: 12, main: 0, contact: 0.06, tau: 0.17, split: 3.6, click: 0.025 },
  kuplat: { family: 'bubble', notes: [[0, 620, 0.9, -0.35], [0.07, 820, 0.75, 0.3], [0.15, 700, 0.8, -0.05], [0.2, 980, 0.6, 0.45]], down: 2, main: 0, contact: 0, tau: 0.04, split: 0, click: 0, pitch: [0.6, 0.01], rise: 1.6, keepShort: true },
  kulho: { family: 'bowl', notes: [[0, 'G4', 1, 0]], down: 0, main: 0, contact: 0.4, tau: 0.25, split: 10, click: 0.02, attack: 0.002 },
  jaapuikot: { family: 'ice', notes: [[0, 'E6', 0.6, 0.35], [0.13, 'C6', 0.7, -0.1], [0.26, 'A5', 0.85, -0.35]], down: 12, main: 2, contact: 0.04, tau: 0.12, split: 6, click: 0.03 },
};
export const SOUND_IDS = Object.keys(SOUNDS);

/** The voices of one sound in one set and length. */
function plan(set, id, length) {
  const s = SOUNDS[id];
  const fam = FAMILY[s.family];
  const dur = LENGTHS[length];
  const short = length === 'short';
  let notes = s.notes.map(([at, n, a, p]) => [at, hz(n) * 2 ** (-s.down / 12), a, p]);
  if (set === 'C') notes = [[0, notes[s.main][1], 1, 0]];
  else if (short) notes = notes.map(([at, f, a, p]) => [at * 0.8, f, a, p]);
  const struck = set !== 'A';
  const fade = 0.09;
  const voices = notes.map(([at, f, amp, pan], k) => {
    const room = dur - fade - at;
    // C's lone drop or bubble rings a little longer, or the peak ceiling
    // leaves it quieter than the rest.
    const tau = s.tau * (set === 'C' && fam.bloom === 0 ? 1.8 : 1);
    const t1 = Math.min(tau * (short && !s.keepShort ? 0.6 : 1), room / 6.9);
    // [ratio, amplitude, decay tau, bloom tau]; the bloom is the fundamental's.
    const modes = fam.modes.map(([r, a], m) => [r, a, Math.max(0.012, Math.min(t1, t1 * r ** -fam.alpha)), m === 0 && struck ? fam.bloom : 0]);
    if (struck) for (const [r, a, tau] of fam.tick) modes.push([r, a, tau, 0]);
    return {
      at, f, amp, seed: 2000 + 37 * k + id.length * 7 + set.charCodeAt(0),
      // A dry, near-centred strike (Glass's first 100 ms: L/R correlation 0.94).
      pan: pan * 0.35, width: 0.3,
      modes, contact: s.contact,
      split: s.split ? { cents: s.split, level: 0.55, decay: 1.15 } : null,
      jitter: s.family === 'ice' ? 4 : 2,
      attack: s.attack ?? 0.0004,
      click: struck ? s.click : 0,
      pitch: s.pitch, rise: s.rise, tremolo: s.tremolo,
    };
  });
  return {
    dur, fade, voices,
    // A wide tail: Glass's L/R correlation falls from 0.94 to 0.52 once the
    // dry ring has decayed 30 dB; a decorrelated room does that.
    reverb: s.wet
      ? { t60: short ? 0.55 : 1.0, mix: 0.3, predelay: 0.016, damp: 7000 }
      : { t60: short ? 0.6 : 1.1, mix: 0.28, predelay: 0.012, damp: 9000 },
  };
}

/** Onsets for the analyser and the emblem ripples. */
export function candidateStrikes(set, id, length) {
  const p = plan(set, id, length);
  return p.voices.map((v) => ({ at: v.at, amp: v.amp, ring: Math.max(0.5, (p.dur - v.at) * 0.85) }));
}

// ---------- Renderer ----------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function biquad(type, f, q, sr = SAMPLE_RATE) {
  const w = (TAU * f) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cw) / a0, a2: (1 - al) / a0 };
}
function filter(x, c) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
  }
}
const panGains = (p = 0) => { const a = ((Math.max(-1, Math.min(1, p)) + 1) * Math.PI) / 4; return [Math.cos(a), Math.sin(a)]; };
const rcos = (t, len) => (t <= 0 ? 0 : t >= len ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * t) / len));

function renderVoice(v, L, R, sr) {
  const start = Math.round(v.at * sr), n = L.length;
  const rand = mulberry32(v.seed);
  const gauss = () => { const u = rand() || 1e-9, w = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * w); };
  const tc = v.contact / 1000;
  // A half-sine contact force of length tc falls 12 dB/octave above ~0.6/tc.
  const weight = (f) => (tc ? 1 / Math.sqrt(1 + ((f * tc) / 0.6) ** 4) : 1);
  const w0 = weight(v.f);
  const comps = [];
  v.modes.forEach(([ratio, a, decay, bloom], m) => {
    if (v.f * ratio > 18000) return;
    const cents = v.jitter * gauss() * (m ? 1 : 0.3);
    const r = ratio * 2 ** (cents / 1200);
    const side = m % 2 ? 1 : -1;
    const base = (a * weight(v.f * r)) / w0;
    const bk = bloom ? Math.exp(-1 / (bloom * sr)) : 0;
    comps.push({ r, a: base, k: Math.exp(-1 / (decay * sr)), bk, g: panGains(v.pan + side * v.width), ph: TAU * rand() * (m ? 1 : 0) });
    if (v.split && decay > 0.03) {
      // The near-degenerate partner: a few cents away, its own decay. Their
      // slow beating is the object's shimmer.
      const c2 = v.split.cents * (0.7 + 0.6 * rand()) * (rand() < 0.5 ? -1 : 1) * (m ? 1.4 : 1);
      comps.push({ r: r * 2 ** (c2 / 1200), a: base * v.split.level, k: Math.exp(-1 / (decay * v.split.decay * sr)), bk, g: panGains(v.pan - side * v.width), ph: TAU * rand() });
    }
  });
  // Normalise the bloom's peak so a bloomed fundamental keeps its level.
  for (const c of comps) if (c.bk) {
    const td = -1 / (sr * Math.log(c.k)), tb = -1 / (sr * Math.log(c.bk));
    const tp = tb * Math.log(1 + td / tb);
    c.a /= Math.exp(-tp / td) * (1 - Math.exp(-tp / tb));
  }
  const [gl, gr] = panGains(v.pan);
  // The contact's own click: 1 ms of noise above 5 kHz.
  let click = null;
  if (v.click) {
    const nr = mulberry32(v.seed + 7);
    click = new Float64Array(Math.min(n - start, Math.round(0.006 * sr)));
    for (let i = 0; i < click.length; i++) click[i] = (nr() * 2 - 1) * Math.exp(-i / (0.0008 * sr)) * rcos(i / sr, 0.0002);
    filter(click, biquad('hp', 5000, 0.707, sr));
  }
  const env = comps.map(() => 1), grow = comps.map(() => 1), phase = comps.map((c) => c.ph);
  for (let i = start; i < n; i++) {
    const t = (i - start) / sr;
    let bend = v.pitch ? 1 + (v.pitch[0] - 1) * Math.exp(-t / v.pitch[1]) : 1;
    if (v.rise) bend *= 1 + v.rise * t;
    const tr = v.tremolo ? 1 - v.tremolo[1] * (0.5 - 0.5 * Math.cos(TAU * v.tremolo[0] * t)) : 1;
    const k = v.amp * rcos(t, v.attack) * tr;
    let l = 0, r = 0;
    for (let m = 0; m < comps.length; m++) {
      const c = comps[m];
      if (env[m] < 1e-7) continue;
      const s = c.a * env[m] * (c.bk ? 1 - grow[m] : 1) * Math.sin(phase[m]);
      l += s * c.g[0]; r += s * c.g[1];
      env[m] *= c.k; if (c.bk) grow[m] *= c.bk;
      phase[m] += (TAU * v.f * c.r * bend) / sr;
    }
    L[i] += l * k; R[i] += r * k;
    const j = i - start;
    if (click && j < click.length) { const s = v.amp * v.click * 6 * click[j]; L[i] += s * gl; R[i] += s * gr; }
  }
}

// 8-line FDN with a Householder matrix, fed through four allpasses; left and
// right are taken from different lines, so the tail is decorrelated.
const FDN = [1433, 1601, 1867, 2053, 2251, 2399, 2677, 2969];
function reverb(L, R, o, sr) {
  const n = L.length, N = FDN.length;
  const pre = Math.round(o.predelay * sr), dampK = Math.exp((-TAU * o.damp) / sr);
  const lines = FDN.map((len) => ({ len, buf: new Float64Array(len), w: 0, z: 0, g: 10 ** ((-3 * len) / (o.t60 * sr)) }));
  const aps = [[142, 0.62], [107, 0.62], [379, 0.6], [277, 0.6]].map(([len, g]) => ({ len, g, buf: new Float64Array(len), w: 0 }));
  const wetL = new Float64Array(n), wetR = new Float64Array(n), outs = new Float64Array(N);
  for (let i = 0; i < n; i++) {
    let x = i >= pre ? 0.5 * (L[i - pre] + R[i - pre]) : 0;
    for (const a of aps) { const d = a.buf[a.w]; const y = -a.g * x + d; a.buf[a.w] = x + a.g * y; a.w = (a.w + 1) % a.len; x = y; }
    let sum = 0;
    for (let j = 0; j < N; j++) { const ln = lines[j]; ln.z = (1 - dampK) * ln.buf[ln.w] + dampK * ln.z; outs[j] = ln.z * ln.g; sum += outs[j]; }
    const hh = (2 / N) * sum;
    let l = 0, r = 0;
    for (let j = 0; j < N; j++) {
      const ln = lines[j];
      ln.buf[ln.w] = outs[j] - hh + (j % 2 ? -x : x); ln.w = (ln.w + 1) % ln.len;
      if (j % 2) r += (j % 4 === 1 ? 1 : -1) * outs[j]; else l += (j % 4 === 0 ? 1 : -1) * outs[j];
    }
    wetL[i] = l * 0.5; wetR[i] = r * 0.5;
  }
  for (let i = 0; i < n; i++) { L[i] += o.mix * wetL[i]; R[i] += o.mix * wetR[i]; }
}

const K1 = { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 };
const K2 = { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 };
function momentaryMax(L, R) {
  const n = L.length, W = Math.round(0.4 * SAMPLE_RATE), hop = Math.round(0.01 * SAMPLE_RATE);
  const cum = new Float64Array(n + 1);
  for (const ch of [L, R]) { const x = Float64Array.from(ch); filter(x, K1); filter(x, K2); for (let i = 0; i < n; i++) cum[i + 1] += x[i] * x[i]; }
  for (let i = 0; i < n; i++) cum[i + 1] += cum[i];
  let best = 0;
  for (let e = hop; e < n + W; e += hop) best = Math.max(best, (cum[Math.min(n, e)] - cum[Math.max(0, e - W)]) / W);
  return -0.691 + 10 * Math.log10(best);
}

const cache = new Map();
/** One candidate sound, rendered and normalised: { left, right } at 48 kHz. */
export function renderCandidate(set, id, length) {
  const key = `${set}/${id}/${length}`;
  if (cache.has(key)) return cache.get(key);
  const p = plan(set, id, length), sr = SAMPLE_RATE, n = Math.round(p.dur * sr);
  const L = new Float64Array(n), R = new Float64Array(n);
  for (const v of p.voices) renderVoice(v, L, R, sr);
  reverb(L, R, p.reverb, sr);
  for (const ch of [L, R]) { filter(ch, biquad('hp', 90, 0.707)); filter(ch, biquad('lp', 17000, 0.707)); }
  const fin = Math.round(0.001 * sr), fout = Math.round(p.fade * sr);
  for (const ch of [L, R]) {
    for (let i = 0; i < fin; i++) ch[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fin);
    for (let i = 0; i < fout; i++) ch[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fout);
    ch[0] = 0; ch[n - 1] = 0;
  }
  const lufs = momentaryMax(L, R);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  let gain = 10 ** ((TARGET_LUFS - lufs) / 20);
  if (peak * gain > PEAK_CEIL) gain = PEAK_CEIL / peak;
  const out = { left: Float32Array.from(L, (x) => x * gain), right: Float32Array.from(R, (x) => x * gain) };
  cache.set(key, out);
  return out;
}
