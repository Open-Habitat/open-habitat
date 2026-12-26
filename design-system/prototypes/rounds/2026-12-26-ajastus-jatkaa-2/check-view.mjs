// node check-view.mjs <offline.html> <dir> [press] [light|dark] [1280|900|760|390] [1|2|3] [moment …]
// The filters split the check into runs that can go side by side.
// The page as a Habitat view: a sandboxed frame with the view's content
// policy (internal/gateway/views_linux.go), both themes, 1280, 900,
// 760 and 390 px.
// Takes every direction and moment; with "press" also presses every control
// (in the light theme; the controls do not depend on it).
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {requireWeb} from '../../round-config.mjs';
const [file, out, ...rest] = process.argv.slice(2);
const press = rest.includes('press');
const only = (all) => { const some = all.filter((x) => rest.includes(String(x))); return some.length ? some : all; };
mkdirSync(out, {recursive: true});
const {chromium} = requireWeb('playwright');
const html = readFileSync(file, 'utf8');
const self = 'http://view.test';
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; media-src ${self} data: blob:; connect-src 'none'; frame-src ${self}; child-src ${self}; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const ATS = ['aamu', 'aamu-kesken', 'aamu-itse', 'ennen', 'korjaus', 'korjaus-valmis', 'puhe', 'puhe-aamu', 'iso', 'loma', 'loma-kaksi', 'haku', 'haku-kysy', 'haku-ajastus', 'puhelin', 'puhelin-muistio'];
const browser = await chromium.launch();
let presses = 0;
for (const theme of only(['light', 'dark'])) for (const width of only([1280, 900, 760, 390])) {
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
  for (const v of only([1, 2, 3])) for (const at of only(ATS)) {
    if (at === 'aamu-itse' && v !== 2) continue;
    const tag = `${v}-${at}`;
    await show({v, at});
    assert.equal(await f.locator('.sj-app .ah-app-shell').count(), 1, `${tag}: the shell stands`);
    await page.screenshot({path: join(out, `${theme}-${width}-${tag}.png`)});
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: overflow`);
    const wide = await frame.evaluate(() => { const m = document.querySelector('.sj-app .ah-timeline, .sj-app .sc-page'); return m ? m.scrollWidth - m.clientWidth : 0; });
    assert.ok(wide <= 1, `${tag}: content wider than its column by ${wide}`);
    if (!press || theme === 'dark' || width === 900 || width === 760) continue;
    for (let i = 0; ; i++) {
      await show({v, at});
      const all = f.locator('.sj-app :is(button, a[href], summary, input[type=radio]):visible:not([disabled]):not([aria-disabled="true"])');
      if (i >= (await all.count())) break;
      const el = all.nth(i);
      if (await el.evaluate((e) => !!e.closest('[inert]') || e.classList.contains('ah-skip') || e.classList.contains('ah-mobile-scrim'))) continue;
      // On a phone an open panel covers the conversation: what lies under it cannot be pressed.
      if (await el.evaluate((e) => { const pane = document.querySelector('.ah-view-pane'); if (!pane || pane.contains(e)) return false; const b = e.getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.ah-view-pane'); })) continue;
      await el.click({timeout: 4000}).catch((e) => { throw new Error(`${theme} ${width} ${tag} ${i}: ${e.message.slice(0, 900)}`); });
      presses++;
      assert.equal(await f.locator('.sj-app .ah-app-shell').count(), 1, `${tag} ${i}: the shell stands`);
      await page.keyboard.press('Escape');
    }
  }
  if (ATS.some((a) => rest.includes(a))) { assert.deepEqual(errors, [], `${theme} ${width}`); await page.close(); continue; }
  const text = (sel) => f.locator(sel).innerText();
  const shot = async (name) => { await settle(); await page.waitForTimeout(80); await page.screenshot({path: join(out, `${theme}-${width}-x-${name}.png`)}); };
  const onScreen = async (id) => { const r = await frame.evaluate((x) => { const b = document.querySelector(`[data-entry="${x}"]`).getBoundingClientRect(); const s = document.querySelector('.sj-app').getBoundingClientRect(); const c = document.querySelector('.sj-app .ah-composer-stack').getBoundingClientRect(); return [b.top, s.top, c.top]; }, id); assert.ok(r[0] >= r[1] && r[0] < r[2], `${id} on screen: ${r}`); };
  const id = (x) => `[data-testid="${x}"]`;
  // A wrong price, a matter left out and one lost altogether are put right.
  for (const v of only([1, 2, 3])) {
    await show({v, at: 'korjaus'});
    await f.locator(id('edit-hinta')).click();
    await f.locator('.sj-lines textarea').fill('Huolto maksaa 42 €. Koululle 37 €.');
    await f.locator(id('save-hinta')).click();
    await f.locator(id('take-akku')).click();
    await f.locator(id('note-find')).fill('avain');
    await f.locator(id('found-d2')).click();
    assert.match(await text('.sj-note-foot'), /3 korjausta/);
    await shot(`${v}-korjattu-lista`);
    await f.locator(id('note-done')).click();
    await shot(`${v}-korjattu`);
    if (v === 2) assert.match(await text('[data-entry="moved-u"]'), /8 asiaa|7 asiaa/);
    else assert.match(await text('.sj-app .ah-timeline'), /Vaihdoin kevätkirjeeseen hinnaksi 42/);
  }
  // It fills while the person talks.
  for (const v of only([1, 2, 3])) {
    await show({v, at: 'puhe'});
    await f.getByRole('button', {name: 'Lähetä', exact: true}).first().click();
    if (v === 3) await shot('3-kokoaa');
    await f.locator('[data-entry="v8"]').waitFor();
    await shot(`${v}-puhe`);
    if (v === 2) { await f.locator(id('offer-yes')).click(); await shot('2-oma-keskustelu'); }
  }
  // The old matter, from search and from the schedule's page.
  for (const v of only([1, 2, 3])) {
    await show({v, at: 'haku'});
    const key = v === 3 ? 'aamu' : 'v2';
    await f.locator(id(`switcher-row-${key}`)).click();
    await settle(); await page.waitForTimeout(80);
    await onScreen('run-14.1.');
    await shot(`${v}-osuma`);
    await show({v, at: 'haku-ajastus'});
    await f.locator(`${id(v === 3 ? 'runs-1' : 'runs-4')} summary`).click();
    await f.locator(id('schedule-run-22.12.')).click();
    await settle(); await page.waitForTimeout(80);
    await onScreen('run-22.12.');
  }
  assert.deepEqual(errors, [], `${theme} ${width}`);
  await page.close();
}
await browser.close();
console.log(`ok: ${presses} presses`);
