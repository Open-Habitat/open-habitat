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
    const wide = [...document.querySelectorAll('.pl-scroll, .pl-app main')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `wide ${e.className}`);
    const cut = [...document.querySelectorAll('.wa-name, .sp .pl-row > span:nth-of-type(1), .ln-ws, .sd-cols nav button > span')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `cut ${e.textContent}`);
    return [...(document.documentElement.scrollWidth > innerWidth ? ['page'] : []), ...wide, ...cut];
  });
  assert.deepEqual(bad, [], `${v} ${what}`);
};
const result = {};
if (act === 'walk') for (const at of ['day', 'find', 'week', 'back', 'ten', 'quiet', 'live', 'part', 'three', 'one', 'none', 'w900', 'phone']) {
  if (small && at === 'w900') continue;
  await show({at});
  await page.waitForTimeout(80);
  result[at] = await frame.evaluate(() => window.round.count());
  await shot(at); await fits(at);
  const steps = {};
  const n = await frame.evaluate(([m, k]) => window.round.walk(m, k).length, [at, v]);
  for (let i = 0; i < n; i++) {
    const ok = await frame.evaluate(([m, k, s]) => window.round.take(window.round.walk(m, k)[s]), [at, v, i]);
    assert.ok(ok, `${v} ${at} step ${i}`);
    await page.waitForTimeout(80);
    await fits(`${at} step ${i}`);
    const c = await frame.evaluate(() => window.round.count());
    if (c) steps[i + 1] = c;
    if (i < n - 1) await shot(`${at}-${i + 1}`);
  }
  if (n) await shot(`${at}-end`);
  if (Object.keys(steps).length) result[`${at} steps`] = steps;
}
if (act === 'keys' && (width === 1280 || small)) for (const t of await frame.evaluate(() => Object.keys(window.round.tasks))) {
  await show({at: 'day'});
  const steps = await frame.evaluate(([x, k]) => window.round.tasks[x].steps[k], [t, v]);
  if (small && v === 4) continue; // round 5 checked it
  if (small && steps.some((s) => typeof s === 'string' && /^(place|agent|header)-/.test(s))) continue; // in the drawer or the header's menu
  for (const s of steps) assert.ok(await frame.evaluate((x) => window.round.take(x), s), `${v} task ${t}: ${JSON.stringify(s)}`);
  await f.locator(await frame.evaluate((x) => window.round.tasks[x].ends, t)).first().waitFor();
  await page.waitForTimeout(60);
  result[`task ${t}`] = await presses();
}
if (act === 'keys' && width === 1280 && v < 4) {
  const opened = () => f.locator('.pl-app').getAttribute('data-at');
  const top = () => frame.evaluate(() => Math.round(document.querySelector('.pl-app .pl-scroll').scrollTop));
  const reach = async () => { if (v < 3) await id(v === 1 ? 'to-old' : 'side-old').click(); else await id('page-find').click(); };
  // Words, Enter, and back to the same words and the same row.
  await show({at: 'day'});
  await reach();
  await page.keyboard.type('pakettiauto');
  await id('old-a-vuokrahintojen-vertailu').waitFor();
  assert.equal(await id('open-laituri').count(), 1, 'the search finds an open one too');
  // The same words in Ctrl+K find the same conversations.
  const here = (await f.locator('[data-results] .ln').evaluateAll((x) => x.map((e) => e.dataset.matter))).sort();
  await page.keyboard.press('Control+k');
  await f.getByTestId('switcher-input').fill('pakettiauto');
  const there = (await f.locator('[data-testid^="switcher-row-c-"]').evaluateAll((x) => x.map((e) => e.dataset.testid.replace('switcher-row-c-', '')))).sort();
  assert.deepEqual(here, there, 'one search');
  result['search finds'] = here.length;
  await page.keyboard.press('Escape');
  await id('page-find').focus();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  assert.match(await opened(), /^\/c\//);
  await id('place-spaces').click();
  assert.equal(await id('page-find').inputValue(), 'pakettiauto', 'the words are kept');
  // Far down, into a conversation, and back to the same place.
  await show({at: 'day'});
  await reach();
  for (let i = 0; i < 14; i++) { await f.locator('.pl-scroll').evaluate((e) => { e.scrollTop += 700; }); await page.waitForTimeout(60); }
  const deep = await top();
  result['scrolled to'] = deep;
  assert.ok(deep > 5000, `older ones come as one scrolls: ${deep}`);
  const row = await frame.evaluate(() => { const b = document.querySelector('.pl-app .pl-scroll').getBoundingClientRect(); return [...document.querySelectorAll('.pl-app .ln > button')].find((e) => e.getBoundingClientRect().top > b.top + 200).dataset.testid; });
  const kept = await id(row).evaluate((e) => { const t = Math.round(e.getBoundingClientRect().top); e.click(); return t; });
  await f.locator('[data-testid="archived-foot"]').waitFor();
  await id('place-spaces').click();
  await id(row).waitFor();
  assert.ok(Math.abs(await id(row).evaluate((e) => Math.round(e.getBoundingClientRect().top)) - kept) < 3, 'the row is where it was');
  assert.equal(await frame.evaluate(() => document.activeElement.dataset.testid), row, 'and has the focus');
  // What moves: the waiting ones do not.
  await show({at: 'live'});
  const y = () => id('open-katto').evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const was = await y();
  for (const n of [0, 1, 2]) await frame.evaluate((x) => window.round.take({event: x}), n);
  await id('show-fresh').waitFor();
  assert.equal(await y(), was, 'nothing that waits moves');
  assert.equal(await f.locator('.ln[data-matter="sahko"][data-off]').count(), 1, 'the archived one stays, marked');
  // Archiving by the rail can be undone.
  await show({at: 'day'});
  await id('agent-item-katto').hover();
  await f.locator('[data-archive-agent="katto"]').click();
  await f.getByRole('button', {name: 'Kumoa'}).click();
  await f.locator('.ln[data-matter="katto"][data-wait]').waitFor();
  // A conversation of a removed workspace can be read but not taken back.
  await show({at: 'day'});
  await reach();
  if (v === 1) await id('old-ws').selectOption('kesäpäivät');
  if (v === 2) await id('ws-kesäpäivät').click();
  if (v === 3) { await id('chips-hidden').click(); await id('chip-kesäpäivät').click(); }
  await id('old-a-leiripaikan-varaus').click();
  assert.equal(await id('archived-foot-restore').isDisabled(), true);
  // The workspace's own page leads here with the workspace chosen.
  await show({at: 'day'});
  if (v === 3) await id('chip-kirjanpito').click();
  await id('space-kirjanpito').click(); await id('ws-archive').click();
  await f.locator('[data-weekly="kirjanpito"]').waitFor();
}
// The archive comes to the top of the page with one press, also on a phone.
if (act === 'keys' && v < 4) for (const at of ['day', 'ten']) {
  await show({at});
  await frame.evaluate((x) => window.round.take(x), {1: 'to-old', 2: 'side-old', 3: 'only-old'}[v]);
  const y = await frame.evaluate(() => Math.round(document.querySelector('.pl-app .ol').getBoundingClientRect().top - document.querySelector('.pl-app .pl-scroll').getBoundingClientRect().top));
  assert.ok(y < 110, `the archive's head is at ${y} px`);
}
// Every control, each from a fresh start.
let pressed = 0;
if (act === 'press') for (const m of [{at: small ? 'phone' : 'day'}, ...(v < 4 ? [{at: 'week', step: 1}, {at: 'back', step: v === 3 ? 1 : 2}] : [])]) {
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
      return e.contains(top); // under the drawer or the picker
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
