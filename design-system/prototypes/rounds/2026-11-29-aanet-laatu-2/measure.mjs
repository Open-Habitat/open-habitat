#!/usr/bin/env node
// Measures one short alert sound and returns numbers only.
//
// Self-contained on purpose (no imports beyond node:fs): the same file
// measures our renders here and a reference system sound on a Mac, where it
// is sent over SSH and fed raw PCM by ffmpeg, so the two are measured by
// exactly the same code and no reference audio ever leaves that machine.
//
//   ffmpeg -v error -i X.aiff -f f32le -ac 2 -ar 48000 - | node measure.mjs --stdin <name>
//       prints one JSON object of numbers for that sound.
//   import { measure } from './measure.mjs'; measure(left, right, 48000)
//
// What comes back (every value derived, nothing from which the sound could
// be rebuilt; the envelope and centroid tracks are 10 ms / band averages):
// - basics: length, peak, true peak, momentary-max and integrated LUFS;
// - onsets: when each strike starts (energy jumps);
// - attack: 10→90 % rise and time to peak of the first strike, and how
//   noise-like its first 8 ms are (spectral flatness);
// - envelope: 10 ms RMS in dB under the peak, for plotting, and the decay
//   read off it: time to −20/−40/−60 dB, rate in the first 100 ms and over
//   −20…−40 dB (a large difference is a two-stage decay: dry ring + room);
// - spectrum: centroid, 95 % roll-off, energy above 2/4/6/8/12 kHz, octave
//   bands, and the centroid in successive time slices (how fast the top
//   fades compared with the body);
// - partials of the first strike: the strongest peaks, their ratio to the
//   lowest strong one, cents off a harmonic, their own T60 and how much
//   their envelopes beat (a split mode's shimmer);
// - noise share: energy outside the partials in the body of the sound;
// - stereo: L/R correlation early and late, side under mid.
import { readFileSync } from 'node:fs';

const TAU = 2 * Math.PI;
const db10 = (x) => (x > 0 ? 10 * Math.log10(x) : -200);
const db20 = (x) => (x > 0 ? 20 * Math.log10(x) : -200);
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
const r3 = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
/** Hann-windowed power spectrum of x[from, to), zero-padded to ≥ minN. */
function power(x, from, to, minN = 1 << 15) {
  const len = Math.max(2, to - from);
  let n = 1; while (n < Math.max(len, minN)) n <<= 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < len; i++) re[i] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((TAU * i) / (len - 1)));
  fft(re, im);
  const p = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i];
  return { p, n };
}
function biquadRun(x, c) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
// BS.1770 K-weighting at 48 kHz.
const K1 = { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 };
const K2 = { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 };
function loudness(L, R, sr) {
  const k = [L, R].map((ch) => biquadRun(biquadRun(ch, K1), K2));
  const W = Math.round(0.4 * sr), hop = Math.round(0.1 * sr), n = L.length;
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + k[0][i] ** 2 + k[1][i] ** 2;
  let best = 0;
  const h10 = Math.round(0.01 * sr);
  for (let e = h10; e < n + W; e += h10) best = Math.max(best, (cum[Math.min(n, e)] - cum[Math.max(0, e - W)]) / W);
  const blocks = [];
  for (let s = 0; s + W <= Math.max(n, W); s += hop) blocks.push((cum[Math.min(n, s + W)] - cum[Math.min(n, s)]) / W);
  const lk = (z) => -0.691 + 10 * Math.log10(z);
  const abs = blocks.filter((z) => z > 0 && lk(z) > -70);
  const mean = (a) => a.reduce((s, z) => s + z, 0) / a.length;
  const rel = abs.length ? lk(mean(abs)) - 10 : -Infinity;
  const gated = abs.filter((z) => lk(z) > rel);
  return { momentaryMax: lk(best), integrated: gated.length ? lk(mean(gated)) : -Infinity };
}
function truePeak(x) {
  const taps = 16, os = 4;
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    peak = Math.max(peak, Math.abs(x[i]));
    if (Math.abs(x[i]) < peak * 0.5) continue; // inter-sample peaks sit near sample peaks
    for (let p = 1; p < os; p++) {
      const frac = p / os;
      let s = 0;
      for (let k = -taps + 1; k <= taps; k++) {
        const j = i + k; if (j < 0 || j >= x.length) continue;
        const t = k - frac, w = 0.5 + 0.5 * Math.cos((Math.PI * t) / taps);
        s += x[j] * (Math.sin(Math.PI * t) / (Math.PI * t)) * w;
      }
      peak = Math.max(peak, Math.abs(s));
    }
  }
  return peak;
}
/** RMS envelope: window `win` s centred, hop `hop` s. */
function envelope(m, sr, win, hop) {
  const W = Math.max(2, Math.round(win * sr)), H = Math.max(1, Math.round(hop * sr));
  const out = [];
  for (let s = 0; s < m.length; s += H) {
    let e = 0, c = 0;
    for (let i = s - (W >> 1); i < s + (W >> 1); i++) if (i >= 0 && i < m.length) { e += m[i] * m[i]; c++; }
    out.push(Math.sqrt(e / Math.max(1, c)));
  }
  return { env: out, hop: H / sr };
}
function fit(xs, ys) {
  const n = xs.length; if (n < 3) return { slope: NaN, r2: NaN };
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let num = 0, den = 0, tot = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; tot += (ys[i] - my) ** 2; }
  const slope = num / den;
  let res = 0; for (let i = 0; i < n; i++) res += (ys[i] - my - slope * (xs[i] - mx)) ** 2;
  return { slope, intercept: my - slope * mx, r2: tot ? 1 - res / tot : 1 };
}
function flatness(x, from, to) {
  const { p } = power(x, from, to, 2048);
  let lg = 0, ar = 0, c = 0;
  for (let i = 4; i < p.length; i++) { const v = p[i] + 1e-24; lg += Math.log(v); ar += v; c++; }
  return Math.exp(lg / c) / (ar / c);
}
function centroidOf(p, df, lo = 60) {
  let t = 0, c = 0;
  for (let i = 1; i < p.length; i++) { const f = i * df; if (f < lo) continue; t += p[i]; c += f * p[i]; }
  return t ? c / t : NaN;
}

/**
 * @param {ArrayLike<number>} L @param {ArrayLike<number>} R @param {number} sr
 * @param {{onsets?: number[]}} [hint] known strike onsets (our recipes know them)
 */
export function measure(L, R, sr = 48000, hint = {}) {
  const n = L.length;
  const m = Float64Array.from(L, (v, i) => 0.5 * (v + R[i]));
  const side = Float64Array.from(L, (v, i) => 0.5 * (v - R[i]));
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const tp = Math.max(truePeak(L), truePeak(R));
  const lu = loudness(L, R, sr);

  // Envelope, 10 ms RMS at 5 ms hops for analysis and 10 ms hops for plots.
  const coarse = envelope(m, sr, 0.01, 0.005);
  let pk = 0, pi = 0;
  coarse.env.forEach((v, i) => { if (v > pk) { pk = v; pi = i; } });
  const envDb = coarse.env.map((v) => db20(v / pk));
  // The noise floor: the quietest 50 ms after the peak (a file may end in
  // dither or room tone); decay times stop there.
  let floor = 0;
  { const w = 10; let best = Infinity; for (let i = pi; i + w < envDb.length; i++) { let s = 0; for (let k = 0; k < w; k++) s += envDb[i + k]; best = Math.min(best, s / w); } floor = Number.isFinite(best) ? best : -120; }
  const firstAt = (() => { const k = envDb.findIndex((v) => v > -40); return k < 0 ? 0 : k * coarse.hop; })();
  const lastAbove = (thr) => { for (let i = envDb.length - 1; i >= 0; i--) if (envDb[i] > thr) return i * coarse.hop; return 0; };

  // Onsets: a rise of ≥ 6 dB within 15 ms in a 2.5 ms envelope, to a level
  // within 30 dB of the peak, at least 40 ms after the previous one.
  const fine = envelope(m, sr, 0.0025, 0.00125);
  const fineDb = fine.env.map((v) => db20(v / pk));
  let onsets = hint.onsets ? [...hint.onsets] : [];
  if (!hint.onsets) {
    const look = Math.round(0.015 / fine.hop), gap = Math.round(0.04 / fine.hop);
    let last = -gap;
    for (let i = look; i < fineDb.length; i++) {
      const before = Math.min(...fineDb.slice(i - look, i - look + 3));
      if (fineDb[i] > -30 && fineDb[i] - before >= 6 && i - last >= gap) {
        let j = i - look; while (j < i && fineDb[j] < fineDb[i] - 20) j++;
        onsets.push(j * fine.hop); last = i;
      }
    }
    if (!onsets.length) onsets = [firstAt];
  }
  const s0 = Math.round(onsets[0] * sr);

  // Attack of the first strike.
  const a0 = Math.floor(onsets[0] / fine.hop), a1 = Math.min(fine.env.length, a0 + Math.round(Math.min(0.15, (onsets[1] ?? 1e9) - onsets[0]) / fine.hop));
  let apk = 0, api = a0;
  for (let i = a0; i < a1; i++) if (fine.env[i] > apk) { apk = fine.env[i]; api = i; }
  let i10 = a0; while (i10 < api && fine.env[i10] < 0.1 * apk) i10++;
  let i90 = i10; while (i90 < api && fine.env[i90] < 0.9 * apk) i90++;

  // Decay from the overall peak.
  const tTo = (thr) => { for (let i = pi; i < envDb.length; i++) if (envDb[i] <= thr) return (i - pi) * coarse.hop; return NaN; };
  const seg = (fromDb, toDb, t0, t1) => {
    const xs = [], ys = [];
    for (let i = pi; i < envDb.length; i++) {
      const t = (i - pi) * coarse.hop, v = envDb[i];
      if (t0 !== undefined && (t < t0 || t > t1)) continue;
      if (fromDb !== undefined && (v > fromDb || v < toDb)) continue;
      if (v < floor + 6) continue;
      xs.push(t); ys.push(v);
    }
    return fit(xs, ys);
  };
  const first100 = seg(undefined, undefined, 0.005, 0.1);
  const mid = seg(-20, -40);
  const late = seg(-40, -60);
  const lastOnset = onsets[onsets.length - 1];

  // Plot track: 10 ms steps, down to −80 dB.
  const envPlot = [];
  for (let i = 0; i < envDb.length; i += 2) envPlot.push(Math.max(-80, Math.round(envDb[i])));

  // Whole-sound spectrum.
  const whole = power(m, 0, n);
  const df = sr / whole.n;
  let tot = 0;
  const above = { 2000: 0, 4000: 0, 6000: 0, 8000: 0, 12000: 0 };
  const octaves = [125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const oct = octaves.map(() => 0);
  for (let i = 1; i < whole.p.length; i++) {
    const f = i * df, v = whole.p[i]; if (f < 20) continue;
    tot += v;
    for (const k of Object.keys(above)) if (f >= +k) above[k] += v;
    octaves.forEach((fc, j) => { if (f >= fc / Math.SQRT2 && f < fc * Math.SQRT2) oct[j] += v; });
  }
  let acc = 0, roll95 = 0;
  for (let i = 1; i < whole.p.length; i++) { if (i * df < 20) continue; acc += whole.p[i]; if (acc >= 0.95 * tot) { roll95 = i * df; break; } }
  const octMax = Math.max(...oct);

  // Centroid over time, from the first onset.
  const slices = [[0, 0.02], [0.02, 0.05], [0.05, 0.1], [0.1, 0.2], [0.2, 0.4], [0.4, 0.8], [0.8, 1.6]];
  const centroidTrack = slices.map(([a, b]) => {
    const from = s0 + Math.round(a * sr), to = Math.min(n, s0 + Math.round(b * sr));
    if (to - from < 0.01 * sr) return null;
    const sp = power(m, from, to, 8192);
    let e = 0; for (const v of sp.p) e += v;
    if (db10(e / (to - from)) < db20(pk) * 2 - 60) return null; // under −60 dB: nothing to read
    return Math.round(centroidOf(sp.p, sr / sp.n));
  });

  // Partials of the first strike: up to the next onset or 250 ms.
  const winEnd = Math.min(n, s0 + Math.round(Math.min(0.25, (onsets[1] ?? 1e9) - onsets[0]) * sr));
  const firstLen = Math.max(winEnd, s0 + Math.round(0.06 * sr)) - s0;
  const first = power(m, s0, s0 + firstLen, 1 << 16);
  const dfp = sr / first.n;
  const pdb = Array.from(first.p, db10);
  const top = Math.max(...pdb);
  let peaks = [];
  for (let i = 3; i < pdb.length - 3; i++) {
    const f = i * dfp; if (f < 100 || f > 18000) continue;
    if (pdb[i] > pdb[i - 1] && pdb[i] >= pdb[i + 1] && pdb[i] > top - 50) {
      // A partial stands ≥ 10 dB above the spectrum 3 % away on both sides.
      // (or beyond the window's main lobe, whichever is wider).
      const k = Math.max(4, Math.round(Math.max(0.03 * f, (2.5 * sr) / firstLen) / dfp));
      const lo = Math.min(...pdb.slice(Math.max(0, i - k), Math.max(1, i - k + 3))), hi = Math.min(...pdb.slice(i + k - 2, i + k + 1));
      if (pdb[i] - Math.max(lo, hi) < 10) continue;
      const y0 = pdb[i - 1], y1 = pdb[i], y2 = pdb[i + 1];
      const d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 || 1);
      peaks.push({ f: (i + d) * dfp, dB: y1 - top, i });
    }
  }
  peaks.sort((a, b) => b.dB - a.dB);
  const kept = [];
  for (const p of peaks) if (kept.every((q) => Math.abs(q.f - p.f) > Math.max(30, 0.02 * q.f))) kept.push(p);
  peaks = kept.slice(0, 10).sort((a, b) => a.f - b.f);
  const strong = peaks.filter((p) => p.dB > -20);
  const f0 = (strong[0] ?? peaks[0])?.f ?? NaN;

  // Each partial's envelope over the whole sound: Goertzel magnitude in
  // 30 ms Hann frames, 5 ms hop. T60 from a fit while ≥ 6 dB over its own
  // floor; beating as the detrended envelope's peak-to-peak in dB and its
  // main period.
  const track = (f) => {
    const W = Math.round(0.03 * sr), H = Math.round(0.005 * sr);
    const out = [];
    // With known onsets (our recipes), a partial is followed only until the
    // next strike, which would otherwise read as the same partial ringing.
    const end = hint.onsets && onsets[1] !== undefined ? Math.min(n, Math.round(onsets[1] * sr)) : n;
    for (let s = s0; s + W < end; s += H) {
      let re = 0, im = 0;
      for (let i = 0; i < W; i++) { const w = 0.5 - 0.5 * Math.cos((TAU * i) / (W - 1)); const ph = (TAU * f * i) / sr; re += m[s + i] * w * Math.cos(ph); im -= m[s + i] * w * Math.sin(ph); }
      out.push(Math.hypot(re, im));
    }
    return { mag: out, hop: H / sr };
  };
  let partialE = 0, inhE = 0;
  const partials = peaks.map((p) => {
    const ratio = p.f / f0, near = Math.max(1, Math.round(ratio)), cents = 1200 * Math.log2(ratio / near);
    const e = 10 ** (p.dB / 10); partialE += e; if (Math.abs(cents) > 30 && ratio > 1.05) inhE += e;
    const { mag, hop } = track(p.f);
    const mx = Math.max(...mag), ti = mag.indexOf(mx);
    const dbs = mag.map((v) => db20(v / mx));
    const fl = Math.min(...dbs.slice(ti));
    const xs = [], ys = [];
    for (let i = ti; i < dbs.length; i++) { if (dbs[i] < Math.max(-50, fl + 8)) break; xs.push(i * hop); ys.push(dbs[i]); }
    const f1 = fit(xs, ys);
    let rise = ti; while (rise > 0 && mag[rise - 1] > 0.1 * mx && mag[rise - 1] < mag[rise] * 1.0001) rise--;
    let beatPP = null, beatHz = null;
    if (xs.length > 12 && !(hint.onsets && onsets[1] !== undefined)) {
      const res = ys.map((y, k) => y - (f1.intercept + f1.slope * xs[k]));
      beatPP = Math.max(...res) - Math.min(...res);
      // Main period: mean distance between upward zero crossings of the residual.
      const ups = []; for (let k = 1; k < res.length; k++) if (res[k - 1] < 0 && res[k] >= 0) ups.push(xs[k]);
      if (ups.length >= 3) beatHz = (ups.length - 1) / (ups[ups.length - 1] - ups[0]);
    }
    return { hz: Math.round(p.f), dB: r1(p.dB), ratio: r3(ratio), cents: Math.round(cents), peakMs: Math.round(ti * hop * 1000), riseMs: Math.round((ti - rise) * hop * 1000), t60: r3(f1.slope < 0 ? -60 / f1.slope : NaN), fitR2: r3(f1.r2), beatPPdB: r1(beatPP), beatHz: r1(beatHz) };
  });

  // Pitch track: the strongest frequency (> 100 Hz) in 20 ms frames, every
  // 10 ms for the first 300 ms after the onset (a gliding bubble or drop).
  const pitchTrackHz = [];
  for (let t = 0; t < 0.3; t += 0.01) {
    const from = s0 + Math.round(t * sr), to = from + Math.round(0.02 * sr);
    if (to > n) break;
    const sp = power(m, from, to, 8192), d = sr / sp.n;
    let bi = 0, bv = 0; for (let i = Math.ceil(100 / d); i < sp.p.length; i++) if (sp.p[i] > bv) { bv = sp.p[i]; bi = i; }
    let e = 0; for (let i = from; i < to; i++) e += m[i] * m[i];
    pitchTrackHz.push(db10(e / (to - from)) - 2 * db20(pk) > -50 ? Math.round(bi * d) : null);
  }

  // The main pitch: the lowest strong partial; a sound with no partial
  // within 20 dB of its spectrum's top (a gliding pop or bubble) gets the
  // median of its pitch track instead.
  const track0 = pitchTrackHz.filter((v) => v).sort((a, b) => a - b);
  const mainPitch = strong.length ? f0 : track0.length ? track0[Math.floor(track0.length / 2)] : NaN;

  // Does the brightness last? Energy share above 2 kHz from 0.3 to 0.8 s
  // after the first onset, against the whole sound's share.
  let above2kLate = null;
  { const from = s0 + Math.round(0.3 * sr), to = Math.min(n, s0 + Math.round(0.8 * sr));
    if (to - from > 0.1 * sr) {
      const sp = power(m, from, to, 1 << 15), d = sr / sp.n; let all = 0, hi = 0, e = 0;
      for (let i = 1; i < sp.p.length; i++) { if (i * d < 20) continue; all += sp.p[i]; if (i * d >= 2000) hi += sp.p[i]; }
      for (let i = from; i < to; i++) e += m[i] * m[i];
      if (db10(e / (to - from)) - 2 * db20(pk) > -60) above2kLate = db10(hi / all);
    } }

  // Noise share in the body (onset + 20 ms … + 300 ms): power outside
  // ±max(15 Hz, 1 %) of the detected partials.
  const bodyFrom = s0 + Math.round(0.02 * sr), bodyTo = Math.min(n, s0 + Math.round(0.3 * sr));
  let noiseShare = null;
  if (bodyTo - bodyFrom > 0.05 * sr && peaks.length) {
    const sp = power(m, bodyFrom, bodyTo, 1 << 15), d = sr / sp.n;
    let all = 0, ton = 0;
    for (let i = 1; i < sp.p.length; i++) {
      const f = i * d; if (f < 60) continue;
      all += sp.p[i];
      if (peaks.some((q) => Math.abs(f - q.f) <= Math.max(15, 0.01 * q.f))) ton += sp.p[i];
    }
    noiseShare = all ? 1 - ton / all : null;
  }

  // Stereo: whole, first 100 ms after the onset, and after −30 dB.
  const corr = (a, b) => { let lr = 0, ll = 0, rr = 0; for (let i = a; i < b; i++) { lr += L[i] * R[i]; ll += L[i] ** 2; rr += R[i] ** 2; } return ll && rr ? lr / Math.sqrt(ll * rr) : null; };
  const t30 = tTo(-30);
  const lateFrom = Number.isFinite(t30) ? Math.round((pi * coarse.hop + t30) * sr) : n;
  let se = 0, me = 0; for (let i = 0; i < n; i++) { se += side[i] ** 2; me += m[i] ** 2; }

  return {
    lengthS: r3(n / sr), sampleRate: sr,
    peakDb: r1(db20(peak)), truePeakDb: r1(db20(tp)),
    lufsM: r1(lu.momentaryMax), lufsI: r1(lu.integrated),
    leadInMs: Math.round(firstAt * 1000),
    audibleS: r3(lastAbove(Math.max(-60, floor + 6)) - firstAt),
    floorDb: r1(floor),
    onsetsMs: onsets.map((t) => Math.round(t * 1000)),
    strikes: onsets.length,
    gestureMs: Math.round((lastOnset - onsets[0]) * 1000),
    riseMs: r1((i90 - i10) * fine.hop * 1000),
    toPeakMs: r1((api - a0) * fine.hop * 1000),
    attackFlatnessDb: r1(db10(flatness(m, s0, s0 + Math.round(0.008 * sr)))),
    t20: r3(tTo(-20)), t40: r3(tTo(-40)), t60: r3(tTo(-60)),
    decayFirst100: Math.round(first100.slope), decay20to40: Math.round(mid.slope), decay40to60: Math.round(late.slope),
    envPlot,
    centroidHz: Math.round(centroidOf(whole.p, df, 20)), rolloff95Hz: Math.round(roll95),
    above2k: r1(db10(above[2000] / tot)), above2kLate: r1(above2kLate), above4k: r1(db10(above[4000] / tot)), above6k: r1(db10(above[6000] / tot)), above8k: r1(db10(above[8000] / tot)), above12k: r1(db10(above[12000] / tot)),
    octaveBandsDb: Object.fromEntries(octaves.map((fc, j) => [fc, r1(db10(oct[j] / octMax))])),
    centroidTrack: Object.fromEntries(slices.map(([a, b], j) => [`${a * 1000}-${b * 1000}`, centroidTrack[j]])),
    f0Hz: Math.round(mainPitch), partials, pitchTrackHz,
    inharmonicShare: r3(inhE / (partialE || 1)),
    noiseShare: r3(noiseShare),
    lrCorr: r3(corr(0, n)), lrCorrEarly: r3(corr(s0, Math.min(n, s0 + Math.round(0.1 * sr)))), lrCorrLate: r3(lateFrom < n - 0.05 * sr ? corr(lateFrom, n) : null),
    sideToMidDb: r1(db10(se / (me || 1))),
  };
}

if (process.argv[2] === '--stdin') {
  const name = process.argv[3] ?? 'sound';
  const buf = readFileSync(0);
  const f = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
  const L = new Float32Array(f.length / 2), R = new Float32Array(f.length / 2);
  for (let i = 0; i < L.length; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; }
  process.stdout.write(JSON.stringify({ name, ...measure(L, R, 48000) }) + '\n');
}
