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
const MOMENTS = ['evening', 'publish', 'work', 'stopped', 'morning', 'shared'];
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
  const sees = (text) => f.locator('.ab-app').getByText(text, {exact: false}).last().waitFor({timeout: 20000});
  const gone = async (t) => assert.equal(await f.locator(`.ab-app [data-testid="${t}"]:visible`).count(), 0, t);
  const dir = async (d) => { await f.locator('.proto-picker-item').nth(d).click(); await settle(); };
  const go = async (m) => { await f.locator(`#m-${m}`).click(); await settle(); };
  const read = async () => { if (small) await f.locator('#loop').click(); const t = await f.locator('.ab-read').innerText().catch(() => ''); if (small) await f.locator('#loop').click(); return t; };
  const count = async (id, n) => assert.equal(await f.locator(`[data-testid="${id}"]`).innerText(), String(n), id);
  const force = (o) => f.locator('#outcome').selectOption(o);
  const idle = () => f.locator('.ab-loop[data-state="rest"], .ab-loop[data-state="wait"]').waitFor({timeout: 30000});
  const press = async (sid = 'check') => { await id(`ab-run-${sid}`).click(); };
  const ran = () => f.locator('.ab-app [data-testid^="ab-stop-"]').waitFor({state: 'detached', timeout: 20000});
  const write = async () => { await f.locator('#write').click(); await id('send').click(); };
  for (let d = 0; d < 3; d++) {
    await dir(d);
    for (const m of MOMENTS) {
      await go(m);
      await shot(`${d + 1}-${m}`);
      assert.deepEqual(errors, [], m);
      assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow');
      assert.deepEqual(await frame.evaluate(() => { const a = document.querySelector('.ab-app').getBoundingClientRect(); return [...document.querySelectorAll('.ab-dock *, .ab-wait *, .ab-note')].filter((e) => !e.closest('.ah-output-box, pre') && e.getBoundingClientRect().right > a.right + 1).map((e) => e.className); }), [], `${d + 1} ${m} cut`);
    }
    // Rests: the finding, and what the agent is told.
    await go('evening');
    await press();
    assert.ok(await id('ab-run-check').isDisabled(), 'one command at a time');
    if (d === 0) {
      await ran(); await idle(); await count('ab-calls', 0);
      await shot('1-found');
      for (let i = 0; i < 4; i++) { await press(); await ran(); }
      await count('ab-presses', 5); await count('ab-calls', 0);
      assert.equal((await read()).match(/^Ran `/gm).length, 6, 'all are waiting');
      await write(); await sees('Luin 6 tulosta'); await count('ab-calls', 1);
      await shot('1-read');
    } else if (d === 1) {
      await sees('Korjasin linkin'); await count('ab-calls', 1);
      await shot('2-mended');
      await press(); await ran(); await count('ab-calls', 1); await idle();
      await id('ab-output').click(); await shot('2-quiet');
      // Failing again and again while it works: one message, the newest.
      await force('bug');
      await press(); await ran(); await press(); await ran();
      await shot('2-queued');
      await sees('Agentti luki tämän työn välissä'); await idle(); await count('ab-calls', 3);
    } else {
      await sees('Korjasin linkin'); await count('ab-calls', 1); await idle();
      await shot('3-mended');
      await id('ab-skip').click(); await sees('Selvä'); await idle();
    }
    // Stopping the script, then a long output and a crash.
    await go('evening');
    await press(); await id('ab-stop-check').click(); await sees('Pysäytetty'); await count('ab-calls', 0);
    await shot(`${d + 1}-cancelled`);
    await force('long'); await press(); await ran(); await sees('312 linkkiä'); await shot(`${d + 1}-long`); await idle();
    await go('evening');
    await force('crash'); await press(); await ran(); await sees('Paluuarvo 2'); await idle(); await shot(`${d + 1}-crash`);
    await go('publish');
    if (d < 2) { await press('publish'); await settle(); await count('ab-presses', 0); await shot(`${d + 1}-publish-field`); await id('send').click(); await ran(); await sees('Valmis 21.43'); await count('ab-calls', d); }
    else await press('publish');
    if (d) await sees('Sivu on julki');
    await idle(); await shot(`${d + 1}-published`);
    await go('work');
    await force('bug'); await press(); await ran(); await shot(`${d + 1}-work-found`);
    if (d === 0) { await sees('ohjelma ovat valmiit'); await count('ab-calls', 0); await sees('Agentti ei ole lukenut tätä'); }
    if (d === 1) { await sees('Agentti luki tämän työn välissä'); await sees('ohjelma ovat valmiit'); }
    if (d === 2) await sees('ohjelma on nyt valmis');
    await shot(`${d + 1}-work-done`);
    if (d === 0) { await go('work'); await force('bug'); await press(); await ran(); await write(); await count('ab-calls', 1); assert.match(await read(), /Paluuarvo|exited with code 1/); }
    await go('stopped');
    if (d < 2) { await press(); await sees('Agentti käynnistyy'); await shot(`${d + 1}-held`); await ran(); await count('ab-calls', 0); await id('ab-remove-check').click(); await gone('ab-run-check'); await id('ab-undo').click(); await id('ab-run-check').waitFor(); }
    else { await gone('ab-run-check'); await id('ab-again').click(); await sees('Selvä'); await gone('ab-wait'); }
    await go('morning');
    await press(); await ran();
    if (d === 0) { await idle(); await count('ab-calls', 0); await write(); }
    await sees('Korjasin polun'); await idle(); await shot(`${d + 1}-morning-mended`);
    if (d === 2) { await id('composer-stop').click(); await sees('Agentti ei enää odota tätä'); }
    await go('shared');
    await gone('ab-run-check');
    if (!small) {
      await f.locator('#phone').click();
      for (const m of ['evening', 'publish', 'work']) { await go(m); await shot(`${d + 1}-phone-${m}`); }
      await f.locator('#phone').click();
    }
    // Every control, each from a fresh start.
    for (const m of MOMENTS) for (let i = 0; ; i++) {
      await go(m);
      const all = f.locator('.ab-review :is(button, a[href], input, summary):visible:not([disabled]):not([aria-disabled="true"])');
      if (i >= (await all.count())) break;
      const el = all.nth(i);
      if (await el.evaluate((e) => !!e.closest('[inert]') || /^m-|^phone$|^theme$/.test(e.id) || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim'))) continue;
      await el.click({timeout: 20000}).catch((e) => { throw new Error(`${theme} ${width} ${d + 1} ${m} ${i}: ${e.message.slice(0, 900)}`); });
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
