// node check-view.mjs <offline.html> <dir> <light|dark> <1280|900|760|390> <1|2|3>
// One direction as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go). Opens every moment, walks every
// task and counts its presses, tries the keyboard, presses every control.
// The parts share nothing, so run them side by side.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, theme, w, d] = process.argv.slice(2);
const width = Number(w), v = Number(d), small = width < 600, wide = width === 1280;
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
const page = await browser.newPage({viewport: {width, height: small ? 844 : 1010}, hasTouch: small, reducedMotion: 'reduce'});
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
await f.locator('.pl-app .ah-app-shell').waitFor();
const frame = page.frames()[1];
assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
const show = (p) => frame.evaluate((x) => window.round.show(x), {v, theme, ...p});
const id = (t) => f.locator(`.pl-app [data-testid="${t}"]`);
const line = async () => { await page.waitForTimeout(340); return f.locator('.pl-count').textContent(); };
const presses = async () => Number((await f.locator('.pl-count b').textContent()).match(/\d+/)[0]);
const result = {};
const dirs = v === 1 ? [v, 0] : [v]; // the comparison once
for (const dir of dirs) {
  const compare = dir === 0;
  for (const at of ['day', 'new', 'look', 'low', 'four', 'forty', 'one', 'none', 'narrow', 'phone']) {
    await show({at, compare});
    result[`${dir} ${at}`] = await line();
    await page.screenshot({path: join(out, `${width}-${theme}-${dir}-${at}.png`)});
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${dir} ${at} overflow`);
    if (!compare && !small && at !== 'phone') {
      const bad = await frame.evaluate(() => [...document.querySelectorAll('.pl-places .pl-name')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.clientHeight > 20).map((e) => e.textContent));
      assert.deepEqual(bad, [], 'names on one line');
    }
    // The rest of the moment's walk, as the page's own button plays it.
    for (let i = 0; i < 4 && await f.locator('#next').isEnabled(); i++) { await f.locator('#next').click(); await page.waitForTimeout(80); }
    await page.screenshot({path: join(out, `${width}-${theme}-${dir}-${at}-end.png`)});
  }
  if (wide) for (const task of ['new', 'page', 'look', 'editor', 'add', 'unhide', 'refresh']) {
    await show({at: 'day', step: 0, compare});
    const ok = await frame.evaluate(async ([t, k]) => { for (const s of window.round.tasks[t].steps[k]) if (!await window.round.take(s, k)) return `stuck at ${JSON.stringify(s)}`; return true; }, [task, dir]);
    assert.equal(ok, true, `${dir} ${task}`);
    const end = await frame.evaluate((t) => window.round.tasks[t].ends, task);
    await f.locator(end).first().waitFor();
    result[`${dir} task ${task}`] = await presses();
  }
}
if (wide) {
  for (const l of ['en', 'ja']) { await show({at: 'day', step: 0}); await f.locator(`#l-${l}`).click(); const n = await frame.evaluate(() => [...document.querySelectorAll('.pl-places .pl-name')].map((e) => [e.textContent, e.scrollWidth <= e.clientWidth + 1 && e.clientHeight < 20, Math.round(e.getBoundingClientRect().width)])); assert.ok(n.every((x) => x[1]), JSON.stringify(n)); result[`names ${l}`] = String(n[1]); await f.locator('#l-fi').click(); }
  result['full names'] = await frame.evaluate(() => ['Workspaces', 'Spaces', 'ワークスペース', 'スペース', 'Ajastukset'].map((t) => { const e = document.querySelector('.pl-places .pl-name').cloneNode(); e.textContent = t; e.style.cssText = 'position:absolute;white-space:nowrap;max-width:none'; document.querySelector('.pl-places .pl-place').append(e); const w = Math.round(e.getBoundingClientRect().width); e.remove(); return `${t} ${w}`; }).join(', '));
  // By keys: the find field has the focus, Shift+Enter starts, Escape leaves.
  await show({at: 'forty', step: 0});
  await id('place-spaces').focus(); await page.keyboard.press('Enter');
  await id('space-find').waitFor(); await page.waitForTimeout(120);
  await page.keyboard.type('puu');
  await page.keyboard.press('Shift+Enter');
  await id('new-talk').waitFor();
  assert.match(await id('new-talk').textContent(), /puutarha/);
  await f.locator('.pl-app [contenteditable], .pl-app textarea').first().click();
  await page.keyboard.type('Milloin siemenet kylvetään?'); await page.keyboard.press('Enter');
  await f.locator('.pl-app [data-testid="rail-running"]').getByText('Milloin siemenet').waitFor();
  if (v > 1) {
    await show({at: 'day'}); await page.waitForTimeout(100);
    await id('space-find').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    assert.equal(await id('space-find').count(), 0, 'Escape closes');
    assert.equal(await frame.evaluate(() => document.activeElement.dataset.testid), 'place-spaces', 'focus returns');
  }
  if (v === 3) { await show({at: 'look', step: 2}); await id('narrow-away').click(); assert.equal(await f.locator('.pl-app[data-pick]').count(), 0, 'released'); }
}
for (const x of [{plus: true}, {icons: true}]) for (const at of small ? ['phone'] : ['day', 'low', 'narrow']) { await show({at, ...(v === 3 && at === 'day' ? {step: 2} : {}), ...x}); const t = await line(); if (x.plus) result[`${v} ${at} plus`] = t; await page.screenshot({path: join(out, `${width}-${theme}-${v}-${at}-${Object.keys(x)[0]}.png`)}); }
// Every control, each from a fresh start.
let pressed = 0;
if (width !== 760) for (const m of small ? [{at: 'phone', plus: true}] : [{at: 'day', plus: true}, ...(v === 3 ? [{at: 'look', step: 2}] : [])]) {
  const sel = '.pl-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])';
  await show(m);
  const n = await f.locator(sel).count();
  for (let i = 0; i < n; i++) {
    await show(m);
    const el = f.locator(sel).nth(i);
    const free = await el.evaluate((e) => {
      if (e.closest('[inert]') || e.matches('.ah-skip, .ah-mobile-scrim')) return false;
      e.scrollIntoView({block: 'nearest'});
      const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return e.contains(top); // under the open list or the drawer
    });
    if (!free) continue;
    await el.click();
    pressed++;
    assert.equal(await f.locator('.pl-app .ah-app-shell').count(), 1);
  }
}
assert.equal(await f.getByText('Katsausta ei voitu lukea').count(), 0);
assert.deepEqual(errors, []);
await browser.close();
console.log(JSON.stringify({part: `${theme} ${width} ${v}`, pressed, ...(theme === 'light' ? result : {})}, null, 1));
