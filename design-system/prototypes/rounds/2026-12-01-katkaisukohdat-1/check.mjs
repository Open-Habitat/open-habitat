// node check.mjs <offline.html> <out-dir>
// Authored synthetic showcase, not a host-backed acceptance test. Opens the
// page in Päivä and Yö at 1440 × 900 and at 390 × 844 (touch, reduced motion)
// and checks: the two direction lines; the shared picker and its three modes;
// every frame has its exact size and its measured findings; the frames answer
// production's viewport questions with their own size (drawer and phone
// toolbar at 800 px and under, the rail above); the findings the round is
// about (production breaks where the summary says, the proposal does not);
// the account menu and the model menu are a sheet or an anchored menu on the
// side that should have each; the proposal's one-surface editor flips to the
// conversation and back; the theme buttons; no horizontal overflow; no
// external requests; clean console. Writes screenshots into <out-dir>.
import {createRequire} from 'node:module';
import {dirname, resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {checkPicker} from '../../picker-check.mjs';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../../..');
const require = createRequire(join(root, 'web/package.json'));
const {chromium} = require('playwright');
const ROUND = '2026-12-01-katkaisukohdat-1';
const [input, out] = process.argv.slice(2);
if (!input || !out) { console.error('usage: node check.mjs <offline.html> <out-dir>'); process.exit(2); }
mkdirSync(out, {recursive: true});
let checks = 0; const errors = []; const external = [];
const ok = (v, m) => { assert.ok(v, m); checks++; };
const html = readFileSync(input, 'utf8');
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath: process.env.PROTO_CHROMIUM} : {});

async function open(width, height, theme, v = 1) {
  const phone = width < 600, tag = `${theme}-${width}`;
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: phone ? 2 : 1, reducedMotion: 'reduce', hasTouch: phone});
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag}: ${m.text()}`); });
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith('http://prototype.test/') && r.request().isNavigationRequest()) return r.fulfill({contentType: 'text/html', body: html});
    if (u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    external.push(u); return r.abort();
  });
  await page.goto(`http://prototype.test/?theme=${theme}&v=${v}`);
  await page.locator('[data-testid="review"][data-ready]').waitFor();
  await page.waitForTimeout(300);
  return page;
}
const findings = (page, key) => page.locator(`[data-findings="${key}"] li`).evaluateAll((items) => items.map((li) => ({ok: li.dataset.ok === 'true', text: li.textContent})));
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const [w, h, theme] of [[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) {
  const tag = `${theme}-${w}`; const page = await open(w, h, theme);
  ok(await page.evaluate((t) => document.documentElement.dataset.theme === t, theme), `${tag}: theme`);
  const lines = await page.locator('[data-testid="direction-lines"] li').allTextContents();
  ok(lines.length === 2 && lines[0].startsWith('Nyt') && lines[1].startsWith('Ehdotus'), `${tag}: direction lines`);
  await checkPicker(page, ROUND, ROUND); checks++;

  // Every frame keeps its exact size and got measured.
  const frames = await page.locator('.bk-frame').evaluateAll((els) => els.map((el) => {
    const row = el.closest('[data-row]'), size = row.querySelector('.bk-size').textContent.split('×').map((s) => Number(s.trim()));
    return {key: el.dataset.frame, w: el.clientWidth, h: el.clientHeight, size, items: document.querySelectorAll(`[data-findings="${el.dataset.frame}"] li`).length, mounted: !!el.querySelector('.bk-vp .ah-app-shell')};
  }));
  ok(frames.length >= 28, `${tag}: ${frames.length} frames`);
  for (const f of frames) {
    ok(f.w === f.size[0] && f.h === f.size[1], `${tag}: ${f.key} is ${f.w} × ${f.h}, named ${f.size.join(' × ')}`);
    ok(f.mounted, `${tag}: ${f.key} renders the production shell`);
    ok(f.items >= 1, `${tag}: ${f.key} has findings`);
  }
  // A frame answers with its own size, whatever the real window is.
  const shell = await page.locator('.bk-frame').evaluateAll((els) => els.map((el) => {
    const bar = el.querySelector('.ah-mobile-toolbar'), rail = el.querySelector('.ah-rail-slot, .ah-rail');
    const visible = (n) => !!n && getComputedStyle(n).display !== 'none';
    return {key: el.dataset.frame, w: el.clientWidth, toolbar: visible(bar), editor: !!el.querySelector('.ah-editor-open'), rail: rail ? Math.round(rail.getBoundingClientRect().width) : 0};
  }));
  for (const s of shell) {
    if (s.w > 800) ok(!s.toolbar && (s.rail >= 52 || s.key.startsWith('set-')), `${tag}: ${s.key} has the desktop frame (rail ${s.rail})`);
    else ok(s.toolbar || s.editor, `${tag}: ${s.key} has the phone frame`);
  }

  // What the round is about.
  const now = Number(await page.getByTestId('count-now').textContent()), next = Number(await page.getByTestId('count-next').textContent());
  ok(now === 7 && next === 0, `${tag}: ${now} broken now, ${next} in the proposal`);
  ok(await page.locator('.bk-flag').count() === now, `${tag}: one flag for each broken place`);
  const broken = async (key, part) => (await findings(page, key)).some((f) => !f.ok && f.text.includes(part));
  const fine = async (key) => (await findings(page, key)).every((f) => f.ok);
  for (const [key, part] of [['nav-1024-now', 'Keskustelu'], ['nav-1100-now', 'Keskustelu'], ['ed-1024-now', 'Editori'], ['ed-1280-now', 'Editori'], ['land-844-now', 'Editori'], ['land-740-now', 'Keskustelu'], ['home-1024-now', 'otsikko rivittyy']]) {
    ok(await broken(key, part), `${tag}: ${key} breaks at ${part}`);
    ok(await fine(key.replace('-now', '-next')), `${tag}: ${key.replace('-now', '-next')} holds`);
  }
  ok(await fine('nav-1024-alt'), `${tag}: the compact rail alternative holds`);
  const text = async (key) => (await findings(page, key)).map((f) => f.text).join(' | ');
  ok(/ankkuroitu valikko/.test(await text('menu-720-now')) && /alalaidan arkki/.test(await text('menu-720-next')), `${tag}: account menu`);
  ok(/Navigaatio on laatikko/.test(await text('menu-720-now')) && /Navigaatio on laatikko/.test(await text('menu-720-next')), `${tag}: drawer on both sides`);
  ok(/ankkuroitu valikko/.test(await text('menu-780-now')) && /alalaidan arkki/.test(await text('menu-780-next')), `${tag}: model menu`);
  ok(/Yksi pinta/.test(await text('ed-1024-next')) && /Yksi pinta/.test(await text('land-740-next')) && !/Yksi pinta/.test(await text('ed-1280-next')), `${tag}: one surface only under 880 px`);
  ok(/2 palstaa/.test(await text('home-1024-now')) && /1 palsta,/.test(await text('home-1024-next')) && /1 palsta,/.test(await text('home-690-now')), `${tag}: card columns`);
  ok(await noOverflow(page), `${tag}: horizontal overflow`);
  await page.screenshot({path: `${out}/${tag}-top.png`});
  for (const id of ['navigaatio', 'editori', 'vaaka', 'valikot', 'sisalto']) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
    await page.locator(`#${id}`).screenshot({path: `${out}/${tag}-${id}.png`});
  }

  // The proposal's one-surface editor: the strip shows the conversation, and
  // the same strip on the other edge returns to the editor.
  const editor = page.locator('[data-frame="ed-1024-next"]');
  await editor.scrollIntoViewIfNeeded();
  await editor.locator('.ah-editor-strip').click();
  await editor.locator('[data-testid="show-editor"]').waitFor();
  ok(await editor.locator('.ah-editor-conversation').isVisible() && !(await editor.locator('.ah-editor-pane').isVisible()), `${tag}: the strip shows the conversation alone`);
  await page.waitForTimeout(400);
  ok(/keskustelu, ja editori palaa/.test(await text('ed-1024-next')), `${tag}: findings follow the surface`);
  await editor.locator('[data-testid="show-editor"]').click();
  ok(await editor.locator('.ah-editor-pane').isVisible(), `${tag}: back to the editor`);
  // Production's rail still folds inside a frame.
  const nav = page.locator('[data-frame="nav-1024-now"]');
  await nav.scrollIntoViewIfNeeded();
  await nav.locator('[data-testid="close-navigation"]').click();
  await page.waitForTimeout(500);
  ok((await findings(page, 'nav-1024-now')).every((f) => f.ok), `${tag}: with the rail folded production fits too`);
  ok(await noOverflow(page), `${tag}: horizontal overflow after use`);

  // The picker's modes: production alone, the proposal alone.
  const items = page.locator('.proto-picker-item');
  await items.nth(1).click(); await page.waitForTimeout(300);
  ok(await page.locator('.bk-side.bk-now').first().isVisible() && !(await page.locator('.bk-side.bk-next').first().isVisible()), `${tag}: Nyt alone`);
  ok(await noOverflow(page), `${tag}: overflow in Nyt`);
  await items.nth(2).click(); await page.waitForTimeout(300);
  ok(!(await page.locator('.bk-side.bk-now').first().isVisible()) && await page.locator('.bk-side.bk-next').first().isVisible(), `${tag}: Ehdotus alone`);
  ok(await noOverflow(page), `${tag}: overflow in Ehdotus`);
  await checkPicker(page, ROUND, ROUND); checks++;
  await page.locator('#editori').scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
  await page.screenshot({path: `${out}/${tag}-ehdotus-editori.png`});
  await items.nth(0).click();
  const other = theme === 'light' ? 'dark' : 'light';
  await page.locator(`[data-theme-choice="${other}"]`).click(); await page.waitForTimeout(150);
  ok(await page.evaluate((t) => document.documentElement.dataset.theme === t, other), `${tag}: theme switch`);
  await page.close();
}
await browser.close();
ok(!external.length, `external requests: ${external.join(', ')}`);
ok(!errors.length, `console errors: ${errors.join(' | ')}`);
console.log(`ok ${checks} checks, 4 modes`);
