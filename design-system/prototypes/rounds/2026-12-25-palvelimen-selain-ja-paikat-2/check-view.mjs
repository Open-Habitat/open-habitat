// node check-view.mjs <offline.html> <new empty dir> [light|dark]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280 and 390 px.
// Walks the moments and the cases of asking the agent in every direction,
// and presses every control.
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
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});
let presses = 0;
const measured = {};
for (const theme of only ? [only] : ['light', 'dark']) for (const width of [1280, 390]) {
  const small = width === 390;
  const page = await browser.newPage({viewport: {width, height: small ? 844 : 800}, deviceScaleFactor: small ? 2 : 1, hasTouch: small, reducedMotion: 'reduce'});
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
  await f.locator('.pl-app .ah-app-shell').waitFor();
  const frame = page.frames()[1];
  assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
  const app = (s) => f.locator(`.pl-app ${s}`);
  const shot = (n) => page.screenshot({path: join(out, `${theme}-${width}-${n}.png`)});
  const settle = async (ms = 150) => { await frame.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(ms); };
  const panel = () => app('[data-testid="browser-view"]').count();
  const show = app('[data-testid="pl-show"]:visible');
  const press = () => app('[data-testid="send"]').click();
  const to = async (sel) => { await f.locator(sel).click(); await settle(); };
  for (let d = 1; d <= 4; d++) {
    await f.locator('.proto-picker-item').nth(d - 1).click();
    await settle();
    for (const m of small ? ['phone'] : ['morning', 'low', 'tall', 'narrow', 'phone']) {
      await to(`#m-${m}`);
      await settle(350);
      await shot(`${d}-${m}`);
      assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow');
      measured[`${width} ${d} ${m}`] = await f.locator('.pl-count').textContent({timeout: 300}).catch(() => '');
      // Every place has a readable name that is not cut, in 1 and 2 always.
      if (d < 3 && m !== 'narrow' && m !== 'phone') assert.deepEqual(await frame.evaluate(() => [...document.querySelectorAll('.pl-app [data-places] .pl-chip')].filter((c) => !c.innerText.trim() || c.scrollWidth > c.clientWidth + 1).map((c) => c.innerText)), [], `names ${d} ${m}`);
      if (d === 2 && m === 'narrow') assert.equal(await app('[data-places] .pl-chip span:not(.pl-mark)').count(), 6);
    }
    if (d === 3 && !small) {
      await to('#m-morning');
      await app('[data-testid="places-more"]').click();
      await shot('3-menu');
      await f.locator('[aria-label="Pidä esillä Ajastukset"]').click();
      assert.equal(await app('[data-places] [data-testid="place-schedules"]').count(), 1);
      await f.locator('[aria-label="Piilota Ajastukset"]').click();
      await page.keyboard.press('Escape');
      assert.equal(await f.locator('.pl-menu').count(), 0);
    }
    // Asking the agent.
    await to('#m-ask');
    for (const c of ['here', 'cold']) {
      await to(`#c-${c}`);
      await shot(`${d}-ask-${c}-0`);
      await press();
      assert.equal(await panel(), 0, 'nothing before the answer');
      await settle(2300);
      assert.equal(await panel(), d === 4 ? 0 : 1, `${d} ${c}: opens beside the conversation`);
      await shot(`${d}-ask-${c}-1`);
    }
    await to('#c-away');
    await settle(3000);
    assert.equal(await panel(), 0, 'nothing opens in another conversation');
    await shot(`${d}-ask-away-1`);
    if (small) await app('[data-testid="navigation-open"]:visible').click();
    await app('[data-testid="agent-item-sahko"] a, a[href="/c/sahko"]').first().click();
    await settle(400);
    assert.equal(await panel(), 0, 'nothing opens on coming back');
    await shot(`${d}-ask-away-2`);
    if (d < 4) { await show.first().click(); await settle(); assert.equal(await panel(), 1); }
    await to('#c-later');
    assert.equal(await panel(), 0);
    await shot(`${d}-ask-later-0`);
    if (d < 4) { await show.first().click(); await settle(); assert.equal(await panel(), 1); await shot(`${d}-ask-later-1`); }
    await to('#c-off');
    await press();
    await settle(1600);
    assert.equal(await panel(), 0);
    assert.equal(await show.count(), 0);
    assert.equal(await f.locator('[data-testid="place-browser"], .pl-app .ah-places:not(.ah-places-measure *) [data-testid="browser-rail-row"]').count(), 0, 'no browser among the places');
    await shot(`${d}-ask-off-1`);
    await to('#plus');
    for (const m of small ? ['phone'] : ['morning', 'low', 'narrow', 'phone']) { await to(`#m-${m}`); await settle(350); await shot(`${d}-plus-${m}`); measured[`${width} ${d} ${m} plus`] = await f.locator('.pl-count').textContent({timeout: 300}).catch(() => ''); }
    // Every control, each from a fresh start, the plus included.
    for (const m of small ? ['phone', 'ask'] : ['morning', 'narrow', 'phone', 'ask']) {
      if (m === 'ask') { await to('#m-ask'); await to('#c-later'); }
      for (let i = 0; ; i++) {
        await to(`#m-${m}`);
        const all = f.locator('.pl-app :is(button, a[href]):visible:not([disabled]):not([aria-disabled="true"])');
        if (i >= (await all.count())) break;
        const el = all.nth(i);
        if (await el.evaluate((e) => !!e.closest('[inert]') || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim') || (e.hasAttribute('data-corner') && !!document.querySelector('.ah-mobile-open')))) continue;
        await el.click({timeout: 4000}).catch((e) => { throw new Error(`${theme} ${width} ${d} ${m} ${i}: ${e.message.slice(0, 900)}`); });
        presses++;
        assert.equal(await app('.ah-app-shell').count(), 1);
        await page.keyboard.press('Escape');
      }
    }
    await to('#plus');
  }
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses\n${JSON.stringify(measured, null, 1)}`);
