// node scripts/check-landing.mjs <site-dir> <shots-dir> [--blog-only|--blog-fixture] [<landing-path>...]
// Checks the blog index, feed and every built post as well as the landing page.
// --blog-only skips the landing checks; --blog-fixture expects the draft pages
// (one with a demo, one without) in a separate test build, but never in the
// index or feed. A shared post shows its own demo poster as a JPEG of the
// declared size with the poster's description, or the site's image when it
// has no demo, and states when it was published. Without JavaScript a demo
// says that it cannot play and still shows its poster. The feed parses, and
// each item carries the post as plain HTML a reader can show (absolute
// links, no scripts, styles, frames or inline drawings), the demo's poster
// linking to the post, and a publication time on the post's own date that is
// not midnight. The front page announces the feed as the blog pages do.
// Serves a built site (dist/) on 127.0.0.1 and opens each path (default /)
// in Chromium at 1440 and 390 px, once with the system asking for Päivä
// (light) and once for Yö (dark); the page must follow it. In each theme the
// text of the page's own frame (not the product screens and demos) must
// reach WCAG AA contrast against what it sits on. The top bar's Day/Night
// choice: it shows the theme in aria-pressed, a click or Enter or Space
// switches the theme, the choice is stored in localStorage['starlight-theme']
// as the documentation's theme menu stores it and holds over a reload and on
// the documentation, and the head sets the theme before the page's styles
// so a Yö reader sees no light flash. The feature rows' live demos: every demo
// starts on its poster with a play button and no scene; play makes its
// iframe (sandboxed to scripts, no pointer events) and plays it; pause holds
// the frame and play continues from it in the same iframe; playing another
// demo pauses the one that played; a demo that leaves the screen pauses;
// never more than one plays; full screen opens and closes (button and F);
// Space/K play and pause from the keyboard; every button has a label. The
// chapter bar is proportional and on one row; chapter hover/focus previews
// the shared readout and activating a segment starts playback at its start.
// The wheel over a demo scrolls the page; on a touch screen the corner buttons
// show without hover. Pressing play must not flash: the frames painted in
// the first 700 ms (the screencast) show no blank frame and no change from
// one frame to the next larger than a fade's step. Then it opens Show work in a screen, presses Copy on
// the install prompt and reads the clipboard, and turns the wheel over every
// screen (the page must scroll, nothing scrolls on its own). Under reduced
// motion no demo loads a scene until play, play still plays without a
// blank frame, and the frame's transitions are off. It fails on a console error or warning, an
// uncaught exception, a failed or 4xx/5xx request, any request to another
// origin, a broken image or sideways scrolling. Screenshots go down the page
// and of each demo. Playwright comes from website/node_modules (overridable
// with PROTO_WEB=<dir with package.json and node_modules>). Exits 1 with
// the list of failures.
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const website = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(path.join(process.env.PROTO_WEB || website, 'package.json'));
const { chromium } = require('playwright');
const [dir, shots, ...args] = process.argv.slice(2);
const fixtureBuild = args.includes('--blog-fixture');
const blogOnly = fixtureBuild || args.includes('--blog-only');
const paths = args.filter((arg) => arg !== '--blog-only' && arg !== '--blog-fixture');
if (!dir || !shots || paths.some((p) => !p.startsWith('/')) || (blogOnly && paths.length)) {
  console.error('usage: node scripts/check-landing.mjs <site-dir> <shots-dir> [--blog-only|--blog-fixture] [<landing-path>...]');
  process.exit(2);
}
mkdirSync(shots, { recursive: true });

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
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
  page.on('request', (r) => new URL(r.url()).origin !== origin && !r.url().startsWith('data:') && fail(`${tag}: request to another origin: ${r.url()}`));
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

// Text in the page's own frame that falls under WCAG AA: 4.5:1, or 3:1 for
// large text (24 px, or 18.66 px bold). The background is what the text sits
// on: its own and its ancestors' background colours, composed down to the
// first opaque one. Text over an image or a gradient, the product screens
// (.blk, drawn by the product's own CSS) and the demos (scenes and posters)
// are left out.
const lowContrast = (page) =>
  page.evaluate(() => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [r, g, b, a]; };
    const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1); };
    const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const out = [];
    for (const el of document.querySelectorAll('.pg *')) {
      if (el.closest('.blk, .demo-box, svg, [aria-hidden="true"]')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
      const layers = [];
      let unknown = false;
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage !== 'none') { unknown = true; break; }
        const bg = parse(s.backgroundColor);
        if (bg && bg[3] > 0) { layers.push(bg); if (bg[3] >= 1) break; }
      }
      if (unknown) continue;
      let bg = [255, 255, 255, 1];
      for (const l of layers.reverse()) bg = over(l, bg);
      const fg = over(parse(cs.color), bg);
      const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      const k = ratio(fg, bg);
      if (k < need) out.push(`"${el.textContent.trim().slice(0, 40)}" (${el.tagName.toLowerCase()}.${[...el.classList].join('.')}) ${k.toFixed(2)}:1, needs ${need}:1`);
    }
    return out;
  });
const themeOf = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const pressed = (page) => page.$$eval('[data-theme-choice]', (bs) => bs.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.themeChoice));
const stored = (page) => page.evaluate(() => localStorage.getItem('starlight-theme'));
const imageIs = (img, suffix) => img.evaluate((el, end) => el.complete && el.naturalWidth > 0 && el.currentSrc.endsWith(end), suffix);
const sceneRoot = (fig) => fig.frameLocator('.demo-frame').locator('html');

async function checkChapterLayout(fig, tag) {
  const valid = await fig.evaluate((f) => {
    const buttons = [...f.querySelectorAll('.demo-track button')];
    const starts = buttons.map((b) => Number(b.dataset.start));
    const remaining = starts.slice(1).concat(Number(f.dataset.dur));
    const rects = buttons.map((b) => b.getBoundingClientRect());
    const totalWidth = rects.reduce((sum, r) => sum + r.width, 0);
    const meta = f.querySelector('.demo-meta');
    return buttons.length >= 2 && starts[0] === 0 && buttons.every((b, i) =>
      !b.textContent.trim() && b.getAttribute('aria-label') && rects[i].y === rects[0].y &&
      Math.abs(rects[i].width - totalWidth * (remaining[i] - starts[i]) / Number(f.dataset.dur)) < 1) &&
      meta.getBoundingClientRect().top >= rects[0].bottom &&
      meta.querySelector('.demo-now').getBoundingClientRect().top === meta.querySelector('.demo-duration').getBoundingClientRect().top;
  });
  if (!valid) fail(`${tag}: expected one row of unlabelled, proportional segments above the readout`);
}

async function seekChapter(page, fig, button, activate = () => button.click({ timeout: 5000 })) {
  const start = Number(await button.getAttribute('data-start'));
  await activate();
  await page.waitForFunction(({ box, start }) => {
    const t = Number(box.dataset.t);
    return box.dataset.state === 'playing' && t >= start && t <= start + 0.6;
  }, { box: await fig.locator('.demo-box').elementHandle(), start }, { timeout: 5000 });
}

const browser = await chromium.launch();

// The theme is set in the head, before the page's styles, so the first paint is already in it.
{
  const html = await (await fetch(origin + '/')).text();
  const at = html.search(/<script[^>]*>[^<]*starlight-theme/), css = html.search(/<style|<link[^>]+stylesheet/);
  if (at < 0 || !(at < css) || at > html.indexOf('</head>')) fail('/: the theme is not set in the head before the styles');
}
// The Day/Night choice, at both widths, starting from either system theme.
for (const width of [1440, 390])
  for (const system of ['light', 'dark']) {
    const tag = `${width} theme from ${system}`;
    const other = system === 'light' ? 'dark' : 'light';
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: system });
    const page = await ctx.newPage();
    watch(page, tag);
    await page.goto(origin + '/', { waitUntil: 'load' });
    if ((await themeOf(page)) !== system || String(await pressed(page)) !== system) fail(`${tag}: the page shows ${await themeOf(page)} (pressed ${await pressed(page)}) for a ${system} system`);
    if ((await stored(page)) !== null) fail(`${tag}: a choice was stored before the reader made one`);
    const labels = await page.$$eval('[data-theme-choice]', (bs) => bs.map((b) => b.getAttribute('aria-label')));
    if (String(labels) !== 'Day,Night') fail(`${tag}: the choice's labels are ${labels}`);
    const btn = (t) => page.locator(`[data-theme-choice="${t}"]`);
    if (!(await btn(other).isVisible())) { fail(`${tag}: the theme choice is not visible`); await ctx.close(); continue; }
    await btn(other).click();
    if ((await themeOf(page)) !== other || String(await pressed(page)) !== other || (await stored(page)) !== other) fail(`${tag}: clicking ${other} shows ${await themeOf(page)}, pressed ${await pressed(page)}, stored ${await stored(page)}`);
    await page.reload({ waitUntil: 'load' });
    if ((await themeOf(page)) !== other || String(await pressed(page)) !== other) fail(`${tag}: ${other} did not hold over a reload (${await themeOf(page)})`);
    // The documentation follows the same choice.
    await page.goto(origin + '/docs/', { waitUntil: 'load' });
    if ((await themeOf(page)) !== other) fail(`${tag}: the documentation shows ${await themeOf(page)} after ${other} was chosen on the front page`);
    await page.goto(origin + '/', { waitUntil: 'load' });
    // The keyboard: Enter and Space on a focused button.
    await btn(system).focus();
    await page.keyboard.press('Enter');
    if ((await themeOf(page)) !== system || (await stored(page)) !== system) fail(`${tag}: Enter on ${system} did not switch`);
    await btn(other).focus();
    await page.keyboard.press('Space');
    if ((await themeOf(page)) !== other || (await stored(page)) !== other) fail(`${tag}: Space on ${other} did not switch`);
    await page.locator('.j-top').screenshot({ path: path.join(shots, `${width}-theme-from-${system}-top.png`) });
    // Auto (an empty choice, as the documentation's menu stores it) follows the system again.
    await page.evaluate(() => localStorage.setItem('starlight-theme', ''));
    await page.reload({ waitUntil: 'load' });
    if ((await themeOf(page)) !== system) fail(`${tag}: Auto shows ${await themeOf(page)}`);
    await page.emulateMedia({ colorScheme: other });
    await page.waitForTimeout(100);
    if ((await themeOf(page)) !== other) fail(`${tag}: on Auto the page did not follow the system to ${other}`);
    await ctx.close();
  }

// Without JavaScript a demo cannot play: the page says so in place, the
// poster is still shown, no play button is offered, and the still it links to exists.
async function checkNoScript(browser, url, tag) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  watch(page, `${tag} without JavaScript`);
  try {
    await page.goto(origin + url, { timeout: 10000 });
    const note = page.locator('.demo-noscript');
    if (await note.count() !== 1) throw new Error('the demo has no <noscript> note');
    await note.scrollIntoViewIfNeeded({ timeout: 5000 });
    if (!(await note.isVisible()) || !/JavaScript/.test(await note.textContent())) fail(`${tag}: no visible note that the demo needs JavaScript`);
    const poster = page.locator('.demo-poster');
    if (!(await poster.isVisible()) || await page.locator('.demo button:visible').count()) fail(`${tag}: without JavaScript the demo must show its poster and no buttons`);
    const still = await note.locator('a').getAttribute('href');
    if (still !== await poster.getAttribute('src')) fail(`${tag}: the no-script note does not link to the poster`);
    const response = await page.goto(origin + still, { timeout: 10000 });
    if (!response?.ok() || !/^image\//.test(response.headers()['content-type'] || '')) fail(`${tag}: the no-script still ${still} is not an image`);
    await page.goBack();
    await note.scrollIntoViewIfNeeded({ timeout: 5000 });
    await page.screenshot({ path: path.join(shots, `blog-${url.split('/')[2]}-noscript.png`) });
  } catch (error) {
    fail(`${tag} without JavaScript: ${error.message}`);
  } finally {
    await ctx.close();
  }
}

async function checkBlog(browser) {
  const fixture = '/blog/demo-fixture/', textFixture = '/blog/text-fixture/';
  const head = (page, selector) => page.locator(`head ${selector}`).getAttribute('content', { timeout: 5000 });
  let feedItems = {};
  const posts = readdirSync(path.join(root, 'blog'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(root, 'blog', entry.name, 'index.html')))
    .map(({ name }) => `/blog/${name}/`);
  const fixtureScene = existsSync(path.join(root, 'blog', 'fixtures', 'playback.html'));
  if ([fixture, textFixture].some((draft) => posts.includes(draft) !== fixtureBuild) || fixtureScene !== fixtureBuild) fail('blog: a draft fixture or its scene is missing from the test build or leaked into production');
  const expected = posts.filter((post) => post !== fixture && post !== textFixture).sort();
  for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
    // Record attempts but never send a test visit to an external server.
    await ctx.route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      for (const url of ['/blog/', ...posts]) {
        const page = await ctx.newPage();
        const tag = `${url} ${theme} ${width}px`;
        watch(page, tag);
        const scenes = [];
        page.on('request', (r) => { if (r.isNavigationRequest() && r.url() !== origin + url) scenes.push(r.url()); });
        try {
          await page.goto(origin + url, { timeout: 10000 });
          await page.locator(`html[data-theme="${theme}"]`).waitFor({ state: 'attached', timeout: 5000 });
          const alternate = await page.locator('head link[rel=alternate][type="application/rss+xml"]').getAttribute('href', { timeout: 5000 });
          if (alternate !== '/blog/rss.xml') fail(`${tag}: no RSS autodiscovery`);
          const canonical = await page.locator('head link[rel=canonical]').getAttribute('href', { timeout: 5000 });
          if (new URL(canonical).pathname !== url) fail(`${tag}: wrong canonical URL`);
          // Visit off-screen media as well; lazy images must not evade the network check.
          await page.locator('img[loading=lazy], iframe[loading=lazy]').evaluateAll((nodes) => {
            for (const node of nodes) node.loading = 'eager';
          });
          await page.locator('img').evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
          if (url === '/blog/') {
            const links = await page.locator('main li h2 a').evaluateAll((nodes) => nodes.map((a) => a.pathname));
            const dates = await page.locator('main li time').evaluateAll((nodes) => nodes.map((t) => t.dateTime));
            if (JSON.stringify([...links].sort()) !== JSON.stringify(expected) || dates.some((date, i) => i > 0 && date > dates[i - 1])) {
              fail(`${tag}: index must list the published pages newest first`);
            }
            const feed = await page.evaluate(async () => {
              const response = await fetch('/blog/rss.xml');
              const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
              if (!response.ok || doc.documentElement.tagName !== 'rss' || doc.querySelector('parsererror')) return null;
              return [...doc.querySelectorAll('item')].map((item) => {
                const link = item.querySelector('link').textContent;
                const encoded = item.getElementsByTagNameNS('http://purl.org/rss/1.0/modules/content/', 'encoded')[0];
                const body = new DOMParser().parseFromString(encoded?.textContent || '', 'text/html').body;
                const published = new Date(item.querySelector('pubDate').textContent);
                return {
                  path: new URL(link).pathname,
                  published: Number.isNaN(+published) ? '' : published.toISOString(),
                  text: body.textContent.trim().length,
                  // What a feed reader would drop, break or show as stray text.
                  unreadable: [...body.querySelectorAll('script, style, link, iframe, svg, button')].map((node) => node.tagName.toLowerCase()),
                  relative: [...body.querySelectorAll('[href], [src]')].map((node) => node.getAttribute('href') ?? node.getAttribute('src')).filter((url) => !/^https?:\/\//.test(url)),
                  // Images that link to the post, as paths on this site.
                  posters: [...body.querySelectorAll('a > img')].filter((img) => img.parentElement.href === link).map((img) => ({ path: new URL(img.src).pathname, alt: img.alt })),
                };
              });
            });
            if (JSON.stringify(feed?.map((item) => item.path)) !== JSON.stringify(links)) fail(`${tag}: feed and index disagree`);
            feedItems = Object.fromEntries((feed || []).map((item) => [item.path, item]));
            for (const [i, item] of (feed || []).entries()) {
              if (!item.text) fail(`${tag}: the feed item ${item.path} has no content:encoded text`);
              if (item.unreadable.length) fail(`${tag}: the feed item ${item.path} carries markup a feed reader cannot show: ${[...new Set(item.unreadable)].join(', ')}`);
              if (item.relative.length) fail(`${tag}: the feed item ${item.path} has relative URLs: ${item.relative.join(', ')}`);
              if (item.published.slice(0, 10) !== dates[i] || item.published.slice(11, 19) === '00:00:00') fail(`${tag}: the feed item ${item.path} must be dated on the post's day, not at midnight (${item.published})`);
            }
          } else {
            if (scenes.length || await page.locator('.demo-frame').count()) fail(`${tag}: a scene loaded before play`);
            if ((url === fixture || url === textFixture) && await head(page, 'meta[name=robots]') !== 'noindex, nofollow') {
              fail(`${tag}: the draft fixture can be indexed`);
            }
            const published = await head(page, 'meta[property="article:published_time"]');
            if (Number.isNaN(+new Date(published)) || published.slice(0, 10) !== await page.locator('article time').getAttribute('datetime') || published.slice(11, 19) === '00:00:00') {
              fail(`${tag}: article:published_time must be a time on the post's date, not midnight (${published})`);
            }
            // A shared link shows the post's own demo poster; a post without a demo
            // shows the image it names, or the site's when it names none.
            const hasDemo = await page.locator('.demo').count() === 1;
            if (url === fixture && !hasDemo || url === textFixture && hasDemo) fail(`${tag}: ${hasDemo ? 'a demo on the text-only fixture' : 'no demo on the demo fixture'}`);
            const shared = new URL(await head(page, 'meta[property="og:image"]'));
            const sharedAlt = await head(page, 'meta[property="og:image:alt"]');
            if (shared.href !== await head(page, 'meta[name="twitter:image"]') || sharedAlt !== await head(page, 'meta[name="twitter:image:alt"]')) fail(`${tag}: og:image and twitter:image disagree`);
            const own = shared.pathname === `${url}share.jpg`;
            if (!own && (hasDemo || shared.pathname !== '/og.png')) fail(`${tag}: wrong share image ${shared.pathname}`);
            if (own && url === textFixture) fail(`${tag}: the text-only fixture names no share image and must show the site's`);
            if (hasDemo && sharedAlt !== await page.locator('.demo-poster').getAttribute('alt')) fail(`${tag}: the share image is not described as the demo's poster`);
            const image = await page.evaluate(async (src) => {
              const response = await fetch(src);
              const bitmap = response.ok && await createImageBitmap(await response.blob()).catch(() => null);
              return { type: response.headers.get('content-type'), size: bitmap ? `${bitmap.width}x${bitmap.height}` : '' };
            }, shared.pathname);
            // Preview crawlers widely take JPEG and PNG, not WebP or AVIF.
            if (image.type !== (own ? 'image/jpeg' : 'image/png') || !image.size || image.size !== `${await head(page, 'meta[property="og:image:width"]')}x${await head(page, 'meta[property="og:image:height"]')}`) {
              fail(`${tag}: the share image is ${image.type} ${image.size}, not the declared size in a format previews accept`);
            }
            const item = feedItems[url];
            if (item && hasDemo && !item.posters.some((poster) => poster.path === shared.pathname && poster.alt === sharedAlt)) fail(`${tag}: the feed item does not show the demo's poster linking to the post`);
            if (hasDemo && theme === 'light') await checkNoScript(browser, url, tag);
            if (!hasDemo) {
              if (await page.locator('noscript').count()) fail(`${tag}: a no-script note without a demo`);
              if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(`${tag}: sideways scrolling`);
              await page.screenshot({ path: path.join(shots, `blog-${url.split('/')[2]}-${theme}.png`) });
              continue;
            }
            const fig = page.locator('.demo');
            const chapters = fig.getByRole('group', { name: 'Demo chapters' }).getByRole('button');
            const now = () => fig.locator('.demo-now').textContent();
            if (await page.getByRole('heading', { name: 'In this video', exact: true }).count()) fail(`${tag}: duplicate chapter list beside the demo`);
            if (await fig.getAttribute('data-chapters')) await checkChapterLayout(fig, tag);
            if (url === fixture) {
              const second = chapters.nth(1);
              const initial = 'Ask · 0:00', preview = 'Workers · 0:05';
              if (await chapters.count() !== 5 || (await now()) !== initial || (await fig.locator('.demo-duration').textContent()) !== '0:33') {
                fail(`${tag}: wrong readout on the poster`);
              }
              await page.screenshot({ path: path.join(shots, `blog-demo-fixture-poster-${theme}.png`) });
              await second.hover({ timeout: 5000 });
              if ((await now()) !== preview || (await second.getAttribute('aria-current')) !== null) fail(`${tag}: hover did not preview the chapter start`);
              await page.mouse.move(0, 0);
              if ((await now()) !== initial) fail(`${tag}: the readout did not return after hover`);
              await fig.locator('.demo-big').focus();
              await page.keyboard.press('Tab');
              await page.keyboard.press('Tab');
              if (!(await second.evaluate((b) => document.activeElement === b && b.matches(':focus-visible'))) || (await now()) !== preview) {
                fail(`${tag}: tabbing to the chapter did not show its focus and preview`);
              }
              if (scenes.length) fail(`${tag}: preview loaded the scene`);
              await seekChapter(page, fig, second, () => page.keyboard.press('Enter'));
              await second.evaluate((b) => b.blur());
              await second.and(page.locator('[aria-current=true]')).waitFor({ timeout: 5000 });
              if ((await now()) !== preview) fail(`${tag}: the active chapter did not appear after seek`);
            } else {
              await fig.locator('.demo-big').click({ timeout: 5000 });
            }
            // data-duration comes from the scene's own reply, not the optimistic play UI.
            const playing = page.locator('.demo-box[data-state=playing][data-duration]:not([data-loading])');
            await playing.waitFor({ timeout: 5000 });
            if (scenes.length !== 1) fail(`${tag}: play must load exactly one scene`);
            if (url === fixture) {
              const current = chapters.and(page.locator('[aria-current=true]'));
              await current.and(chapters.nth(2)).waitFor({ timeout: 12000 });
              if ((await now()) !== 'Keep working · 0:13' || await current.count() !== 1 ||
                  (await chapters.nth(1).evaluate((b) => parseFloat(b.style.getPropertyValue('--chapter-progress')))) !== 100) {
                fail(`${tag}: the readout and fill did not follow playback to the next chapter`);
              }
            }
            if (await chapters.count() > 1) await seekChapter(page, fig, chapters.nth(1));
            await page.locator('.demo-toggle').click({ timeout: 5000 });
            await page.locator('.demo-box[data-state=paused]').waitFor({ timeout: 5000 });
          }
          if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(`${tag}: sideways scrolling`);
          await page.screenshot({ path: path.join(shots, `blog-${url.split('/')[2] || 'index'}-${theme}.png`) });
        } catch (error) {
          fail(`${tag}: ${error.message}`);
        } finally {
          await page.close();
        }
      }
    } finally {
      await ctx.close();
    }
  }
}

await checkBlog(browser);
for (const p of blogOnly ? [] : paths.length ? paths : ['/']) {
  for (const theme of ['light', 'dark']) for (const width of [1440, 390]) {
    const tag = `${theme}-${width}${p.replace(/\//g, '-').replace(/-$/, '')}`;
    const vh = width > 600 ? 900 : 844;
    const ctx = await browser.newContext({ viewport: { width, height: vh }, colorScheme: theme, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    watch(page, tag);
    await page.goto(origin + p, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    if ((await themeOf(page)) !== theme) fail(`${tag}: the page shows ${await themeOf(page)}, the system asks for ${theme}`);
    if (await page.locator('head link[rel=alternate][type="application/rss+xml"]').getAttribute('href').catch(() => null) !== '/blog/rss.xml') fail(`${tag}: no RSS autodiscovery`);
    const other = theme === 'light' ? 'dark' : 'light';
    const switchTo = (t) => page.locator(`[data-theme-choice="${t}"]`).evaluate((b) => b.click()); // keep the demo in view
    const hero = page.locator('.hero-img');
    const heroIs = (t) => imageIs(hero, t === 'dark' ? '/hero-dark.webp' : '/hero.webp');
    const posterIs = (fig, t) => imageIs(fig.locator('.demo-poster'), t === 'dark' ? '-poster-dark.webp' : '-poster.webp');
    if (!(await heroIs(theme))) fail(`${tag}: wrong hero for ${theme}`);
    for (const m of await lowContrast(page)) fail(`${tag}: low contrast: ${m}`);

    // Every demo starts on its poster with a play button and its length, and no scene.
    const demos = await page.locator('.demo').count();
    if (demos !== 5) fail(`${tag}: expected five demos, found ${demos}`);
    const unlabelled = await page.$$eval('.demo button', (bs) => bs.filter((b) => !b.getAttribute('aria-label')).length);
    if (unlabelled) fail(`${tag}: ${unlabelled} demo button(s) without aria-label`);
    for (let k = 0; k < demos; k++) {
      const fig = page.locator('.demo').nth(k);
      await toDemo(page, k);
      await page.waitForTimeout(300);
      if (!(await fig.locator('.demo-big').isVisible()) || !/^\d+:\d\d$/.test((await fig.locator('.demo-len').textContent()) || '')) fail(`${tag} demo ${k + 1}: no play button with its length on the poster`);
      if (!(await fig.locator('.demo-poster').isVisible()) || !(await posterIs(fig, theme))) fail(`${tag} demo ${k + 1}: missing ${theme} poster`);
      await checkChapterLayout(fig, `${tag} demo ${k + 1}`);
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
      if (new URL(await fr.getAttribute('src'), origin).searchParams.get('theme') !== theme || (await sceneRoot(fig).getAttribute('data-theme')) !== theme) fail(`${dt}: scene did not start in ${theme}`);
      const said = Number(await box.getAttribute('data-duration')), shown = Number(await fig.getAttribute('data-dur'));
      if (Math.abs(said - shown) > 0.05) fail(`${dt}: the poster says ${shown} s, the scene ${said} s (DEMOS in screens.mjs)`);
      const posterChapters = JSON.parse(await fig.getAttribute('data-chapters'));
      const sceneChapters = await sceneRoot(fig).evaluate(() => window.SEGMENTS.map(({ label, start }) => ({ label, start })));
      if (JSON.stringify(sceneChapters) !== JSON.stringify(posterChapters)) fail(`${dt}: the chapter labels or starts differ from the scene`);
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
      if (k === 1) {
        // Switch mid-page while this demo plays, with demo 1 already paused and
        // demo 3 still idle. Changing theme must not navigate either iframe.
        const idle = page.locator('.demo').nth(2);
        const paused = page.locator('.demo').nth(0);
        const scroll = await page.evaluate(() => scrollY);
        const session = await sceneRoot(fig).evaluateHandle((el) => el);
        const pausedAt = (await demoState(page))[0].t;
        await switchTo(other);
        for (const demo of [paused, fig]) await demo.frameLocator('.demo-frame').locator(`html[data-theme="${other}"]`).waitFor({ state: 'attached', timeout: 5000 });
        const switched = await demoState(page);
        if (switched[0].t !== pausedAt || switched[0].playing) fail(`${dt}: paused demo did not keep its place when switching`);
        if (!switched[k].playing || !(await session.evaluate((el) => el.isConnected))) fail(`${dt}: playing demo did not switch theme in place`);
        const scrollAfter = await page.evaluate(() => scrollY);
        if (Math.abs(scrollAfter - scroll) > 1) fail(`${dt}: theme switch moved the page (${scroll} → ${scrollAfter})`);
        const currentImages = await page.$$eval('img[data-dark-src]', (imgs) => imgs.map((img) => img.getAttribute('src')));
        if (currentImages.length !== 6 || currentImages.some((src) => src.endsWith('-dark.webp') !== (other === 'dark')) || (await idle.locator('.demo-frame').count())) fail(`${dt}: hero and posters did not switch to ${other}, or an idle demo loaded`);
        await switchTo(theme);
        await session.dispose();
      }
      await seekChapter(page, fig, fig.locator('.demo-track button').nth(1));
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
    if (!clip.startsWith('Please install Open Habitat') || !clip.includes('https://github.com/Open-Habitat/open-habitat/releases/download/vX.Y.Z/operations.md')) fail(`${tag}: Copy put "${clip}" on the clipboard`);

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
    const rctx = await browser.newContext({ viewport: { width, height: vh }, colorScheme: theme, reducedMotion: 'reduce' });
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
    const tctx = await browser.newContext({ viewport: { width, height: vh }, colorScheme: theme, hasTouch: true, isMobile: width < 600 });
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
console.log(`ok: blog${fixtureBuild ? ' (including draft fixture)' : ''}${blogOnly ? '' : ` and ${(paths.length ? paths : ['/']).join(' ')}`} in Day and Night; screenshots in ${shots}`);
