// node check.mjs <offline.html> <out-dir> [--quick]
// Authored synthetic check of the built round, not a host-backed test.
//  1. Sounds, in Node: every render of the current set (production's
//     soundSynth.ts) and of A, B and C, both lengths, through measure.mjs:
//     −17 LUFS momentary maximum ±0.3 LU (loudness-matched), true peak under
//     −2.9 dBFS, no clipped sample, the last 50 ms under −50 dBFS; the
//     candidates' tails ring out (no render's −20…−40 dB decay steeper
//     than −230 dB/s, and each set's median per length at most −130 dB/s,
//     where the current short sounds' median is about −240) and each set does what its line says: A and B keep the
//     production strike count, C strikes once; A and B sit at least ten
//     semitones under the current pitch and C at most 700 Hz (glass, metal,
//     ice, wood);
//     B and C's first 20 ms are brighter than A's for glass, ice and tubes.
//  2. The round directory holds no audio, image or HTML file and nothing over
//     100 KB: the page renders every sound from its recipe. The macOS
//     measurements are numbers only: no array in them is longer than the
//     10 ms envelope of the longest sound (2.2 s, 220 steps).
//  3. Headless Chromium at 1440 × 900 and 390 × 844, Päivä and Yö, every
//     direction: the shared picker contract; ten rows; every row's current
//     and candidate waveform drawn (ink on the canvas); every row's target
//     block: a four-column table (metric, current, candidate, target) whose
//     candidate column is this direction's, and both plots drawn with the
//     candidate's and the reference's traces; the reference panel with its
//     five gaps and eight sounds; adjacency: each ▶ sits
//     beside its own waveform (gap 0–12 px, vertically overlapping), and on
//     the desktop a row's name, two cells and actions share one line; no
//     horizontal overflow.
//  4. At 1440 Päivä: ▶ Nykyinen and ▶ candidate play the right render (set,
//     sound, length, frame count, and a checksum equal to the Node render);
//     Vertaa plays current then candidate; the other-set buttons; the length
//     toggle switches to the long renders; the volume slider sets
//     production's squared gain; Soita kaikki starts the column. No external
//     request, a clean console.
// Screenshots: <out-dir>/<direction>-<width>-<theme>.png.
import { createRequire } from 'node:module';
import { dirname, resolve, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { checkPicker } from '../../picker-check.mjs';
import { measure } from './measure.mjs';
import { SETS, renderCandidate, candidateStrikes, LENGTHS } from './candidates.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(here, '../../../../web/package.json'));
const { chromium } = require('playwright');
const round = '2026-11-29-aanet-laatu-2';
const [input, out, flag] = process.argv.slice(2);
if (!input || !out) { console.error('usage: node check.mjs <offline.html> <out-dir> [--quick]'); process.exit(2); }
const quick = flag === '--quick';
mkdirSync(out, { recursive: true });
let checks = 0; const errors = []; const external = [];
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// ---- 1. Sounds ----
const prod = await import(resolve(here, '../../../../web/src/app/soundSynth.ts'));
const ids = prod.soundIds;
const renderOf = (set, id, len) => (set === 'current' ? prod.renderSound(id, len) : renderCandidate(set, id, len));
const strikesOf = (set, id, len) => (set === 'current' ? prod.soundStrikes(id, len) : candidateStrikes(set, id, len));
const checksum = (r) => { let s = 0; for (let i = 0; i < r.left.length; i += 97) s += r.left[i] + r.right[i]; return s; };
const M = {};
for (const set of ['current', ...SETS.map((s) => s.id)]) for (const id of ids) for (const len of ['short', 'long']) {
  const r = renderOf(set, id, len), a = measure(r.left, r.right, 48000, { onsets: strikesOf(set, id, len).map((x) => x.at) });
  const k = `${set}/${id}/${len}`;
  M[k] = a;
  ok(Math.abs(a.lufsM + 17) <= 0.3, `${k}: loudness ${a.lufsM} LUFS`);
  ok(a.truePeakDb <= -2.9, `${k}: true peak ${a.truePeakDb}`);
  let clipped = 0, tail = 0;
  for (let i = 0; i < r.left.length; i++) if (Math.abs(r.left[i]) >= 0.999 || Math.abs(r.right[i]) >= 0.999) clipped++;
  for (let i = r.left.length - 2400; i < r.left.length; i++) tail = Math.max(tail, Math.abs(r.left[i]), Math.abs(r.right[i]));
  eq(clipped, 0, `${k}: no clipped samples`);
  ok(20 * Math.log10(tail || 1e-12) < -50, `${k}: tail ${20 * Math.log10(tail)} dBFS`);
  if (set !== 'current') {
    ok(a.decay20to40 === null || a.decay20to40 > -230, `${k}: no choked tail (${a.decay20to40} dB/s)`);
    eq(r.left.length, Math.round(LENGTHS[len] * 48000), `${k}: length`);
  }
}
for (const set of ['A', 'B', 'C']) for (const len of ['short', 'long']) {
  const v = ids.map((id) => M[`${set}/${id}/${len}`].decay20to40).filter((x) => x !== null).sort((a, b) => a - b);
  ok(v[Math.floor(v.length / 2)] > -130, `${set}/${len}: median −20…−40 dB decay ${v[Math.floor(v.length / 2)]} dB/s`);
}
// Each set does what its line says.
const pitched = ['kalimba', 'marimba', 'vibrafoni', 'tunnus-puu', 'lasit', 'tuulikello', 'jaapuikot'];
for (const id of ids) for (const len of ['short', 'long']) {
  const cur = M[`current/${id}/${len}`];
  // Production's bubbles add strikes in the long length (5 / 7); the
  // candidates keep the four of the long-standing recipe in both.
  for (const set of ['A', 'B']) eq(M[`${set}/${id}/${len}`].strikes, id === 'kuplat' ? 4 : cur.strikes, `${set}/${id}/${len}: keeps the production gesture`);
  eq(M[`C/${id}/${len}`].strikes, 1, `C/${id}/${len}: one strike`);
  if (pitched.includes(id)) {
    for (const set of ['A', 'B']) {
      const semis = 12 * Math.log2(cur.f0Hz / M[`${set}/${id}/${len}`].f0Hz);
      ok(semis >= 9.9, `${set}/${id}/${len}: ${semis.toFixed(1)} semitones under the current pitch`);
    }
    // C keeps one note of the gesture, not always the first: it sits in the
    // reference register instead (Glass 390, Ping 524, Tink 698 Hz).
    ok(M[`C/${id}/${len}`].f0Hz <= 700, `C/${id}/${len}: pitch ${M[`C/${id}/${len}`].f0Hz} Hz in the reference register`);
  }
  if (['lasit', 'jaapuikot', 'tuulikello'].includes(id)) for (const set of ['B', 'C']) {
    const a = M[`A/${id}/${len}`].centroidTrack['0-20'], b = M[`${set}/${id}/${len}`].centroidTrack['0-20'];
    ok(b > 1.5 * a, `${set}/${id}/${len}: strike brighter than A (${b} vs ${a} Hz)`);
  }
}

// ---- 2. Round directory ----
for (const f of readdirSync(here)) {
  ok(!['.wav', '.mp3', '.ogg', '.opus', '.flac', '.png', '.jpg', '.jpeg', '.avif', '.html'].includes(extname(f).toLowerCase()), `${f}: no audio, image or HTML`);
  ok(statSync(join(here, f)).size <= 100 * 1024, `${f}: under 100 KB`);
}
{
  const longest = (v) => (Array.isArray(v) ? Math.max(v.length, ...v.map(longest)) : v && typeof v === 'object' ? Math.max(0, ...Object.values(v).map(longest)) : 0);
  ok(longest(JSON.parse(readFileSync(join(here, 'macos-measurements.json'), 'utf8'))) <= 220, 'macOS measurements: numbers only, no array longer than the 10 ms envelope of the longest sound (2.2 s)');
}

// ---- 3–4. Browser ----
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? { executablePath: process.env.PROTO_CHROMIUM } : {});
const html = readFileSync(input, 'utf8');
async function open(width, height, query = '') {
  const phone = width < 600;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('http://prototype.test/')) return r.fulfill({ contentType: 'text/html', body: html });
    if (u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    external.push(u); return r.abort();
  });
  await page.goto('http://prototype.test/' + query);
  await page.locator('.al-row').first().waitFor();
  return page;
}
const ready = async (page) => { await page.waitForFunction(() => { const w = [...document.querySelectorAll('[data-wave]')]; return w.length === 20 && w.every((c) => c.hasAttribute('data-ready')); }, null, { timeout: 30000 }); };
const pick = async (page, d) => { await page.locator('.proto-picker-item').nth(d).click(); await page.locator(`.al-page[data-direction="${d}"]`).waitFor(); await ready(page); };
const inked = (page) => page.locator('[data-wave]').evaluateAll((cs) => cs.map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (c.width * c.height); }));

// A ▶ belongs to the waveform beside it; on the desktop the row reads as one line.
async function adjacent(page, tag, desktop) {
  const res = await page.evaluate((desktop) => [...document.querySelectorAll('.al-row')].map((row) => {
    const cells = [...row.querySelectorAll('.al-cell-body')].map((b) => { const btn = b.querySelector('button').getBoundingClientRect(), w = b.querySelector('canvas').getBoundingClientRect(); return { gap: w.left - btn.right, overlap: Math.min(btn.bottom, w.bottom) - Math.max(btn.top, w.top) }; });
    const parts = ['.al-id', '.al-cell[data-set="current"]', '.al-cell:not([data-set="current"])', '.al-actions'].map((s) => row.querySelector(s).getBoundingClientRect());
    const oneLine = parts.every((p, i) => i === 0 || (p.left >= parts[i - 1].right - 0.5 && p.top < parts[0].bottom && p.bottom > parts[0].top));
    const inside = parts.every((p) => p.right <= row.getBoundingClientRect().right + 0.5);
    return { cells, oneLine: desktop ? oneLine : true, inside };
  }), desktop);
  for (const [i, r] of res.entries()) {
    for (const c of r.cells) ok(c.gap >= 0 && c.gap <= 12 && c.overlap > 10, `${tag} row ${i}: ▶ beside its waveform ${JSON.stringify(c)}`);
    ok(r.oneLine, `${tag} row ${i}: one line on the desktop`);
    ok(r.inside, `${tag} row ${i}: parts inside the row`);
  }
}

try {
  const names = ['A', 'B', 'C'];
  for (const [width, height] of quick ? [[1440, 900]] : [[1440, 900], [390, 844]]) for (const theme of quick ? ['light'] : ['light', 'dark']) {
    const page = await open(width, height, `?theme=${theme}`);
    await checkPicker(page, round);
    checks++;
    eq(await page.evaluate(() => document.documentElement.dataset.theme), theme, `${width} ${theme}: theme from ?theme=`);
    for (let d = 0; d < 3; d++) {
      const tag = `${names[d]} ${width} ${theme}`;
      await pick(page, d);
      eq(await page.locator('.al-row').count(), 10, `${tag}: ten rows`);
      eq(await page.locator(`.al-cell[data-set="${names[d]}"]`).count(), 10, `${tag}: candidate cells`);
      const ink = await inked(page);
      ok(ink.every((v) => v > 0.01), `${tag}: every waveform drawn ${ink.map((v) => v.toFixed(2))}`);
      const targets = await page.locator('.al-target').evaluateAll((ts) => ts.map((t) => ({
        head: [...t.querySelectorAll('thead th')].map((th) => th.textContent),
        rows: t.querySelectorAll('tbody tr').length,
        cells: [...t.querySelectorAll('tbody td')].map((td) => td.textContent),
        paths: [...t.querySelectorAll('svg path')].map((p) => (p.getAttribute('d') || '').length),
        plotsVisible: [...t.querySelectorAll('svg')].every((s) => s.getBoundingClientRect().width > 80),
      })));
      eq(targets.length, 10, `${tag}: ten target blocks`);
      for (const [i, t] of targets.entries()) {
        eq(t.head.length, 4, `${tag} target ${i}: four columns`);
        ok(t.head[2].startsWith(names[d]) && t.head[3].startsWith('Tavoite: '), `${tag} target ${i}: columns ${t.head}`);
        eq(t.rows, 6, `${tag} target ${i}: six metrics`);
        ok(t.cells.every((c) => c.trim().length > 0), `${tag} target ${i}: every cell filled`);
        ok(t.paths.filter((n) => n > 10).length >= 4, `${tag} target ${i}: both plots drawn with both traces ${t.paths}`);
        ok(t.plotsVisible, `${tag} target ${i}: plots visible`);
      }
      eq(await page.locator('.al-gaps li').count(), 5, `${tag}: five measured gaps`);
      eq(await page.locator('.al-ref-table tbody tr').count(), 8, `${tag}: eight reference sounds`);
      await adjacent(page, tag, width > 600);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no horizontal overflow`);
      ok((await page.locator('.al-lines li[aria-current]').innerText()).startsWith(names[d]), `${tag}: current direction line`);
      await page.screenshot({ path: `${out}/${names[d]}-${width}-${theme}.png`, fullPage: d === 1 && width === 1440 });
    }
    await page.close();
  }

  // Interactions at 1440 Päivä, in B.
  const page = await open(1440, 900, '?theme=light');
  await pick(page, 1);
  const last = () => page.evaluate(() => window.__plays.at(-1));
  const count = () => page.evaluate(() => window.__plays.length);
  const node = (set, id, len) => ({ frames: renderOf(set, id, len).left.length, checksum: checksum(renderOf(set, id, len)) });
  const same = (p, set, id, len, m) => {
    const n = node(set, id, len);
    eq([p.set, p.id, p.length, p.frames], [set, id, len, n.frames], `${m}: plays ${set}/${id}/${len}`);
    ok(Math.abs(p.checksum - n.checksum) < 1e-3, `${m}: the page's render equals Node's`);
  };
  await page.getByTestId('play-current-kalimba').click(); same(await last(), 'current', 'kalimba', 'short', '▶ Nykyinen');
  ok(Math.abs((await last()).gain - 0.49) < 1e-9, 'default volume 70 % → gain 0.49');
  await page.getByTestId('play-B-lasit').click(); same(await last(), 'B', 'lasit', 'short', '▶ B');
  {
    const cells = await page.getByTestId('target-lasit').locator('tbody tr').first().locator('td').allTextContents();
    const want = (k) => `${M[k].f0Hz.toLocaleString('fi-FI')} Hz`;
    eq(cells.map((c) => c.replace(/\s/g, ' ')), [want('current/lasit/short'), want('B/lasit/short'), '390 Hz'].map((c) => c.replace(/\s/g, ' ')), 'Lasit target: the page shows the Node-measured pitches and Glass');
  }
  await page.getByTestId('other-A-jaapuikot').click(); same(await last(), 'A', 'jaapuikot', 'short', '▶ A in B');
  await page.getByTestId('other-C-kulho').click(); same(await last(), 'C', 'kulho', 'short', '▶ C in B');
  const before = await count();
  await page.getByTestId('compare-tunnus-puu').click();
  await page.waitForTimeout(100);
  same(await last(), 'current', 'tunnus-puu', 'short', 'Vertaa first');
  await page.waitForFunction((n) => window.__plays.length >= n + 2, before, { timeout: 5000 });
  same(await last(), 'B', 'tunnus-puu', 'short', 'Vertaa second');
  ok(await page.locator('.se-emblem[data-emblem="tunnus-puu"][data-active]').count() === 1, 'the playing sound\'s emblem ripples');
  await page.locator('.al-seg button[data-length="long"]').click();
  await ready(page);
  await page.getByTestId('play-B-pisara').click(); same(await last(), 'B', 'pisara', 'long', 'Pitkä');
  await page.getByTestId('play-current-pisara').click(); same(await last(), 'current', 'pisara', 'long', 'Pitkä current');
  await page.getByTestId('volume').fill('40');
  await page.getByTestId('play-B-kuplat').click();
  ok(Math.abs((await last()).gain - 0.16) < 1e-9, 'volume 40 % → gain 0.16');
  await page.getByTestId('column-B').click();
  await page.waitForTimeout(100);
  same(await last(), 'B', 'kalimba', 'long', 'Soita kaikki starts with the first sound');
  await adjacent(page, 'B 1440 long', true);
  await page.close();
} finally {
  await browser.close();
}
eq(external, [], 'no external requests');
eq(errors, [], 'clean console');
console.log(`check ok: ${checks} checks, screenshots in ${out}`);
