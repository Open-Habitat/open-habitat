// node check-view.mjs <offline.html> <new empty dir> [press]
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280 and 390 px.
// Takes every direction and moment; with "press" also presses every control
// (in the light theme; the controls do not depend on it).
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, press] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const ATS = ['paluu', 'aamu', 'vaihto', 'vaihto-vanha', 'asetus', 'asetus-pyynto', 'asetus-ehdotus', 'kirjoitus', 'kirjoitus-ajo', 'kirjoitus-valmis', 'puhelin', 'puhelin-lista'];
const browser = await chromium.launch();
let presses = 0;
for (const theme of ['light', 'dark']) for (const width of [1280, 390]) {
  const page = await browser.newPage({viewport: {width, height: width === 390 ? 844 : 800}, hasTouch: width === 390, reducedMotion: 'reduce'});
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
  await f.locator('.sj-app .ah-app-shell').waitFor();
  const frame = page.frames()[1];
  assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), theme);
  const settle = () => frame.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const show = async (s) => { await frame.evaluate((x) => window.roundShow(x), s); await settle(); await settle(); await page.waitForTimeout(60); };
  for (const now of [true, false]) for (const v of now ? [1] : [1, 2, 3]) for (const at of now ? ['paluu'] : ATS) {
    const tag = `${now ? 'nyt' : v}-${at}`;
    await show({v, at, now});
    assert.equal(await f.locator('.sj-app .ah-app-shell').count(), 1, `${tag}: the shell stands`);
    await page.screenshot({path: join(out, `${theme}-${width}-${tag}.png`)});
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: overflow`);
    const wide = await frame.evaluate(() => { const m = document.querySelector('.sj-app .ah-timeline, .sj-app .sc-page'); return m ? m.scrollWidth - m.clientWidth : 0; });
    assert.ok(wide <= 1, `${tag}: content wider than its column by ${wide}`);
    if (!press || theme === 'dark') continue;
    for (let i = 0; ; i++) {
      await show({v, at, now});
      const all = f.locator('.sj-app :is(button, a[href], summary, input[type=radio]):visible:not([disabled]):not([aria-disabled="true"])');
      if (i >= (await all.count())) break;
      const el = all.nth(i);
      if (await el.evaluate((e) => !!e.closest('[inert]') || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim'))) continue;
      await el.click({timeout: 4000}).catch((e) => { throw new Error(`${theme} ${width} ${tag} ${i}: ${e.message.slice(0, 900)}`); });
      presses++;
      assert.equal(await f.locator('.sj-app .ah-app-shell').count(), 1, `${tag} ${i}: the shell stands`);
      await page.keyboard.press('Escape');
    }
  }
  // The questions panel, and a run's place from the schedule's page.
  await show({v: 1, at: 'paluu'});
  await f.locator('[data-testid="open-questions-notice"]').click();
  await settle();
  await page.screenshot({path: join(out, `${theme}-${width}-1-kysymykset.png`)});
  await show({v: 1, at: 'asetus'});
  await f.locator('[data-testid="schedule-run-40"]').click();
  await settle();
  await page.waitForTimeout(60);
  const gap = await frame.evaluate(() => { const s = document.querySelector('[data-entry="run-40"]').getBoundingClientRect(); const c = document.querySelector('.sj-app .ah-composer-stack').getBoundingClientRect(); return [s.top, c.top, document.querySelector('.sj-app').getBoundingClientRect().top]; });
  assert.ok(gap[0] >= gap[2] && gap[0] < gap[1], `the run's own place is on screen: ${gap}`);
  await page.screenshot({path: join(out, `${theme}-${width}-1-ajon-kohta.png`)});
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses`);
