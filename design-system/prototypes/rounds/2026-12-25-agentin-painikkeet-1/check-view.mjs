// node check-view.mjs <offline.html> <new empty dir> [light|dark] [1280|390]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280 and 390 px.
// Walks each direction's stories and presses every control in every moment.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, only, wide] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const MOMENTS = ['offer', 'run', 'fail', 'tomorrow', 'publish', 'week', 'shared'];
const browser = await chromium.launch();
let presses = 0;
for (const theme of only ? [only] : ['light', 'dark']) for (const width of wide ? [Number(wide)] : [1280, 390]) {
  const small = width === 390;
  const page = await browser.newPage({viewport: {width, height: small ? 844 : 800}, deviceScaleFactor: small ? 2 : 1, hasTouch: small, reducedMotion: 'reduce'});
  page.setDefaultTimeout(8000);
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
  await f.locator('.ab-app .ah-app-shell').waitFor();
  const frame = page.frames()[1];
  assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
  const id = (t) => f.locator(`.ab-app [data-testid="${t}"]:visible`).first();
  const settle = () => frame.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (n) => { await settle(); await page.screenshot({path: join(out, `${theme}-${width}-${n}.png`)}); };
  const sees = (text) => f.locator('.ab-app').getByText(text, {exact: false}).last().waitFor();
  const gone = async (t) => assert.equal(await f.locator(`.ab-app [data-testid="${t}"]:visible`).count(), 0, t);
  const dir = async (d) => { await f.locator('.proto-picker-item').nth(d).click(); await settle(); };
  const go = async (m) => { await f.locator(`#m-${m}`).click(); await settle(); };
  for (let d = 0; d < 3; d++) {
    await dir(d);
    for (const m of MOMENTS) {
      await go(m);
      await shot(`${d + 1}-${m}`);
      assert.deepEqual(errors, [], m);
      assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow');
      // Nothing of the round is cut at the side.
      assert.deepEqual(await frame.evaluate(() => { const a = document.querySelector('.ab-app').getBoundingClientRect(); return [...document.querySelectorAll('.ab-card *, .ab-tool *, .ab-say, .ab-chips *')].filter((e) => !e.closest('.ah-output-box, pre, .ab-code') && e.getBoundingClientRect().right > a.right + 1).map((e) => e.className); }), [], `${d + 1} ${m} cut`);
    }
    // The stories.
    await go('offer');
    if (d === 0) {
      await id('ab-say').click();
      await gone('ab-say');
      await shot('1-sent');
      await sees('Muut 13 toimivat');
      await id('ab-say').click();
      await sees('Kaikki 14 linkkiä toimivat');
      await go('publish');
      await id('ab-say').click();
      await settle();
      assert.equal(await f.locator('.ab-app [data-testid="ab-say"]').count(), 1, 'nothing sent yet');
      await shot('1-publish-field');
    } else {
      await id('ab-run-links').click();
      assert.ok(await id('ab-run-links').isDisabled(), 'a second press does nothing');
      await sees('rikki 1');
      await shot(`${d + 1}-done`);
      await id('ab-run-links').click();
      await id('ab-stop-links').click();
      await sees('Pysäytetty 14.20');
      await shot(`${d + 1}-stopped`);
      await id('ab-run-links').click();
      await sees('rikki 1');
      await id('ab-tell-links').click();
      await sees('Korjasin linkin');
      await id('ab-run-links').click();
      await sees('rikki 0');
      await go('fail');
      await id('ab-fix-links').click();
      await sees('Korjasin polun');
      await shot(`${d + 1}-fixed`);
      await go('publish');
      if (d === 2) { await id('ab-tool-list').click(); await sees('vanha-ohjelma.html'); await shot('3-list'); }
      await id('ab-run-publish').click();
      await settle();
      assert.ok(await id('ab-go-publish').evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), 'the confirming button is in sight');
      await shot(`${d + 1}-confirm`);
      await id('ab-cancel-publish').click();
      await gone('ab-go-publish');
      await id('ab-run-publish').click();
      await id('ab-go-publish').click();
      await sees('/kesajuhla');
      await shot(`${d + 1}-published`);
      await go('week');
      const trash = d === 1 ? 'ab-remove-seats' : 'ab-remove-seats';
      await id(trash).click();
      await shot(`${d + 1}-removed`);
      await gone(trash);
      await id('ab-undo').click();
      await go('shared');
      assert.ok(await id('ab-run-links').isDisabled(), 'a guest cannot run');
      await gone('ab-code-links');
    }
    if (!small) {
      await go('offer');
      await f.locator('#phone').click();
      for (const m of ['offer', 'publish', 'week']) { await go(m); await shot(`${d + 1}-phone-${m}`); }
      await f.locator('#phone').click();
    }
    // Every control, each from a fresh start.
    for (const m of MOMENTS) for (let i = 0; ; i++) {
      await go(m);
      const all = f.locator('.ab-app :is(button, a[href], input):visible:not([disabled]):not([aria-disabled="true"])');
      if (i >= (await all.count())) break;
      const el = all.nth(i);
      if (await el.evaluate((e) => !!e.closest('[inert]') || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim'))) continue;
      await el.click({timeout: 4000}).catch((e) => { throw new Error(`${theme} ${width} ${d + 1} ${m} ${i}: ${e.message.slice(0, 900)}`); });
      presses++;
      assert.equal(await f.locator('.ab-app .ah-app-shell').count(), 1);
      await page.keyboard.press('Escape');
    }
  }
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses`);
