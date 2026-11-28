// node scripts/check-landing.mjs <site-dir> <shots-dir> [<path>...]
// Serves a built site (dist/) on 127.0.0.1 and opens each path (default /)
// in Chromium at 1440 and 390 px. The feature rows' live demos: no scene
// loads before its demo comes into view; each one loads and plays when it
// does, in an iframe sandboxed to scripts that takes no pointer events, while
// every other demo is paused; it pauses and resumes from the paused frame in
// the same iframe; the wheel over it scrolls the page; scrolling away pauses
// it; and while the whole page is scrolled no more than one plays. Then it
// opens Show work in a screen, presses Copy on the install prompt and reads
// the clipboard, and turns the wheel over every screen (the page must scroll,
// nothing scrolls on its own). Under reduced motion every demo stays on its
// poster with no scene until play is pressed, and scrolling to the next one
// starts nothing. It fails on a console error or warning, an uncaught
// exception, a failed or 4xx/5xx request, any request to another origin, a
// broken image or sideways scrolling. Screenshots go down the page and of
// each demo. Playwright comes from web/node_modules, or PROTO_WEB=<dir with
// package.json and node_modules>. Exits 1 with the list of failures.
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(path.join(process.env.PROTO_WEB || path.join(repo, 'web'), 'package.json'));
const { chromium } = require('playwright');
const [dir, shots, ...paths] = process.argv.slice(2);
if (!dir || !shots) {
  console.error('usage: node scripts/check-landing.mjs <site-dir> <shots-dir> [<path>...]');
  process.exit(2);
}
mkdirSync(shots, { recursive: true });

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
const root = path.resolve(dir);
const server = createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root)) return res.writeHead(403).end();
  if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'content-length': statSync(p).size });
  createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const fails = [];
const fail = (m) => {
  fails.push(m);
  console.log(`FAIL ${m}`);
};
const watch = (page, tag) => {
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && fail(`${tag}: console ${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => fail(`${tag}: exception: ${e.message}`));
  page.on('request', (r) => !r.url().startsWith(origin) && !r.url().startsWith('data:') && fail(`${tag}: request to another origin: ${r.url()}`));
  page.on('requestfailed', (r) => fail(`${tag}: request failed: ${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => r.status() >= 400 && fail(`${tag}: ${r.status()} ${r.url()}`));
};
const scrollY = (page) => page.evaluate(() => window.scrollY);
// The wheel over the element's middle must move the page, not something inside it.
async function wheelScrolls(page, loc) {
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const bb = await loc.boundingBox();
  const vh = page.viewportSize().height;
  await page.mouse.move(bb.x + bb.width / 3, Math.min(bb.y + bb.height / 2, vh - 40));
  const y0 = await scrollY(page);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  return (await scrollY(page)) - y0 >= 200;
}

// Each demo's control reflects the state its scene answered with.
const demoState = (page) => page.$$eval('.demo', (figs) => figs.map((f) => ({ frame: !!f.querySelector('.demo-frame'), playing: f.querySelector('.demo-ctl')?.dataset.paused === 'false', t: Number(f.dataset.t) })));
const playingCount = async (page) => (await demoState(page)).filter((d) => d.playing).length;
// Brings a demo to the middle of the viewport, as a reader scrolling to it would.
const toDemo = (page, k) => page.locator('.demo').nth(k).evaluate((e) => e.scrollIntoView({ block: 'center' }));

const browser = await chromium.launch();
for (const p of paths.length ? paths : ['/']) {
  for (const width of [1440, 390]) {
    const tag = `${width}${p.replace(/\//g, '-').replace(/-$/, '')}`;
    const vh = width > 600 ? 900 : 844;
    const ctx = await browser.newContext({ viewport: { width, height: vh }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    watch(page, tag);
    await page.goto(origin + p, { waitUntil: 'load' });
    await page.waitForTimeout(500);

    // The live demos, one by one from the top.
    const demos = await page.locator('.demo').count();
    if (demos < 1) fail(`${tag}: no demos on the page`);
    if ((await page.locator('.demo-frame').count()) !== 0) fail(`${tag}: a demo scene loaded before it came into view`);
    for (let k = 0; k < demos; k++) {
      const dt = `${tag} demo ${k + 1}`;
      const fig = page.locator('.demo').nth(k), ctl = fig.locator('.demo-ctl'), fr = fig.locator('.demo-frame');
      if ((await demoState(page)).slice(k).some((d) => d.frame)) fail(`${dt}: loaded before it came into view`);
      await toDemo(page, k);
      await page.waitForTimeout(1800);
      const st = await demoState(page);
      if ((await fr.count()) !== 1) { fail(`${dt}: ${await fr.count()} iframes once in view`); continue; }
      if ((await fr.getAttribute('sandbox')) !== 'allow-scripts') fail(`${dt}: the sandbox is "${await fr.getAttribute('sandbox')}"`);
      if ((await fr.evaluate((e) => getComputedStyle(e).pointerEvents)) !== 'none') fail(`${dt}: the iframe takes pointer events`);
      if (!st[k].playing) fail(`${dt}: not playing once in view`);
      const others = st.map((d, i) => (i !== k && d.playing ? i + 1 : 0)).filter(Boolean);
      if (others.length) fail(`${dt}: demo(s) ${others.join(', ')} play at the same time`);
      await fig.screenshot({ path: path.join(shots, `${tag}-demo-${k + 1}.png`) });
      // Pause holds the frame; play continues from it, in the same iframe.
      await ctl.click();
      await page.waitForTimeout(400);
      if ((await ctl.getAttribute('data-paused')) !== 'true') fail(`${dt}: did not pause`);
      const tp = Number(await fig.getAttribute('data-t'));
      await page.waitForTimeout(800);
      const handle = await fr.elementHandle();
      await ctl.click();
      await page.waitForTimeout(300);
      const tq = Number(await fig.getAttribute('data-t'));
      if ((await ctl.getAttribute('data-paused')) !== 'false') fail(`${dt}: did not play again`);
      if (!(tq >= tp && tq - tp < 0.6)) fail(`${dt}: play did not continue from the paused frame (${tp} → ${tq} s)`);
      if (!(await handle.evaluate((e) => e.isConnected)) || (await fr.count()) !== 1) fail(`${dt}: the iframe was replaced`);
      if (!(await wheelScrolls(page, fig.locator('.demo-box')))) fail(`${dt}: the wheel over it did not scroll the page`);
    }
    // Scrolled away from every demo, none plays.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    if (await playingCount(page)) fail(`${tag}: a demo plays with none in view`);

    // The whole page, step by step, so every lazy image loads; never more than one demo plays.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    let most = 0;
    for (let y = 0; y < height; y += 300) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(250);
      most = Math.max(most, await playingCount(page));
    }
    if (most > 1) fail(`${tag}: ${most} demos played at once while scrolling`);
    await page.waitForLoadState('networkidle');
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`${tag}: the page scrolls sideways`);
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.getAttribute('src')));
    if (broken.length) fail(`${tag}: broken images: ${broken.join(', ')}`);
    const inner = await page.evaluate(() =>
      [...document.querySelectorAll('.pg *')]
        .filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
        .map((e) => e.className || e.tagName),
    );
    if (inner.length) fail(`${tag}: elements that scroll on their own: ${inner.slice(0, 6).join(' | ')}`);

    // Show work opens in a screen.
    const tog = page.locator('.ah-stage-toggle:visible').first();
    if (await tog.count()) {
      await tog.scrollIntoViewIfNeeded();
      await tog.click();
      if ((await tog.getAttribute('aria-expanded')) !== 'true') fail(`${tag}: Show work did not open`);
      await tog.click();
    } else fail(`${tag}: no Show work on the page`);

    // Copy puts the install prompt on the clipboard.
    const cp = page.locator('.ag-win [data-copy]').first();
    await cp.scrollIntoViewIfNeeded();
    await cp.click();
    await page.waitForTimeout(200);
    if ((await cp.textContent()) !== 'Copied') fail(`${tag}: Copy says "${await cp.textContent()}"`);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    if (!clip.startsWith('Please install Open Habitat') || !clip.includes('docs/operations.md')) fail(`${tag}: Copy put "${clip}" on the clipboard`);

    // The wheel over every feature screen scrolls the page (desktop: screens sit beside the text).
    if (width > 900)
      for (let k = 0, n = await page.locator('.b-scr').count(); k < n; k++)
        if (!(await wheelScrolls(page, page.locator('.b-scr').nth(k)))) fail(`${tag}: the wheel over feature screen ${k + 1} did not scroll the page`);

    // Screenshots down the page.
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const n = Math.min(16, Math.ceil(h / vh));
    for (let i = 0; i < n; i++) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round((i * (h - vh)) / Math.max(1, n - 1)));
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(shots, `${tag}-${String(i).padStart(2, '0')}.png`) });
    }
    await ctx.close();

    // Reduced motion: every demo stays on its poster until play is pressed,
    // and moving on to the next demo starts nothing.
    const rctx = await browser.newContext({ viewport: { width, height: vh }, reducedMotion: 'reduce' });
    const rp = await rctx.newPage();
    watch(rp, `${tag} reduced`);
    await rp.goto(origin + p, { waitUntil: 'load' });
    const rd = await rp.locator('.demo').count();
    for (let k = 0; k < rd; k++) {
      await toDemo(rp, k);
      await rp.waitForTimeout(600);
      if ((await rp.locator('.demo-frame').count()) !== 0 || !(await rp.locator('.demo-poster').nth(k).isVisible())) fail(`${tag} reduced: demo ${k + 1} does not stay on its poster`);
      if ((await rp.locator('.demo-ctl').nth(k).getAttribute('data-paused')) !== 'true') fail(`${tag} reduced: demo ${k + 1}'s control does not offer play`);
    }
    if (rd) {
      const ctl = rp.locator('.demo-ctl').nth(0);
      await toDemo(rp, 0);
      await ctl.click();
      await rp.waitForTimeout(1500);
      if ((await rp.locator('.demo-frame').count()) !== 1 || (await ctl.getAttribute('data-paused')) !== 'false') fail(`${tag} reduced: play did not start the scene`);
      if (rd > 1) {
        await toDemo(rp, 1);
        await rp.waitForTimeout(800);
        if ((await ctl.getAttribute('data-paused')) !== 'true') fail(`${tag} reduced: the demo kept playing out of view`);
        if ((await rp.locator('.demo-frame').count()) !== 1 || (await playingCount(rp))) fail(`${tag} reduced: the next demo started by itself`);
        await toDemo(rp, 0);
        await rp.waitForTimeout(800);
        if (await playingCount(rp)) fail(`${tag} reduced: the demo started again by itself`);
      }
    } else fail(`${tag} reduced: no demo`);
    await rctx.close();
  }
}
await browser.close();
server.close();
if (fails.length) {
  console.log(`${fails.length} failure(s)`);
  process.exit(1);
}
console.log(`ok: ${(paths.length ? paths : ['/']).join(' ')} at 1440 and 390 px; screenshots in ${shots}`);
