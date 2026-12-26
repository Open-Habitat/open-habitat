// node check-view.mjs <offline.html> <dir> <light|dark> <1280|900|760|390> <1|2|3|4> <walk|keys|press[:i/n]>
// One version as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go). Opens every moment and walks it,
// walks every task and counts its presses, tries the keyboard, presses every
// control. The parts share nothing, so run them side by side.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, theme, w, d, part] = process.argv.slice(2);
const width = Number(w), v = Number(d), small = width < 600;
const [act, share = '0/1'] = part.split(':'), [mine, shares] = share.split('/').map(Number);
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
const presses = async () => Number((await f.locator('.pl-count b').textContent()).match(/\d+/)[0]);
const shot = (name) => page.screenshot({path: join(out, `${width}-${theme}-${v}-${name}.png`)});
/** Nothing of the page is wider than its room, and no workspace's name is cut. */
const fits = async (what) => {
  const bad = await frame.evaluate(() => {
    const wide = [...document.querySelectorAll('.pl-scroll, .on-one, .on-list, .mp-in, .mp-peek')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `wide ${e.className}`);
    const cut = [...document.querySelectorAll('.mp-name b, .wa-name, .on-list .pl-row > span:nth-child(2)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `cut ${e.textContent}`);
    return [...(document.documentElement.scrollWidth > innerWidth ? ['page'] : []), ...wide, ...cut];
  });
  assert.deepEqual(bad, [], `${v} ${what}`);
};
const result = {};
if (act === 'walk') for (const at of ['day', 'answer', 'start', 'busy', 'ten', 'quiet', 'live', 'three', 'one', 'none', 'w900', 'phone']) {
  if (small && at === 'w900') continue;
  await show({at});
  await page.waitForTimeout(80);
  result[at] = await frame.evaluate(() => window.round.count());
  await shot(at); await fits(at);
  const n = await frame.evaluate(([m, k]) => window.round.walk(m, k).length, [at, v]);
  for (let i = 0; i < n; i++) {
    const ok = await frame.evaluate(([m, k, s]) => window.round.take(window.round.walk(m, k)[s]), [at, v, i]);
    assert.ok(ok, `${v} ${at} step ${i}`);
    await page.waitForTimeout(60);
    await fits(`${at} step ${i}`);
  }
  await shot(`${at}-end`);
}
if (act === 'keys' && (width === 1280 || small)) for (const t of await frame.evaluate(() => Object.keys(window.round.tasks))) {
  await show({at: 'day'});
  const steps = await frame.evaluate(([x, k]) => window.round.tasks[x].steps[k], [t, v]);
  if (small && steps.some((s) => typeof s === 'string' && s.startsWith('place-'))) continue; // in the drawer
  if (small && v === 3) continue; // the list is a page of its own there
  for (const s of steps) assert.ok(await frame.evaluate((x) => window.round.take(x), s), `${v} task ${t}: ${JSON.stringify(s)}`);
  await f.locator(await frame.evaluate((x) => window.round.tasks[x].ends, t)).first().waitFor();
  await page.waitForTimeout(60);
  result[`task ${t}`] = await presses();
}
if (act === 'keys' && width === 1280) {
  // The scripts use no pointer; here the keyboard finds, opens and leaves.
  await show({at: 'day'});
  await id('space-find').click();
  await page.keyboard.type('puu');
  await page.keyboard.press('Shift+Enter');
  await id('new-talk').waitFor();
  assert.match(await id('new-talk').textContent(), /puutarha/);
  await show({at: 'day'});
  if (v === 1) {
    await id('open-katto').focus(); await page.keyboard.press('Enter');
    await id('write-katto').click(); await page.keyboard.type('Kyllä.'); await page.keyboard.press('Enter');
    await f.locator('.pl-app[data-answered="katto"]').waitFor();
    const before = await f.locator('.mt').evaluateAll((x) => x.map((e) => e.dataset.matter));
    assert.deepEqual(before, ['kokous', 'sahko', 'katto'], 'nothing moved');
    await show({at: 'live'});
    const y = () => id('open-katto').evaluate((e) => Math.round(e.getBoundingClientRect().top));
    const was = await y();
    await frame.evaluate(() => window.round.take({event: 0}));
    await id('show-fresh').waitFor();
    result['shift on arrival'] = (await y()) - was;
  }
  if (v === 2) {
    const place = () => f.locator('.mp-tile').evaluateAll((x) => x.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.height)].join(); }));
    await show({at: 'live'});
    const was = await place();
    for (const n of [0, 1]) await frame.evaluate((x) => window.round.take({event: x}), n);
    assert.deepEqual(await place(), was, 'the tiles stay');
    await id('space-mökki').click(); await f.locator('.mp-peek').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await f.locator('.mp-peek').count(), 0);
    assert.equal(await frame.evaluate(() => document.activeElement.dataset.testid), 'space-mökki', 'focus returns');
    await page.keyboard.press('ArrowUp');
    assert.match(await frame.evaluate(() => document.activeElement.dataset.testid), /^space-/);
    await id('space-yhdistys').click(); await id('space-kotitalous').click();
    assert.equal(await f.locator('.mp-peek[data-seen="kotitalous"]').count(), 1, 'from tile to tile');
    await page.keyboard.press('Escape');
    await id('map-move').click(); await f.locator('.pl-app').getByLabel('Siirrä retket aiemmaksi').click(); await id('map-move').click();
    assert.equal(await f.locator('.mp-tile').nth(1).textContent().then((t) => /retket/.test(t)), true, 'moved');
  }
  if (v === 3) {
    await id('space-find').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    await f.locator('.on-one[data-seen="kielikurssi"]').waitFor();
  }
  if (v < 4) { // archive has a way back
    await show({at: 'day', step: v === 3 ? 1 : v === 2 ? 1 : 0});
    const which = ['sahko', 'kokous', 'katto'][v - 1];
    await id(`archive-${which}`).click(); await f.getByRole('button', {name: 'Kumoa'}).click();
    await id(`archive-${which}`).waitFor();
  }
}
// Every control, each from a fresh start.
let pressed = 0;
if (act === 'press') for (const m of [{at: small ? 'phone' : 'day'}, ...(v < 4 ? [{at: small ? 'phone' : 'day', step: 1}] : [])]) {
  const sel = '.pl-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])';
  await show(m);
  const n = await f.locator(sel).count();
  for (let i = mine; i < n; i += shares) {
    await show(m);
    const el = f.locator(sel).nth(i);
    const free = await el.evaluate((e) => {
      if (e.closest('[inert]') || e.matches('.ah-skip, .ah-mobile-scrim')) return false;
      e.scrollIntoView({block: 'nearest'});
      const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return e.contains(top); // under the peek, the drawer or the picker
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
console.log(JSON.stringify({part: `${theme} ${width} ${v} ${part}`, pressed, ...(theme === 'light' ? result : {})}, null, 1));
