// node check-view.mjs <offline.html> <new empty dir> [light|dark]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280 and 390 px.
// Walks the way to the browser in each direction and presses every control.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, only] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch();
let presses = 0;
const heights = {};
for (const theme of only ? [only] : ['light', 'dark']) for (const width of [1280, 390]) {
  const page = await browser.newPage({viewport: {width, height: width === 390 ? 844 : 800}, deviceScaleFactor: width === 390 ? 2 : 1, hasTouch: width === 390, reducedMotion: 'reduce'});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Chrome refuses the drawer's focus in a frame nobody has touched yet; the
  // product is not framed, and nothing on the page depends on it.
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
  await f.locator('.bb-app .ah-app-shell').waitFor();
  const frame = page.frames()[1];
  assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
  const id = (t) => f.locator(`.bb-app [data-testid="${t}"]:visible`).first();
  const small = width === 390;
  const drawer = async () => { if (small && !(await f.locator('.ah-mobile-open').count())) await id('navigation-open').click(); };
  const shot = (n) => page.screenshot({path: join(out, `${theme}-${width}-${n}.png`)});
  const settle = () => frame.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const kind = async (panel, mode) => { assert.equal(await f.locator('[data-testid="browser-view"]').count(), panel ? 1 : 0); if (mode) assert.equal(await f.locator('[data-testid="browser-view"]').getAttribute('data-mode'), mode); };
  const signIn = async (d) => { if (await f.locator('[data-testid="bb-tile"]').count()) await id('bb-tile').click(); await shot(`${d}-login`); await id('bb-login').click(); await kind(true, 'control'); await id('browser-done').click(); await settle(); await kind(false); assert.equal(await f.locator('[data-testid="browser-card"][data-state="working"]').count(), 1); };
  for (let d = 0; d < 4; d++) {
    // d = 0 is today's product, reached with Nykyinen from direction 1.
    await f.locator('.proto-picker-item').nth(Math.max(0, d - 1)).click();
    if (d === 0) await f.locator('#now').click();
    for (const m of ['closed', 'agent', 'ask']) {
      await f.locator(`#m-${m}`).click();
      await settle();
      await shot(`${d}-${m}`);
      assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow');
    }
    await f.locator('#m-closed').click();
    await settle();
    if (d < 2) { await drawer(); await settle(); heights[`${width}-${d}`] = await frame.evaluate(() => { const q = (s) => document.querySelector(s); return {convs: Math.round(q('.ah-rail-convs').getBoundingClientRect().top - q('.ah-rail').getBoundingClientRect().top)}; }); }
    const way = ['browser-rail-row', 'browser-rail-row', 'bb-header-browser', 'bb-reply-open'][d];
    if (d < 2) await drawer();
    await id(way).click();
    await settle();
    await kind(true, d === 3 ? 'control' : 'view');
    const covered = await f.locator('.ah-mobile-open').count();
    assert.equal(covered, small && d === 0 ? 1 : 0, 'only today leaves the drawer over the browser');
    if (covered) { await shot('0-covered'); await f.locator('.ah-mobile-scrim').click({position: {x: 370, y: 300}}); }
    await signIn(d);
    if (!small) {
      await f.locator('#m-ask').click();
      await id('close-navigation').click();
      await settle();
      await shot(`${d}-narrow-rail`);
      assert.equal(await f.locator('.ah-rail [data-testid="browser-rail-row"]').count(), d === 1 ? 1 : 0);
      await f.locator('#phone').click();
      for (const m of ['closed', 'ask']) { await f.locator(`#m-${m}`).click(); await settle(); await shot(`${d}-phone-${m}`); }
      await f.locator('#phone').click();
    }
    // Every control, each from a fresh start.
    for (const m of ['closed', 'ask']) for (let i = 0; ; i++) {
      await f.locator(`#m-${m}`).click();
      await settle();
      const all = f.locator('.bb-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])');
      if (i >= (await all.count())) break;
      const el = all.nth(i);
      if (await el.evaluate((e) => !!e.closest('[inert]') || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim'))) continue;
      await el.click({timeout: 4000}).catch((e) => { throw new Error(`${theme} ${width} ${d} ${m} ${i}: ${e.message.slice(0, 900)}`); });
      presses++;
      assert.equal(await f.locator('.bb-app .ah-app-shell').count(), 1);
      await page.keyboard.press('Escape');
    }
    if (d === 0) await f.locator('#now').click();
  }
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses`, JSON.stringify(heights));
