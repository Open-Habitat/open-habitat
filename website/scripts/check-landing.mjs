// node scripts/check-landing.mjs <site-dir> <shots-dir> [<path>...]
// Serves a built site (dist/) on 127.0.0.1 and opens each path (default /)
// in Chromium at 1440 and 390 px. The feature rows' live demos: every demo
// starts on its poster with a play button and no scene; play makes its
// iframe (sandboxed to scripts, no pointer events) and plays it; pause holds
// the frame and play continues from it in the same iframe; playing another
// demo pauses the one that played; a demo that leaves the screen pauses;
// never more than one plays; full screen opens and closes (button and F);
// Space/K play and pause from the keyboard; every button has a label; the
// wheel over a demo scrolls the page; on a touch screen the corner buttons
// show without hover. Pressing play must not flash: the frames painted in
// the first 700 ms (the screencast) show no blank frame and no change from
// one frame to the next larger than a fade's step. Then it opens Show work in a screen, presses Copy on
// the install prompt and reads the clipboard, and turns the wheel over every
// screen (the page must scroll, nothing scrolls on its own). Under reduced
// motion no demo loads a scene until play, play still plays without a
// blank frame, and the frame's transitions are off. It fails on a console error or warning, an
// uncaught exception, a failed or 4xx/5xx request, any request to another
// origin, a broken image or sideways scrolling. Screenshots go down the page
// and of each demo. Playwright comes from web/node_modules, or
// PROTO_WEB=<dir with package.json and node_modules>. Exits 1 with the list
// of failures.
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

// Each demo's frame shows the state its scene answered with.
const demoState = (page) => page.$$eval('.demo', (figs) => figs.map((f) => { const b = f.querySelector('.demo-box'); return { frame: !!f.querySelector('.demo-frame'), state: b.dataset.state, playing: b.dataset.state === 'playing', t: Number(b.dataset.t) }; }));
const playingCount = async (page) => (await demoState(page)).filter((d) => d.playing).length;
// Brings a demo to the middle of the viewport, as a reader scrolling to it would.
const toDemo = (page, k) => page.locator('.demo').nth(k).evaluate((e) => e.scrollIntoView({ block: 'center' }));
const fsBox = (page) => page.evaluate(() => { const fe = document.fullscreenElement; return fe ? [...document.querySelectorAll('.demo-box')].indexOf(fe) : -1; });

// The frames Chromium paints while pressing play: the demo box of every
// screencast frame from just before the press to 700 ms after it, as a 48x27
// grey thumbnail, decoded in a blank page of the same context.
async function playFrames(ctx, page, fig) {
  const box = await fig.locator('.demo-box').boundingBox();
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ ts: f.metadata.timestamp, data: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 720, maxHeight: 720, everyNthFrame: 1 });
  await page.waitForTimeout(200);
  await fig.locator('.demo-big').click();
  await page.waitForTimeout(700);
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  const dec = await ctx.newPage();
  const vw = page.viewportSize().width;
  const px = await dec.evaluate(async ({ frames, box, vw }) => {
    const c = new OffscreenCanvas(48, 27), g = c.getContext('2d', { willReadFrequently: true });
    const out = [];
    for (const f of frames) {
      const bm = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${f.data}`)).blob());
      const k = bm.width / vw;
      g.drawImage(bm, (box.x + 3) * k, (box.y + 3) * k, (box.width - 6) * k, (box.height - 6) * k, 0, 0, 48, 27);
      const d = g.getImageData(0, 0, 48, 27).data, grey = [];
      for (let i = 0; i < d.length; i += 4) grey.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
      out.push({ ts: f.ts, grey });
    }
    return out;
  }, { frames, box, vw });
  await dec.close();
  return px;
}
// What a flash looks like in those frames: a blank frame (all light and flat),
// or (unless jumps is false: reduced motion cuts without a fade) a change between two frames larger than a 180 ms fade makes in one frame
// (measured 37 for the blank frame and 13 for the unscaled stage, under 6
// for the fade; allowed in proportion when frames were dropped).
function flashes(frames, { jumps = true } = {}) {
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
  const diff = (a, b) => mean(a.map((v, i) => Math.abs(v - b[i])));
  const out = [];
  if (frames.length < 2) return [`only ${frames.length} frame(s) painted`];
  const t0 = frames[0].ts;
  frames.forEach((f, i) => {
    const ms = Math.round((f.ts - t0) * 1000);
    if (mean(f.grey) > 246 && sd(f.grey) < 5) out.push(`a blank frame at ${ms} ms`);
    if (i && jumps) {
      const steps = Math.max(1, (f.ts - frames[i - 1].ts) / (1 / 60));
      const d = diff(f.grey, frames[i - 1].grey);
      if (d > 9 * steps) out.push(`a jump of ${d.toFixed(1)} at ${ms} ms`);
    }
  });
  return out;
}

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

    // Every demo starts on its poster with a play button and its length, and no scene.
    const demos = await page.locator('.demo').count();
    if (demos < 2) fail(`${tag}: ${demos} demos on the page`);
    const unlabelled = await page.$$eval('.demo button', (bs) => bs.filter((b) => !b.getAttribute('aria-label')).length);
    if (unlabelled) fail(`${tag}: ${unlabelled} demo button(s) without aria-label`);
    for (let k = 0; k < demos; k++) {
      const fig = page.locator('.demo').nth(k);
      await toDemo(page, k);
      await page.waitForTimeout(300);
      if (!(await fig.locator('.demo-big').isVisible()) || !/^\d+:\d\d$/.test((await fig.locator('.demo-len').textContent()) || '')) fail(`${tag} demo ${k + 1}: no play button with its length on the poster`);
      if (!(await fig.locator('.demo-poster').isVisible())) fail(`${tag} demo ${k + 1}: no poster`);
    }
    if ((await page.locator('.demo-frame').count()) !== 0) fail(`${tag}: a demo scene loaded before play`);
    await page.screenshot({ path: path.join(shots, `${tag}-demo-poster.png`) });

    // Each demo in turn: play makes its iframe and plays it, alone.
    for (let k = 0; k < demos; k++) {
      const dt = `${tag} demo ${k + 1}`;
      const fig = page.locator('.demo').nth(k), box = fig.locator('.demo-box'), fr = fig.locator('.demo-frame'), toggle = fig.locator('.demo-toggle');
      await toDemo(page, k);
      await page.waitForTimeout(300);
      const before = await demoState(page);
      if (before[k].frame) fail(`${dt}: a scene before play`);
      const flash = flashes(await playFrames(ctx, page, fig));
      if (flash.length) fail(`${dt}: pressing play flashes: ${flash.slice(0, 3).join('; ')}`);
      await page.waitForTimeout(800);
      const st = await demoState(page);
      if ((await fr.count()) !== 1) { fail(`${dt}: ${await fr.count()} iframes after play`); continue; }
      if ((await fr.getAttribute('sandbox')) !== 'allow-scripts') fail(`${dt}: the sandbox is "${await fr.getAttribute('sandbox')}"`);
      if ((await fr.evaluate((e) => getComputedStyle(e).pointerEvents)) !== 'none') fail(`${dt}: the iframe takes pointer events`);
      if (!st[k].playing) fail(`${dt}: not playing after play`);
      const said = Number(await box.getAttribute('data-duration')), shown = Number(await fig.getAttribute('data-dur'));
      if (Math.abs(said - shown) > 0.05) fail(`${dt}: the poster says ${shown} s, the scene ${said} s (DEMOS in screens.mjs)`);
      if (await fig.locator('.demo-big').isVisible()) fail(`${dt}: the play button stays over a playing demo`);
      const others = st.map((d, i) => (i !== k && d.playing ? i + 1 : 0)).filter(Boolean);
      if (others.length) fail(`${dt}: demo(s) ${others.join(', ')} play at the same time`);
      if (!(await page.evaluate(() => document.activeElement?.classList.contains('demo-toggle')))) fail(`${dt}: focus did not move to the pause button`);
      await box.hover();
      await page.waitForTimeout(300);
      if (Number(await fig.locator('.demo-corner').evaluate((e) => getComputedStyle(e).opacity)) < 0.99) fail(`${dt}: the corner buttons do not show on hover`);
      await fig.screenshot({ path: path.join(shots, `${tag}-demo-${k + 1}.png`) });
      // Pause holds the frame; play continues from it, in the same iframe.
      await toggle.click();
      await page.waitForTimeout(400);
      if ((await box.getAttribute('data-state')) !== 'paused' || (await toggle.getAttribute('aria-label')) !== 'Play the demo') fail(`${dt}: did not pause`);
      const tp = Number(await box.getAttribute('data-t'));
      await page.mouse.move(0, 0);
      await page.waitForTimeout(800);
      if (Number(await fig.locator('.demo-corner').evaluate((e) => getComputedStyle(e).opacity)) < 0.99) fail(`${dt}: the corner buttons hide while paused`);
      const handle = await fr.elementHandle();
      await toggle.click();
      await page.waitForTimeout(300);
      const tq = Number(await box.getAttribute('data-t'));
      if ((await box.getAttribute('data-state')) !== 'playing' || (await toggle.getAttribute('aria-label')) !== 'Pause the demo') fail(`${dt}: did not play again`);
      if (!(tp > 0 && tq >= tp && tq - tp < 0.6)) fail(`${dt}: play did not continue from the paused frame (${tp} → ${tq} s)`);
      if (!(await handle.evaluate((e) => e.isConnected)) || (await fr.count()) !== 1) fail(`${dt}: the iframe was replaced`);
      if (!(await wheelScrolls(page, box))) fail(`${dt}: the wheel over it did not scroll the page`);
    }

    // Playing another demo pauses the one that played, also while both are on the screen.
    await toDemo(page, 0);
    await page.waitForTimeout(300);
    await page.locator('.demo').nth(0).locator('.demo-toggle').click();
    await page.waitForTimeout(500);
    await page.locator('.demo').nth(1).locator('.demo-toggle').evaluate((b) => b.click());
    await page.waitForTimeout(600);
    {
      const st = await demoState(page);
      if (st[0].playing || !st[1].playing) fail(`${tag}: playing demo 2 did not pause demo 1 (${st[0].state}, ${st[1].state})`);
    }

    // Keyboard: Space and K play and pause while focus is in the frame.
    {
      const fig = page.locator('.demo').nth(0), box = fig.locator('.demo-box');
      await toDemo(page, 0);
      await fig.locator('.demo-toggle').focus();
      await page.keyboard.press('k');
      await page.waitForTimeout(500);
      if ((await box.getAttribute('data-state')) !== 'playing') fail(`${tag}: K did not play`);
      await page.keyboard.press('Space');
      await page.waitForTimeout(500);
      if ((await box.getAttribute('data-state')) !== 'paused') fail(`${tag}: Space on the button did not pause`);
    }

    // Full screen opens and closes: the button, then F and Esc.
    if (await page.evaluate(() => document.fullscreenEnabled)) {
      const fig = page.locator('.demo').nth(0), box = fig.locator('.demo-box'), fs = fig.locator('.demo-fs');
      await toDemo(page, 0);
      await box.hover();
      await fs.click();
      await page.waitForTimeout(600);
      if ((await fsBox(page)) !== 0 || !(await box.getAttribute('data-fs') !== null) || (await fs.getAttribute('aria-label')) !== 'Exit full screen') fail(`${tag}: full screen did not open`);
      else await page.screenshot({ path: path.join(shots, `${tag}-demo-fullscreen.png`) });
      await fs.click();
      await page.waitForTimeout(600);
      if ((await fsBox(page)) !== -1 || (await box.getAttribute('data-fs')) !== null || (await fs.getAttribute('aria-label')) !== 'Full screen') fail(`${tag}: full screen did not close`);
      await fig.locator('.demo-toggle').focus();
      await page.keyboard.press('f');
      await page.waitForTimeout(600);
      if ((await fsBox(page)) !== 0) fail(`${tag}: F did not open full screen`);
      // Esc is the browser's own way out, which a synthetic key press does not reach; F leaves too.
      await page.keyboard.press('f');
      await page.waitForTimeout(600);
      if ((await fsBox(page)) !== -1) {
        fail(`${tag}: F did not leave full screen`);
        await page.evaluate(() => document.exitFullscreen());
      }
    } else fail(`${tag}: the browser offers no full screen`);

    // A playing demo that leaves the screen pauses.
    await toDemo(page, 0);
    await page.locator('.demo').nth(0).locator('.demo-toggle').click();
    await page.waitForTimeout(500);
    if (!(await demoState(page))[0].playing) fail(`${tag}: demo 1 did not play again`);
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
    // Every image has finished (waited for directly: networkidle did not settle after the demo checks).
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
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

    // Reduced motion: no demo loads a scene by itself, play still plays,
    // and the frame's transitions are off.
    const rctx = await browser.newContext({ viewport: { width, height: vh }, reducedMotion: 'reduce' });
    const rp = await rctx.newPage();
    watch(rp, `${tag} reduced`);
    await rp.goto(origin + p, { waitUntil: 'load' });
    const rd = await rp.locator('.demo').count();
    for (let k = 0; k < rd; k++) {
      await toDemo(rp, k);
      await rp.waitForTimeout(400);
    }
    if ((await rp.locator('.demo-frame').count()) !== 0) fail(`${tag} reduced: a scene loaded without play`);
    if (rd) {
      const fig = rp.locator('.demo').nth(0);
      await toDemo(rp, 0);
      const moving = await fig.evaluate((f) => [...f.querySelectorAll('.demo-big, .demo-big-i, .demo-poster, .demo-corner, .demo-btn')].filter((e) => getComputedStyle(e).transitionDuration.split(',').some((d) => parseFloat(d) > 0)).length);
      if (moving) fail(`${tag} reduced: ${moving} demo element(s) still have transitions`);
      // No fade: the poster gives way to the scene in one step, never to a blank frame.
      const flash = flashes(await playFrames(rctx, rp, fig), { jumps: false });
      if (flash.length) fail(`${tag} reduced: pressing play flashes: ${flash.slice(0, 3).join('; ')}`);
      await rp.waitForTimeout(800);
      if ((await rp.locator('.demo-frame').count()) !== 1 || !(await demoState(rp))[0].playing) fail(`${tag} reduced: play did not start the scene`);
    } else fail(`${tag} reduced: no demo`);
    await rctx.close();

    // On a touch screen the corner buttons show without hover once a demo plays.
    const tctx = await browser.newContext({ viewport: { width, height: vh }, hasTouch: true, isMobile: width < 600 });
    const tp = await tctx.newPage();
    watch(tp, `${tag} touch`);
    await tp.goto(origin + p, { waitUntil: 'load' });
    if (await tp.evaluate(() => matchMedia('(hover: none)').matches)) {
      const fig = tp.locator('.demo').nth(0);
      await toDemo(tp, 0);
      await fig.locator('.demo-big').tap();
      await tp.waitForTimeout(1200);
      await tp.evaluate(() => document.activeElement?.blur());
      await tp.waitForTimeout(300);
      if (Number(await fig.locator('.demo-corner').evaluate((e) => getComputedStyle(e).opacity)) < 0.99) fail(`${tag} touch: the corner buttons do not show`);
      await tp.waitForTimeout(300);
      await fig.screenshot({ path: path.join(shots, `${tag}-demo-touch.png`) });
    } else console.log(`${tag} touch: the emulated screen still has hover; not checked`);
    await tctx.close();
  }
}
await browser.close();
server.close();
if (fails.length) {
  console.log(`${fails.length} failure(s)`);
  process.exit(1);
}
console.log(`ok: ${(paths.length ? paths : ['/']).join(' ')} at 1440 and 390 px; screenshots in ${shots}`);
