#!/usr/bin/env node
// Measures our sounds (production's soundSynth.ts as is, and this round's
// sets) with measure.mjs and sets them beside the macOS measurements in
// macos-measurements.json, which the same measure.mjs produced on a Mac.
//
//   node compare.mjs                 # the comparison table, both lengths
//   node compare.mjs --json <file>   # also every number as JSON
//
// The summary columns are the ones research.md argues from:
//   f0       the main pitch (the strongest partial of the first strike)
//   tick     spectral centroid of the first 20 ms: a bright strike or a sine
//   bloom    when the fundamental peaks after the onset (Glass swells in)
//   upper    median T60 of the partials above 1.5× (within 40 dB) ÷ the
//            fundamental's T60, read for single strikes only
//   >2k >6k  energy share above 2 and 6 kHz
//   late2k   energy share above 2 kHz 0.3–0.8 s after the onset: does the
//            brightness last (robust where `upper` cannot be read: a later
//            strike cuts a partial's track short)
//   t60      overall time to −60 dB from the peak
//   strikes  onsets (ours from the recipe, the Mac's detected)
//   corr     L/R correlation in the first 100 ms and after −30 dB
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure } from './measure.mjs';
import { SETS, LENGTHS, renderCandidate, candidateStrikes } from './candidates.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** The few numbers the comparison argues from. */
export function summary(o) {
  const fund = o.partials.find((p) => p.ratio === 1) ?? o.partials[0];
  const ups = o.partials.filter((p) => p.ratio > 1.5 && p.dB > -40 && p.t60 && fund?.t60).map((p) => p.t60 / fund.t60).sort((a, b) => a - b);
  const median = ups.length ? ups[Math.floor(ups.length / 2)] : null;
  return {
    f0: o.f0Hz ?? null,
    tick: o.centroidTrack['0-20'],
    bloomMs: fund?.peakMs ?? null,
    upper: median === null || o.strikes > 1 ? null : Math.round(median * 100) / 100,
    above2k: o.above2k, above6k: o.above6k, late2k: o.above2kLate,
    t60: o.t60, strikes: o.strikes,
    corrEarly: o.lrCorrEarly, corrLate: o.lrCorrLate,
    lufsM: o.lufsM, truePeakDb: o.truePeakDb,
  };
}

/** The reference sounds the page and research.md compare against. */
export const REFERENCES = ['Glass', 'Ping', 'Tink', 'Submarine', 'Sosumi', 'Hero', 'Funk', 'Pop', 'Purr', 'Blow'];

export async function measureAll() {
  const prod = await import(resolve(here, '../../../../web/src/app/soundSynth.ts'));
  const ours = {};
  for (const id of prod.soundIds) for (const len of ['short', 'long']) {
    const r = prod.renderSound(id, len);
    ours[`current/${id}/${len}`] = measure(r.left, r.right, 48000, { onsets: prod.soundStrikes(id, len).map((s) => s.at) });
    for (const set of SETS) {
      const c = renderCandidate(set.id, id, len);
      ours[`${set.id}/${id}/${len}`] = measure(c.left, c.right, 48000, { onsets: candidateStrikes(set.id, id, len).map((s) => s.at) });
    }
  }
  const mac = JSON.parse(readFileSync(join(here, 'macos-measurements.json'), 'utf8')).sounds;
  return { ours, mac, ids: prod.soundIds };
}

if (process.argv[1]?.endsWith('compare.mjs')) {
  const args = process.argv.slice(2);
  const { ours, mac } = await measureAll();
  const cols = ['f0', 'tick', 'bloomMs', 'upper', 'above2k', 'late2k', 'above6k', 't60', 'strikes', 'corrEarly', 'corrLate', 'lufsM', 'truePeakDb'];
  console.log(['sound', ...cols].join('\t'));
  for (const name of REFERENCES) console.log([`macOS ${name}`, ...cols.map((c) => summary(mac[name])[c])].join('\t'));
  for (const [k, o] of Object.entries(ours)) console.log([k, ...cols.map((c) => summary(o)[c])].join('\t'));
  const i = args.indexOf('--json');
  if (i >= 0) writeFileSync(args[i + 1], JSON.stringify({ ours, lengths: LENGTHS }, null, 1));
}
