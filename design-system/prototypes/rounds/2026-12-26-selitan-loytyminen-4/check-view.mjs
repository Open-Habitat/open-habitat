// node check-view.mjs <offline.html> <new empty dir> [--shots] [--press]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), in both themes and at 1280, 900,
// 760 and 390 px. For every version it measures every cell of the sheet and
// every kind in the real view: the box is whole on its screen, does not cover
// its own control, and its mark reaches the control. --press also presses
// every button of the review page and of every box.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, ...flags] = process.argv.slice(2);
const shots = flags.includes('--shots');
const only = flags.includes('--sheet');
const press = flags.includes('--press');
const pick = (n) => flags.find((f) => f.startsWith(`--${n}=`))?.split('=')[1].split(',');
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
const faults = [];
const sides = {};
const covered = {};
let measured = 0;
let presses = 0;
/** Every pinned box on the page against its own window and control. */
const measure = () => [...document.querySelectorAll('.pn')].map((pn) => {
  const within = pn.parentElement.getBoundingClientRect();
  const el = document.querySelector(`[aria-details="${CSS.escape(pn.querySelector('.pn-box').id)}"]`);
  const b = pn.querySelector('.pn-box').getBoundingClientRect();
  const c = el?.getBoundingClientRect();
  const m = pn.querySelector('.pn-mark').getBoundingClientRect();
  if (!c) return {fault: 'no control'};
  const out = b.left < within.left - 0.5 || b.top < within.top - 0.5 || b.right > within.right + 0.5 || b.bottom > within.bottom + 0.5;
  const seen = {l: Math.max(c.left, within.left), t: Math.max(c.top, within.top), r: Math.min(c.right, within.right), b: Math.min(c.bottom, within.bottom)};
  const on = b.left < seen.r - 0.5 && b.right > seen.l + 0.5 && b.top < seen.b - 0.5 && b.bottom > seen.t + 0.5;
  const large = c.width > b.width + 24 && c.height > b.height + 60;
  const reach = m.left <= seen.r + 4 && m.right >= seen.l - 4 && m.top <= seen.b + 4 && m.bottom >= seen.t - 4;
  const text = pn.querySelector('.pn-text');
  const cut = pn.querySelector('.pn-box').scrollWidth > pn.querySelector('.pn-box').clientWidth + 1;
  return {kind: pn.closest('.ps-cell')?.dataset.kind, side: pn.dataset.side, h: Math.round(b.height), hidden: pn.style.visibility === 'hidden', lines: Math.round(text.clientHeight / 20), fault: pn.style.visibility === 'hidden' ? 'hidden' : out ? 'leaves the screen' : on && !(large && pn.dataset.side === 'inside') ? 'covers its control' : !reach ? 'does not reach its control' : cut ? 'words cut' : undefined};
});
async function check(theme, width, v) {
  const small = width === 390;
  const page = await browser.newPage({viewport: {width, height: small ? 844 : 900}, deviceScaleFactor: small ? 2 : 1, hasTouch: small, reducedMotion: 'reduce'});
  page.setDefaultTimeout(9000);
  // Chrome refuses focus in a frame nobody has touched yet.
  page.on('pageerror', (e) => faults.push(`${theme} ${width}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/focus-without-user-activation/.test(m.text())) faults.push(`${theme} ${width}: ${m.text()}`); });
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (u === 'http://host.test/') return r.fulfill({contentType: 'text/html', body: `<style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe sandbox="allow-scripts" src="${self}/v.html#ah-theme=${theme}"></iframe>`});
    if (u.startsWith(`${self}/v.html`)) return r.fulfill({contentType: 'text/html', headers: {'content-security-policy': csp}, body: html});
    faults.push(`request ${u}`);
    return r.abort();
  });
  await page.goto('http://host.test/');
  const f = page.frameLocator('iframe');
  await f.locator('[data-testid=sheet]').waitFor({timeout: 6000}).catch((e) => { throw new Error([...faults, e.message.split('\n')[0]].join('\n')); });
  const frame = page.frames()[1];
  assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
  const wait = (ms) => page.waitForTimeout(ms);
  const show = (next) => frame.evaluate((n) => window.round4.show(n), next);
  const kinds = await frame.evaluate(() => window.round4.kinds);
  const note = (tag, list) => { for (const m of list) { measured++; if (m.fault) faults.push(`${tag} ${m.kind ?? ''}: ${m.fault} (${m.side})`); const key = `${tag.split(' ')[2]} ${m.side}`; sides[key] = (sides[key] ?? 0) + 1; } };
  {
    await show({v, view: 'sheet', hover: false, phone: false});
    for (let i = 0; i < 40 && await f.locator('.pn').count() < kinds.length + 1; i++) await wait(100);
    await wait(450);
    const list = await frame.evaluate(measure);
    if (list.length < kinds.length + 1) faults.push(`${theme} ${width} v${v}: ${list.length} boxes on the sheet, ${kinds.length + 1} expected`);
    note(`${theme} ${width} v${v} sheet`, list);
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways overflow on the sheet');
    if (shots) {
      const tall = await frame.evaluate(() => document.querySelector('.ps-sheet').scrollHeight);
      const step = small ? 640 : 700;
      for (let y = 0, i = 0; y < tall; y += step, i++) { await frame.evaluate((t) => { document.querySelector('.ps-sheet').scrollTop = t; }, y); await wait(60); await page.screenshot({path: join(out, `${theme}-${width}-v${v}-sheet-${String(i).padStart(2, '0')}.png`)}); }
    }
    if (!only) for (const phone of small ? [true] : [false, true]) for (const k of kinds.filter((x) => (phone ? x.phone : x.desk))) {
      if (pick('kind') && !pick('kind').includes(k.id)) continue;
      await show({v, view: 'place', kind: k.id, phone: small ? false : phone, hover: false});
      const tag = `${theme} ${width} v${v} place${phone ? ' phone' : ''} ${k.id}`;
      try { await f.locator('.pn').waitFor({timeout: 5000}); } catch { faults.push(`${tag}: never pinned`); await page.screenshot({path: join(out, `fault-${theme}-${width}-v${v}-${k.id}.png`)}); continue; }
      await wait(130);
      note(tag, await frame.evaluate(measure));
      if (shots) await page.screenshot({path: join(out, `${theme}-${width}-v${v}-place-${phone ? 'phone-' : ''}${k.id}.png`)});
    }
    if (press) {
      // The sheet: every box's buttons and every way to the real view.
      await show({v, view: 'sheet', hover: false, phone: false});
      await wait(500);
      const cells = f.locator('.ps-cell:has(.pn)');
      const n = await cells.count();
      for (let i = 0; i < n; i++) {
        const cell = f.locator('.ps-cell:not([data-kind=apart-hover],[data-kind=apart-focus],[data-kind=apart-agent])').nth(i);
        const more = cell.locator('[data-testid=pin-more]');
        if (await more.count()) { await more.click(); presses++; await wait(80); note(`${theme} ${width} v${v} long`, await frame.evaluate(measure)); }
        await cell.locator('[data-testid=pin-close]').click(); presses++;
        await cell.locator('.pn').waitFor({state: 'detached'});
        await cell.locator('.ps-again').click(); presses++;
        await cell.locator('.pn').waitFor();
      }
      await f.locator('#go-send').click(); presses++;
      await f.locator('.pn').waitFor();
      await f.locator('[data-testid=pin-close]').click(); presses++;
      await f.locator('.pn').waitFor({state: 'detached'});
      await f.locator('#again').click(); presses++;
      await f.locator('.pn').waitFor();
      await page.keyboard.press('Escape');
      await f.locator('.pn').waitFor({state: 'detached'});
      await f.locator('#again').click();
      await f.locator('.pn').waitFor();
      await f.locator('[data-testid=pin-others]').click(); presses++;
      await f.locator('[data-testid=explain-stop]').click(); presses++;
      for (const id of ['#next', '#prev', '#hover', '#pinned', ...(small ? [] : ['#d-phone', '#d-desk']), '#t-dark', '#t-light', '#view-sheet', '#hover', '#pinned']) { await f.locator(id).click(); presses++; await wait(120); }
      await frame.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    }
  }
  await page.close();
}
// Each theme, width and version is a page of its own, a few at a time.
const jobs = (pick('theme') ?? ['light', 'dark']).flatMap((t) => (pick('width') ?? [1280, 900, 760, 390]).flatMap((w) => (pick('v') ?? [1, 2, 3]).map((v) => [t, Number(w), Number(v)])));
const lanes = Number(pick('lanes')?.[0] ?? 4);
await Promise.all(Array.from({length: lanes}, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) { try { await check(...job); } catch (e) { faults.push(`${job.join(' ')}: ${e.message.split('\n').slice(0, 4).join(' | ')}`); } } }));
await browser.close();
console.log(JSON.stringify({measured, presses, sides, faults: faults.length}, null, 1));
for (const x of [...new Set(faults)].slice(0, 60)) console.log(x);
if (faults.length) process.exitCode = 1;
