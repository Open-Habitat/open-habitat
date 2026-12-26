// node check-view.mjs <offline.html> <dir> <light|dark> <1280|900|760|390> <1|2|3>
// The parts share nothing, so run them side by side.
// The round as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go). Opens every direction, moment and
// step, checks where window A ends (NOTES.md, "Mihin ikkuna päätyy"), then
// presses every control and reads by hand on one window for the other.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, theme, w, d] = process.argv.slice(2);
const width = Number(w), v = Number(d), small = width < 700;
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
const page = await browser.newPage({viewport: {width, height: small ? 844 : 1000}, hasTouch: small, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce'});
page.setDefaultTimeout(6000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/focus-without-user-activation/.test(m.text())) errors.push(m.text()); });
await page.route('**/*', (r) => {
  const u = r.request().url();
  if (u === 'http://host.test/') return r.fulfill({contentType: 'text/html', body: `<style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe sandbox="allow-scripts" src="${self}/v.html#ah-theme=${theme}"></iframe>`});
  if (u.startsWith(`${self}/v.html`)) return r.fulfill({contentType: 'text/html', headers: {'content-security-policy': csp}, body: html});
  errors.push(`request ${u}`);
  return r.abort();
});
await page.goto('http://host.test/');
const f = page.frameLocator('iframe');
await f.locator('.rp-review').waitFor();
const frame = page.frames()[1];
assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
const show = async (p) => { await frame.evaluate((x) => window.round.show(x), {theme, ...p}); await page.waitForTimeout(160); };
const state = () => frame.evaluate(() => window.round.state());
const win = (n) => f.locator(`.rp-win[data-win="${n}"]`);
const id = (n, t) => win(n).locator(`[data-testid="${t}"]`);
/** What a window shows: its topmost row and offset, end, divider, controls. */
const view = (n) => frame.evaluate((name) => {
  const root = document.querySelector(`.rp-win[data-win="${name}"]`);
  const el = root?.querySelector('.ah-conversation-stream');
  if (!el) return null;
  const box = el.getBoundingClientRect();
  const rows = [...el.querySelectorAll('[data-item],[data-fold]')];
  const top = rows.find((r) => r.getBoundingClientRect().bottom > box.top + 1);
  const since = el.querySelector('[data-rp-since]')?.getBoundingClientRect();
  const say = (t) => root.querySelector(`[data-testid="${t}"]`)?.textContent;
  return {
    top: top?.dataset.item ?? `fold ${top?.dataset.fold}`, off: Math.round(box.top - top.getBoundingClientRect().top),
    end: el.scrollHeight - el.scrollTop - el.clientHeight < 2,
    since: since ? Math.round(since.top - box.top) : null, sinceText: el.querySelector('[data-rp-since] span')?.textContent,
    back: say('rp-back'), down: say('rp-down') ?? say('rp-latest'), folds: [...el.querySelectorAll('.rp-fold span')].map((x) => x.textContent),
    edges: [...el.querySelectorAll('[data-away-unread] [data-item]')].map((x) => x.dataset.item),
  };
}, n);
const atNew = (x, m) => assert.ok(x.since !== null && (Math.abs(x.since - (x.back ? 56 : 8)) <= 2 || x.end), `${m}: at the new, ${JSON.stringify(x)}`);
const stays = (x, row, m, off) => { assert.equal(x.top, row, `${m}: ${JSON.stringify(x)}`); if (off !== undefined) assert.ok(Math.abs(x.off - off) <= 2, `${m} offset ${x.off}`); };

const moments = await frame.evaluate(() => window.round.moments);
const ends = {};
for (const m of moments) for (let s = 0; s < m.steps.length; s++) {
  await show({v, at: m.at, step: s, win: 'A'});
  const tag = `${v}-${m.at}-${s}`;
  ends[tag] = await view('A');
  assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} overflow`);
  const cut = await frame.evaluate(() => [...document.querySelectorAll('.rp-win .ah-floating-controls button, .rp-top button, .rp-fold, .rp-since, .rp-bar button')].filter((e) => { const r = e.getBoundingClientRect(), p = (e.closest('.rp-box') ?? document.documentElement).getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.left < p.left - 1 || r.right > p.right + 1; }).map((e) => e.textContent));
  assert.deepEqual(cut, [], `${tag} cut`);
  await page.screenshot({path: join(out, `${width}-${theme}-${tag}.png`)});
  if (small && s === m.first) { await show({v, at: m.at, step: s, win: 'B'}); await page.screenshot({path: join(out, `${width}-${theme}-${tag}-B.png`)}); }
}
const E = (v, m, s) => ends[`${v}-${m}-${s}`];
const T = (v, m, s) => `${v} ${m} ${s}`;
{
  const t = (m, s) => T(v, m, s);
  stays(E(v, 'kesken', 0), 'o4', t('kesken', 0), 0);
  if (v === 1) {
    assert.ok(E(1, 'kesken', 1).end && E(1, 'kesken', 1).back && E(1, 'kesken', 1).since === null, t('kesken', 1));
    atNew(E(1, 'kesken', 2), t('kesken', 2));
    assert.match(E(1, 'kesken', 2).back, /Takaisin/);
    assert.ok(E(1, 'eiuutta', 1).end);
    atNew(E(1, 'katsoessa', 1), t('katsoessa', 1)); atNew(E(1, 'valiin', 2), t('valiin', 2)); atNew(E(1, 'yhteys', 2), t('yhteys', 2)); atNew(E(1, 'piteni', 1), t('piteni', 1));
    assert.match(E(1, 'ylhaalla', 2).down, /^Siirry uusiin · 2/);
  } else {
    for (const [m, s] of [['kesken', 1], ['kesken', 2], ['eiuutta', 1], ['katsoessa', 0], ['katsoessa', 1], ['piteni', 1], ['valiin', 2]]) stays(E(v, m, s), 'o4', t(m, s), 0);
    stays(E(v, 'yhteys', 2), 'n1', t('yhteys', 2), 0);
  }
  if (v === 2) {
    assert.match(E(2, 'kesken', 2).down, /^Luit muualla klo 8.52 asti · 2 uutta/);
    assert.match(E(2, 'eiuutta', 1).down, /^Luit muualla loppuun/);
    assert.match(E(2, 'ylhaalla', 2).down, /^Luit muualla klo 8.52 asti · 2 uutta/);
    assert.match(E(2, 'piteni', 1).down, /^Luit muualla klo 8.52 asti · 1 uusi/);
  }
  if (v === 3) {
    assert.deepEqual(E(3, 'kesken', 2).folds, ['Luit muualla · 5 viestiä, klo 8.05–8.52']);
    assert.equal(E(3, 'valiin', 2).folds.length, 2);
    assert.equal(E(3, 'yhteys', 2).folds[0], 'Luit muualla · 4 viestiä, klo 8.16–8.52');
    assert.equal(E(3, 'eiuutta', 1).folds[0], 'Luit muualla · 4 viestiä, klo 8.05–8.40');
  }
  atNew(E(v, 'loppuun', 1), t('loppuun', 1));
  assert.ok(E(v, 'loppuun', 2).end && E(v, 'loppuun', 2).since === null, t('loppuun', 2));
  atNew(E(v, 'uutena', 2), t('uutena', 2)); assert.match(E(v, 'uutena', 2).sinceText, /2\/2 lukematta/);
  for (const s of [0, 1, 2]) stays(E(v, 'ylhaalla', s), 'o2', t('ylhaalla', s), 30);
  assert.deepEqual(E(v, 'valiin', 2).edges, ['n3', 'x1', 'x2']);
  atNew(E(v, 'puhelin', 1), t('puhelin', 1)); assert.deepEqual(E(v, 'puhelin', 1).edges, ['x3']);
  assert.deepEqual(E(v, 'puhelin', 2).edges, ['x1', 'x3']);
  if (v !== 3) assert.equal(await (async () => { await show({v, at: 'valiin', step: 2, win: 'A'}); if (v === 2) { await id('A', 'rp-down').click(); await page.waitForTimeout(200); } await id('A', 'rp-skipped').click(); await page.waitForTimeout(350); return (await view('A')).edges.includes('n3') || (await view('A')).top; })(), true, 'to the skipped one');
}

// By hand: read on B with the wheel, or by scrolling, and look at A.
const readThrough = async (n) => {
  // A message is read by looking at it before scrolling on.
  await page.waitForTimeout(1080);
  for (let i = 0; i < 20; i++) {
    const done = await frame.evaluate((name) => {
      const el = document.querySelector(`.rp-win[data-win="${name}"] .ah-conversation-stream`);
      el.scrollTop += el.clientHeight * 0.8;
      return el.scrollHeight - el.scrollTop - el.clientHeight < 2;
    }, n);
    await page.waitForTimeout(1080);
    if (done) break;
  }
};
const hand = {};
{
  await show({v, at: 'kesken', step: 0, win: small ? 'B' : 'A'});
  await readThrough('B');
  const s = await state();
  assert.deepEqual(s.wins.B.unread, [], `${v} read by hand on B: ${JSON.stringify(s)}`);
  assert.deepEqual(s.wins.A.unread, []);
  if (small) await f.locator('#win-A').click();
  await page.waitForTimeout(400);
  const a = hand[v] = await view('A');
  if (v === 1) assert.ok(a.end); else stays(a, 'o4', 'by hand', 0);
  await page.screenshot({path: join(out, `${width}-${theme}-${v}-hand.png`)});
  // The next step plays on top of what was read by hand.
  await f.locator('#step-1').click(); await f.locator('#step-2').click(); await page.waitForTimeout(450);
  const b = await view('A');
  if (v === 1) { atNew(b, 'by hand, two new'); await id('A', 'rp-back').click(); await page.waitForTimeout(400); stays(await view('A'), 'o4', 'back', 0); }
  if (v === 2) { await id('A', 'rp-down').click(); await page.waitForTimeout(400); atNew(await view('A'), 'down'); }
  if (v === 3) {
    await id('A', 'rp-fold').click(); await page.waitForTimeout(200); stays(await view('A'), 'o4', 'unfolded', 0);
    assert.equal(await win('A').locator('.rp-elsewhere').count(), 5);
    await id('A', 'rp-fold').click(); await page.waitForTimeout(200); stays(await view('A'), 'o4', 'folded', 0);
  }
  // What is read on A goes from B too.
  await page.waitForTimeout(200);
  if (v === 2) { await readThrough('A'); assert.deepEqual((await state()).wins.B.unread, []); }
  // Writing takes one to the end and does not mark what was not on screen.
  await show({v, at: 'ylhaalla', step: 2, win: 'A'});
  assert.ok((await view('A')).down);
  const down = id('A', 'rp-down'); await down.click(); await page.waitForTimeout(400); atNew(await view('A'), `${v} from the table`);
  await show({v, at: 'kesken', step: 2, win: 'A'});
  const field = win('A').locator('.ah-composer textarea, .ah-composer [contenteditable="true"]').first();
  await field.click(); await page.keyboard.type('Otetaan myöhempi juna.'); await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  assert.match(await win('A').textContent(), /Selvä\. Teen niin/);
  // Put back as unread, here and on the other window.
  await show({v, at: 'puhelin', step: 1, win: 'A'});
  await id('A', 'rp-unread-x1').click(); await page.waitForTimeout(1300);
  assert.deepEqual((await state()).wins.A.unread, ['x1', 'x3']); assert.deepEqual((await state()).wins.B.unread, ['x1', 'x3']);
  // The rail follows the other window.
  await show({v, at: 'palkki', step: 0, win: 'A'});
  assert.match(await win('A').locator('a[href="/c/main"]').first().evaluate((e) => e.closest('.ah-list-row').textContent), /Syysretken/);
  await page.screenshot({path: join(out, `${width}-${theme}-${v}-rail-0.png`)});
  await win('A').locator('a[href="/c/main"]').first().click(); await id('A', 'rp-torail').click();
  if (!small) {
    await readThrough('B');
    await win('A').getByText('Luettu').first().waitFor({state: 'attached'}).catch(() => {});
    await page.screenshot({path: join(out, `${width}-${theme}-${v}-rail-read.png`)});
  }
  await show({v, at: 'uutena', step: 1, win: 'A'}); await id('A', 'rp-open').click(); await page.waitForTimeout(200); atNew(await view('A'), 'opened');
  await show({v, at: 'yhteys', step: 1, win: 'A'}); await f.locator('#net-A').click(); await page.waitForTimeout(400);
  if (v === 1) atNew(await view('A'), 'online'); else stays(await view('A'), 'n1', 'online', 0);
}
if (small) await f.locator('#moment').selectOption('ylhaalla');
else { for (const m of moments) await f.locator(`#m-${m.at}`).click(); await f.locator('#theme').click(); await f.locator('#theme').click(); }
for (let i = 0; i < 3; i++) await f.locator('.proto-picker-item').nth(i).click();
assert.deepEqual(errors, []);
if (process.env.PRINT) for (const [k, x] of Object.entries(ends)) console.log(k, JSON.stringify(x));
console.log(`ok ${width} ${theme} ${v}`);
await browser.close();
