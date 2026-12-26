// node check-view.mjs <offline.html> <empty dir> <light|dark> <1280|900|760|390> <1|2|3> <part/parts> [press]
// One version as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go). Opens every moment, takes every
// step of its walk and, with `press`, every control from a fresh start.
// The parts share nothing, so run them side by side.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, theme, w, d, share, press] = process.argv.slice(2);
const [part, parts] = share.split('/').map(Number);
const width = Number(w), v = Number(d), small = width < 600;
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
const page = await browser.newPage({viewport: {width, height: small ? 844 : 1000}, hasTouch: small, reducedMotion: 'reduce'});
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
await f.locator('.pl-app').waitFor();
const frame = page.frames()[1];
assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
const show = (p) => frame.evaluate((x) => window.round.show(x), {v, theme, ...p});
const moments = (await frame.evaluate(() => window.round.moments)).flatMap((m) => (m.hows ?? [undefined]).map((how) => ({at: m.id, how}))).filter((m, i) => i % parts === part - 1 && (!small || m.at !== 'puhelin'));
const where = () => frame.evaluate(() => document.querySelector('.pl-app').dataset.path);
const seen = {};
for (const compare of v === 1 ? [false, true] : [false]) for (const m of moments) {
  await show({...m, compare});
  const tag = `${compare ? 0 : v}-${m.at}${m.how ? `-${m.how}` : ''}`;
  const path = [await where()];
  await page.waitForTimeout(80);
  await page.screenshot({path: join(out, `${tag}.png`)});
  assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} overflow`);
  const n = await frame.evaluate(() => window.round.length());
  for (let i = 1; i <= n; i++) {
    await frame.evaluate(() => window.round.next());
    await page.waitForTimeout(260);
    path.push(await where());
    await page.screenshot({path: join(out, `${tag}-${i}.png`)});
  }
  assert.ok(await f.locator('#next').isDisabled(), `${tag}: the walk ends`);
  seen[tag] = path.join(' ');
}
// By keys, and the message that is sent without leaving.
if (part === 1) {
  const field = f.locator('.pl-app [data-testid="message-input"]').first();
  const until = (test, what) => frame.waitForFunction(test, undefined, {timeout: 5000}).catch(() => assert.fail(what));
  await show({at: 'odottavat'});
  if (!small && v === 1) await until(() => document.activeElement?.matches('[data-testid="message-input"]'), 'the arrival has the caret');
  if (small && v === 1) assert.equal(await frame.evaluate(() => document.activeElement?.tagName), 'BODY', 'no keyboard on a phone before it is asked for');
  if (v === 1) await f.locator('.pl-app').evaluate((e) => e.querySelector('h2')?.click());
  if (v > 1) { await page.locator('iframe').focus(); await f.locator('.pl-app').press('Alt+KeyN').catch(() => {}); await frame.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyN', altKey: true, bubbles: true}))); }
  await f.locator('[data-testid="new-talk"]').waitFor();
  await field.fill('Milloin tomaatit kylvetään?');
  await f.locator('#laheta-jaa').click();
  assert.equal(await where(), '/new', 'stays');
  assert.equal(await field.inputValue(), '', 'an empty field again');
  await f.locator('[data-testid="sent"]').getByText('Maaliskuun puolivälissä').waitFor();
  await page.screenshot({path: join(out, `${v}-jaa.png`)});
  // Text left behind comes back with the plus.
  await field.fill('Kesken jäänyt');
  await frame.evaluate(() => document.querySelector('[data-testid="place-shares"]').click());
  await until(() => document.querySelector('.pl-app').dataset.path === '/shares', 'to another page');
  await f.locator('#uusi').click();
  await field.waitFor();
  assert.equal(await field.inputValue(), 'Kesken jäänyt');
  // The name in the corner leads to the arrival, without losing the text.
  await frame.evaluate(() => document.querySelector('[data-testid="place-shares"]').click());
  await until(() => document.querySelector('.pl-app').dataset.path === '/shares', 'away again');
  await frame.evaluate(() => document.querySelector('[data-testid="server-home"]').click());
  await until(() => ['/new', '/spaces'].includes(document.querySelector('.pl-app').dataset.path), 'the name arrives');
  assert.equal(await where(), v === 2 ? '/spaces' : '/new');
  if (v !== 2) assert.equal(await field.inputValue(), 'Kesken jäänyt');
}
let pressed = 0;
if (press) for (const m of moments) {
  const sel = '.pl-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])';
  await show(m);
  const n = await f.locator(sel).count();
  for (let i = 0; i < n; i++) {
    await show(m);
    const el = f.locator(sel).nth(i);
    if (!await el.count()) continue;
    const free = await el.evaluate((e) => {
      if (e.closest('[inert]') || e.matches('.ah-skip, .ah-mobile-scrim')) return false;
      e.scrollIntoView({block: 'nearest'});
      const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return e.contains(top);
    });
    if (!free) continue;
    await el.click();
    pressed++;
    await page.waitForTimeout(30);
    assert.equal(await f.locator('.pl-app').count(), 1);
    assert.ok(await frame.evaluate(() => document.querySelector('.pl-app').innerText.trim().length > 20), `${m.at} control ${i}: an empty page`);
  }
}
assert.deepEqual(errors, []);
await browser.close();
console.log(JSON.stringify({part: `${theme} ${width} ${v} ${share}`, pressed, ...seen}, null, 1));
