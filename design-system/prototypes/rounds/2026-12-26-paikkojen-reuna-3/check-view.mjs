// node check-view.mjs <offline.html> <new empty dir> [light|dark]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280 and 390 px.
// Walks the moments in every version, tries names, keyboard and tooltips,
// presses every control, and prints what the page measured.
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
  const page = await browser.newPage({viewport: {width, height: small ? 844 : 1040}, deviceScaleFactor: small ? 2 : 1, hasTouch: small, reducedMotion: 'reduce'});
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
  const to = async (sel) => { await f.locator(sel).click(); await settle(60); };
  const moments = small ? ['phone', 'busy', 'long'] : ['morning', 'busy', 'long', 'low', 'small', 'narrow', 'phone'];
  // The strip's names: whole, on one line in `short`, every row as tall.
  const names = () => frame.evaluate(() => {
    const all = [...document.querySelectorAll('.pl-places .pl-place')];
    const heights = new Set(all.map((e) => Math.round(e.getBoundingClientRect().height)));
    const cut = all.map((e) => e.querySelector('.pl-name')).filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
    const lines = Math.max(...all.map((e) => Math.round(e.querySelector('.pl-name').getBoundingClientRect().height / 13.8)));
    return {count: all.length, heights: [...heights], cut, lines};
  });
  for (let d = 1; d <= 4; d++) {
    await f.locator('.proto-picker-item').nth(d - 1).click();
    await settle();
    for (const m of moments) {
      await to(`#m-${m}`);
      await settle(400);
      await shot(`${d}-${m}`);
      assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow');
      if (!small && m !== 'phone') {
        measured[`${d} ${m}`] = await f.locator('.pl-count').textContent();
        if (d < 4) { const n = await names(); assert.deepEqual([n.count, n.heights.length, n.cut, n.lines], [6, 1, [], 1], `${d} ${m} ${JSON.stringify(n)}`); }
      }
    }
    if (!small) {
      await to('#m-morning');
      if (d < 4) for (const l of ['fi', 'en', 'ja']) for (const full of [false, true]) {
        await to(`#l-${l}`);
        if (full) await to('#full');
        const n = await names();
        measured[`${d} names ${l}${full ? ' full' : ''}`] = `${n.lines} lines, ${n.heights} px${n.cut.length ? `, cut ${n.cut}` : ''}`;
        assert.equal(n.heights.length, 1, 'even rhythm');
        assert.deepEqual(n.cut, [], `${d} ${l} ${full}`);
        await shot(`${d}-names-${l}${full ? '-full' : ''}`);
        if (full) await to('#full');
      }
      await to('#l-fi');
      await to('#seventh'); await settle(300); await shot(`${d}-seventh`); await to('#m-low'); await settle(300); await shot(`${d}-seventh-low`); await to('#seventh');
      await to('#off'); await settle(300);
      assert.equal(await app('[data-testid="place-browser"]').count(), 0, 'no browser');
      await shot(`${d}-off`); await to('#off');
      await to('#m-morning'); await to('#today'); await settle(300); measured['today morning'] = await f.locator('.pl-count').textContent();
      if (d === 1) for (const m of ['long', 'low', 'small']) { await to(`#m-${m}`); await settle(400); measured[`today ${m}`] = await f.locator('.pl-count').textContent(); await shot(`today-${m}`); }
      await to('#today');
    }
    if (!small && d < 4) {
      // Keyboard, tooltip and the place one is in.
      await to('#m-busy');
      await app('[data-testid="place-browser"]').hover();
      await settle(500);
      assert.match(await f.locator('[role="tooltip"]').textContent(), /Palvelimen selain, odottaa sinua/);
      await shot(`${d}-tooltip`);
      const first = app('.pl-places .pl-place').first();
      await first.focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert.equal(await frame.evaluate(() => document.activeElement.dataset.testid), 'place-schedules');
      await shot(`${d}-focus`);
      await page.keyboard.press('Enter');
      await settle(300);
      assert.ok(await app('[data-testid="place-schedules"][aria-current]').count());
      await shot(`${d}-schedules`);
      if (d === 3) {
        assert.equal(await app('.ah-agent-header').count(), 1, 'the conversation stays');
        await app('[data-testid="item-aamu"]').click();
        await page.keyboard.press('Escape');
        assert.equal(await app('.pl-column').count(), 0, 'Escape goes back');
        assert.equal(await frame.evaluate(() => document.activeElement.dataset.testid), 'place-talk');
        for (const c of ['shares', 'browser', 'resources', 'search']) { await app(`[data-testid="place-${c}"]`).click(); await settle(200); await shot(`3-column-${c}`); }
        await app('[data-testid="back-to-talk"]').click();
        assert.equal(await app('.pl-column').count(), 0);
      }
      // The same button, at the same place, hides and shows.
      const at = async () => { const b = await app('[data-testid="place-fold"]').boundingBox(); return [Math.round(b.x), Math.round(b.y)]; };
      const before = await at();
      await app('[data-testid="place-fold"]').click(); await settle(300);
      assert.deepEqual(await at(), before);
      await shot(`${d}-busy-narrow`);
      await app('[data-testid="place-fold"]').click(); await settle(200);
      assert.equal(await app('.ah-rail-collapsed').count(), 0);
      await app('[data-testid="place-account"]').click(); await settle(200); await shot(`${d}-account`); await page.keyboard.press('Escape');
      assert.equal(await f.locator('.pl-menu').count(), 0);
    }
    await to('#plus');
    for (const m of small ? ['phone'] : ['morning', 'low', 'small', 'narrow', 'phone']) { await to(`#m-${m}`); await settle(400); await shot(`${d}-plus-${m}`); if (!small && m !== 'phone') measured[`${d} ${m} plus`] = await f.locator('.pl-count').textContent(); }
    // Every control, each from a fresh start, the plus included.
    for (const m of small ? ['phone', 'busy'] : ['busy', 'narrow', 'phone']) for (let i = 0; ; i++) {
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
    await to('#plus');
  }
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses\n${JSON.stringify(measured, null, 1)}`);
