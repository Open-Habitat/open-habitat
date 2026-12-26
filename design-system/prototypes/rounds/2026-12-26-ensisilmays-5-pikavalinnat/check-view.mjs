// node check-view.mjs <offline.html> <dir> <light|dark> <1280|900|760|390> <1|2|3> [shots|tasks|press] [1-9][.1-3]
// One direction as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go). `shots` opens every moment, `tasks`
// walks each change by pressing and by keys and counts the presses, `press`
// presses every control from a fresh start, in one of nine moments when the
// last number says which, and in every third control with .1 to .3. The parts share nothing, so run them side by side.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, theme, w, d, part = 'shots', only] = process.argv.slice(2);
const [nth, third] = (only ?? '').split('.').map(Number);
const width = Number(w), v = Number(d), small = width < 600;
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
const page = await browser.newPage({viewport: {width, height: small ? 844 : 960}, hasTouch: small, reducedMotion: 'reduce'});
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
await f.locator('.fl-app .ah-app-shell').waitFor();
const frame = page.frames()[1];
assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
const settle = (ms = 260) => page.waitForTimeout(ms);
const show = async (p) => { await frame.evaluate((x) => window.round5.show(x), {v, ...p}); await settle(p.at === 'auki' || p.at === 'tehty' ? 900 : 260); };
const pins = () => frame.evaluate(() => [...document.querySelectorAll('.tp-cell .tp-go')].map((e) => e.id.slice(7)));
const place = () => f.locator('.tp-name .ws-name').textContent();
const message = () => f.locator('[data-testid=message-input]').inputValue();
const shot = (name) => page.screenshot({path: join(out, `${width}-${theme}-${v}-${name}.png`)});
const moments = await frame.evaluate(() => window.round5.moments);
const result = {};

if (part === 'shots') for (const [i, m] of moments.entries()) for (let s = 1; s <= Math.max(1, m.cases.length); s++) {
  for (const at of ['painettu', ...([2, 3, 4, 10, 9].includes(i + 1) ? ['auki', 'tehty'] : i + 1 === 11 ? ['auki'] : [])]) {
    await show({m: i + 1, s, at});
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${i + 1}/${s}/${at} overflow`);
    const cut = await frame.evaluate(() => { const app = document.querySelector('.fl-app').getBoundingClientRect(); return [...document.querySelectorAll('.tp-list, .tp-five button, .tp-told, .tp-home')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < app.left - 1 || r.right > app.right + 1 || r.bottom > app.bottom + 1; }).map((e) => e.id || e.className); });
    assert.deepEqual(cut, [], `${i + 1}/${s}/${at} out of the scene`);
    if (i === 5) assert.equal(await f.locator('.tp-list').count(), s === 2 ? 0 : 1, '# lists only at the start');
    await shot(`${String(i + 1).padStart(2, '0')}-${s}-${at}`);
  }
}

if (part === 'tasks') {
  let n = 0;
  const tap = async (sel) => { await f.locator(sel).click(); n++; await settle(180); };
  const task = async (name, m, run) => { await show(m); n = 0; await run(); result[name] = n; };
  // Each ends in the conversation's page with the change made.
  await task('oletus', {m: 2}, async () => {
    if (v === 1) { await tap('#valikko-talous'); await tap('#oletus'); }
    if (v === 2) { await tap('#muokkaa'); await tap('#oletus-talous'); await tap('#valmis'); }
    if (v === 3) { await tap('#paikka-talous'); await tap('#asetukset'); await tap('#oletus'); await tap('#uusi'); }
    assert.match(await f.locator('.tp-home').textContent(), /Oletus talous/);
    if (v > 1) assert.equal((await pins())[0], 'talous'); else assert.equal((await pins())[1], 'talous');
  });
  await task('mukaan', {m: 3}, async () => {
    if (v === 2) { await tap('#muokkaa'); await tap('#lisaa'); await tap('#rivi-kesamokki'); await tap('#valmis'); }
    else { await tap('#muut'); await tap('#esille-kesamokki'); if (v === 3) { await tap('#tapa-always'); await tap('#uusi'); } }
    assert.ok((await pins()).includes('kesamokki'));
  });
  await task('pois', {m: 4}, async () => {
    if (v === 1) { await tap('#valikko-puutarha'); await tap('#pois'); }
    if (v === 2) { await tap('#muokkaa'); await tap('#pois-puutarha'); await tap('#valmis'); }
    if (v === 3) { await tap('#paikka-puutarha'); await tap('#asetukset'); await tap('#tapa-never'); await tap('#uusi'); }
    assert.ok(!(await pins()).includes('puutarha'));
    assert.equal((await pins()).length, v === 2 ? 4 : 5);
  });
  await task('palauta', {m: 7, s: 2, at: 'painettu'}, async () => {
    if (v === 1) { await tap('#valikko-talous'); await tap('#palauta'); }
    if (v === 2) { await tap('#muokkaa'); await tap('#palauta'); await tap('#valmis'); }
    if (v === 3) { await tap('#muut'); await tap('#palauta'); }
    assert.equal((await pins())[0], 'kotisivu');
    assert.ok(!/Oletus talous/.test(await f.locator('.tp').textContent()));
  });
  // What use does on its own.
  for (const s of [1, 2, 3]) { await show({m: 5, s}); result[`kuudes ${s}`] = `${await pins()} | ${await f.locator('.tp-told').allTextContents()}`; }
  for (const s of [1, 2, 3, 4]) { await show({m: 8, s}); result[`katoaa ${s}`] = `${await place()}: ${await pins()} | ${await f.locator('.tp-told').allTextContents()}`; }
  for (const s of [1, 2]) { await show({m: 7, s}); await f.locator('#uusi').click(); await settle(); result[`mistä ${s}`] = `${await place()}: ${await f.locator('.tp-why p').textContent()}`; }
  assert.match(result['mistä 1'], /^talous/); assert.match(result['mistä 2'], /^kotisivu/);
  for (const m of [9, 12]) { await show({m}); result[`napit ${m}`] = `${await pins()} | ${await f.locator('#muut').textContent()}`; }
  await show({m: 1, n: 1}); assert.equal(await f.locator('.tp').count(), 0, 'one workspace asks nothing');
  if (!small) {
    // # only as the first thing in the message.
    const field = f.locator('[data-testid=message-input]');
    await show({m: 1}); await field.click(); await page.keyboard.type('#ta'); await settle(120);
    assert.equal(await f.locator('.tp-list').count(), 1); await page.keyboard.press('Enter'); await settle(120);
    assert.equal(await place(), 'talous'); assert.equal(await message(), '');
    await page.keyboard.type('Laske #pyoraretki tähän, #12 ja #fff'); await settle(120);
    assert.equal(await place(), 'talous'); assert.equal(await f.locator('.tp-list').count(), 0); assert.match(await message(), /^Laske #pyoraretki tähän, #12 ja #fff$/);
    await page.keyboard.press('Home'); await page.keyboard.type('#puutarha '); await settle(120);
    assert.equal(await place(), 'puutarha'); assert.match(await message(), /^Laske/);
    for (const t of ['# Otsikko', '#12 on rikki']) { await show({m: 1}); await field.click(); await page.keyboard.type(t); await settle(100); assert.equal(await f.locator('.tp-list').count(), 0, t); assert.equal(await message(), t); }
    await show({m: 1}); await field.click(); await page.keyboard.type('#ta'); await settle(100); await page.keyboard.press('Escape'); await page.keyboard.type('l'); await settle(100);
    assert.equal(await f.locator('.tp-list').count(), 0, 'Escape leaves text'); assert.equal(await message(), '#tal');
    // The buttons by number, and the direction's own way by keys alone.
    await show({m: 2}); await field.click(); await page.keyboard.press('Alt+n'); await page.keyboard.press('2'); await settle(150); assert.equal(await place(), 'talous');
    await show({m: 2}); await field.click(); await page.keyboard.press('Alt+n');
    const active = () => frame.evaluate(() => document.activeElement.id || document.activeElement.className);
    if (v === 1) {
      assert.equal(await active(), 'paikka-talous'); await page.keyboard.press('Tab'); assert.equal(await active(), 'valikko-talous');
      await page.keyboard.press('Enter'); await settle(150); assert.equal(await active(), 'pida'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await settle(150);
      await f.locator('#paikka-talous').click({button: 'right'}); await settle(150); assert.equal(await f.locator('[role=menu]').count(), 1, 'right press'); await page.keyboard.press('Escape'); await settle(); assert.equal(await f.locator('[role=menu]').count(), 0);
      // All five held: the person says which gives way.
      await show({m: 5, s: 3}); await tap('#muut'); await tap('#esille-taloyhtion-putkiremontti-2026'); await shot('kaikki-pidetty'); await tap('#rivi-pyoraretki');
      assert.equal((await pins())[2], 'taloyhtion-putkiremontti-2026');
      await show({m: 1}); await tap('#valikko-puutarha'); await tap('#vaihda'); await shot('vaihda'); await tap('#rivi-kesamokki'); assert.equal((await pins())[4], 'kesamokki');
      await tap('#valikko-kesamokki'); await tap('#vaihda'); await tap('#rivi-kotisivu'); assert.equal((await pins())[0], 'kesamokki'); await tap('#told-kumoa'); assert.equal((await pins())[4], 'kesamokki');
    } else if (v === 2) {
      await f.locator('#muokkaa').focus(); await page.keyboard.press('Enter'); await settle(200); assert.equal(await active(), 'valmis');
      await f.locator('.te-handle').nth(1).focus(); await page.keyboard.press('ArrowUp'); await settle(150); assert.equal(await active(), 'te-handle'); await page.keyboard.press('Escape'); await settle(150);
      const h = await (async () => { await tap('#muokkaa'); return f.locator('.te-handle').nth(4).boundingBox(); })();
      const to = await f.locator('.te-row').nth(1).boundingBox();
      await page.mouse.move(h.x + 8, h.y + 8); await page.mouse.down(); await page.mouse.move(h.x + 8, to.y + 30, {steps: 6}); await page.mouse.move(h.x + 8, to.y + 4, {steps: 4}); await shot('vedetaan'); await page.mouse.up(); await settle(200);
      await tap('#lisaa'); await tap('#rivi-kesamokki'); await shot('kuusi'); await tap('#te-kumoa'); await tap('#lisaa'); await tap('#rivi-kesamokki'); await page.keyboard.press('Escape'); await settle(150);
      assert.deepEqual((await pins()).slice(0, 2), ['talous', 'puutarha']); assert.equal((await pins())[4], 'kesamokki');
    } else {
      await f.locator('#asetukset').focus(); await page.keyboard.press('Enter'); await settle(200); await f.locator('#oletus').focus(); await page.keyboard.press('Space'); await settle(150); assert.equal(await f.locator('#oletus').getAttribute('aria-checked'), 'true');
      await show({m: 5, s: 3}); await tap('#muut'); await tap('#esille-taloyhtion-putkiremontti-2026'); await tap('#tapa-always'); await shot('kaikki-pidetty'); await tap('#rivi-pyoraretki'); assert.equal(await f.locator('#tapa-always').getAttribute('aria-checked'), 'true');
    }
  }
  // Sending goes to the place shown.
  await show({m: 7, s: 1}); await f.locator('#uusi').click(); await settle(); await f.locator('[data-testid=message-input]').fill('Paljonko sähkö maksoi marraskuussa?'); await f.locator('[data-testid=send]').click(); await settle();
  assert.match(await f.locator('.ah-agent-header').textContent(), /talous/);
}

let pressed = 0, before = 0;
if (part === 'press') for (const m of [{m: 2}, {m: 2, at: 'auki'}, {m: 3, at: 'auki'}, {m: 5, s: 1}, {m: 5, s: 3}, {m: 8}, {m: 11, at: 'auki'}, {m: 11, s: 2}, {m: 10}].filter((_, i) => !nth || i === nth - 1)) {
  if (small && m.m !== 10 && m.at !== 'auki') continue;
  const sel = '.fl-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])';
  // Counted only once what the moment opens is there, or a slow machine skips it.
  const ready = async () => { await show(m); if (m.at === 'auki') await f.locator('.tp-list:visible, .sp').first().waitFor(); };
  await ready();
  const n = await f.locator(sel).count();
  for (let i = 0; i < n; i++) {
    if (third && i % 3 !== third - 1) continue;
    if (i) await ready();
    const el = f.locator(sel).nth(i);
    if (!await el.count()) continue;
    const free = await el.evaluate((e) => {
      if (e.closest('[inert]') || e.matches('.ah-skip, .ah-mobile-scrim')) return false;
      e.scrollIntoView({block: 'nearest'});
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    if (!free) continue;
    await el.click();
    pressed++;
    assert.equal(await f.locator('.fl-app .ah-app-shell').count(), 1);
  }
  assert.ok(pressed > before, `${JSON.stringify(m)}: nothing was pressed`);
  before = pressed;
}
assert.deepEqual(errors, []);
await browser.close();
console.log(JSON.stringify({part: `${part} ${theme} ${width} ${v}`, pressed, ...result}, null, 1));
