// node scripts/check-translation-pages.mjs <pages-dir> <shots-dir> <tag>...
// Serves generated translation review pages (<tag>.html) on 127.0.0.1 and
// checks each in Chromium and WebKit at phone width (390x844): two fields
// filled, the mail link's decoded address, subject and body, a long set
// whose link stays under 1,900 characters and asks for a paste, the full
// clipboard text, a reload that keeps the fields, and no sideways scroll.
// Screenshots of each page go to <shots-dir>. Playwright comes from
// website/node_modules (overridable with PROTO_WEB=<dir with package.json
// and node_modules>); `npx playwright install chromium webkit` supplies the
// browsers.
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const website = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(path.join(process.env.PROTO_WEB || website, 'package.json'));
const { chromium, webkit } = require('playwright');
const [dir, shots, ...tags] = process.argv.slice(2);
if (!dir || !shots || !tags.length) {
  console.error('usage: node scripts/check-translation-pages.mjs <pages-dir> <shots-dir> <tag>...');
  process.exit(2);
}
const root = path.resolve(dir);
mkdirSync(shots, { recursive: true });
const ADDRESS = 'jari.mustonen@iki.fi';

const server = createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root)) return res.writeHead(403).end();
  if (existsSync(p) && statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': statSync(p).size });
  createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const fails = [];
const fail = (m) => {
  fails.push(m);
  console.log(`FAIL ${m}`);
};
const check = (ok, m) => {
  if (!ok) fail(m);
};
const parseMailto = (href) => {
  check(href.startsWith('mailto:'), `not a mailto link: ${href.slice(0, 40)}`);
  const rest = href.slice('mailto:'.length);
  const q = rest.indexOf('?');
  const to = q < 0 ? rest : rest.slice(0, q);
  const fields = {};
  if (q >= 0) {
    for (const part of rest.slice(q + 1).split('&')) {
      const i = part.indexOf('=');
      fields[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1));
    }
  }
  return { to, subject: fields.subject ?? '', body: fields.body ?? '' };
};
const waitClipboard = async (page, expected) => {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await page.evaluate(() => navigator.clipboard.readText())) === expected) return true;
    } catch {
      // The write may still be settling.
    }
    await page.waitForTimeout(100);
  }
  return false;
};
const openRows = (page, count) =>
  page.evaluate((need) => {
    let found = 0;
    for (const d of document.querySelectorAll('details')) {
      d.open = true;
      found += d.querySelectorAll('textarea').length;
      if (found >= need) break;
    }
  }, count);

const browserTypes = [
  ['chromium', chromium],
  ['webkit', webkit],
];
for (const [engine, type] of browserTypes) {
  const browser = await type.launch();
  for (const tag of tags) {
    const pagePath = `/${tag}.html`;
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: engine === 'webkit' ? ['clipboard-read'] : ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    const label = `${engine} ${tag}`;
    const nextMailto = () =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          page.off('request', onRequest);
          reject(new Error(`${label}: timed out waiting for a mailto link`));
        }, 5000);
        const onRequest = (request) => {
          if (!request.url().startsWith('mailto:')) return;
          clearTimeout(timer);
          page.off('request', onRequest);
          resolve(request.url());
        };
        page.on('request', onRequest);
      });
    const mailtos = [];
    const external = [];
    page.on('request', (r) => {
      const url = r.url();
      if (url.startsWith('mailto:')) mailtos.push(url);
      else if (!url.startsWith(origin) && !url.startsWith('data:')) external.push(url);
    });
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && fail(`${label}: console ${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => fail(`${label}: exception: ${e.message}`));
    await page.goto(origin + pagePath, { waitUntil: 'load' });
    check(external.length === 0, `${label}: requests another origin: ${external.join(', ')}`);
    const autonym = (await page.locator('h1 span').first().textContent()).trim();
    check((await page.locator('#address').textContent()).trim() === ADDRESS, `${label}: address is not shown as text`);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check(fits, `${label}: the page scrolls sideways at 390 px`);

    await openRows(page, 2);
    const fields = page.locator('.row textarea');
    const first = tag === 'ja' ? 'これは修正案です' : '这是修改示例';
    const second = tag === 'ja' ? 'もう一つの修正です' : '另一个修改示例';
    await fields.nth(0).fill(first);
    await fields.nth(1).fill(second);
    const shortHref = await page.locator('#send').getAttribute('href');
    check(shortHref.length < 1900, `${label}: short link has ${shortHref.length} characters`);
    const shortMail = parseMailto(shortHref);
    check(shortMail.to === ADDRESS, `${label}: link goes to ${shortMail.to}`);
    check(shortMail.subject.includes(autonym), `${label}: subject does not name the language: ${shortMail.subject}`);
    const releaseLine = shortMail.body.split('\n')[0];
    const release = releaseLine.match(/^Open Habitat \S+ \(([^)]+)\)/)?.[1];
    check(!!release && shortMail.subject.includes(release), `${label}: subject does not name the release: ${shortMail.subject}`);
    check(shortMail.body.includes(first) && shortMail.body.includes(second), `${label}: short body lacks the corrections`);
    check(shortMail.body.includes('Correction:'), `${label}: short body lacks correction entries`);

    const firstMail = nextMailto();
    await page.locator('#send').click();
    const sentShort = parseMailto(await firstMail);
    check(sentShort.body === shortMail.body, `${label}: pressed link body differs from its href`);
    check(await waitClipboard(page, shortMail.body), `${label}: clipboard lacks the short correction text`);
    check((await page.locator('#message').textContent()).trim().length > 0, `${label}: page does not say it copied`);

    await page.reload({ waitUntil: 'load' });
    check((await fields.nth(0).inputValue()) === first && (await fields.nth(1).inputValue()) === second, `${label}: reload lost the corrections`);
    const kept = parseMailto(await page.locator('#send').getAttribute('href'));
    check(kept.body.includes(first) && kept.body.includes(second), `${label}: reloaded link lacks the corrections`);

    await openRows(page, 45);
    const long = tag === 'ja' ? '長い修正案の文章です。'.repeat(12) : '很长的修改示例文字。'.repeat(12);
    for (let i = 2; i < 42; i++) await fields.nth(i).fill(long);
    const longHref = await page.locator('#send').getAttribute('href');
    check(longHref.length < 1900, `${label}: long link has ${longHref.length} characters`);
    const longMail = parseMailto(longHref);
    check(longMail.to === ADDRESS, `${label}: long link goes to ${longMail.to}`);
    check(!longMail.body.includes(long), `${label}: long link still carries the corrections`);
    check(longMail.body.startsWith(releaseLine), `${label}: long body lacks the release line`);

    const longRequest = nextMailto();
    await page.locator('#send').click();
    const sentLong = parseMailto(await longRequest);
    check(!sentLong.body.includes(long), `${label}: pressed long link carries the corrections`);
    let expectedLong = null;
    for (let i = 0; i < 50 && !expectedLong; i++) {
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      if (clip.includes(long) && clip.includes(first) && clip.includes(second)) expectedLong = clip;
      else await page.waitForTimeout(100);
    }
    check(!!expectedLong, `${label}: clipboard lacks the long correction text`);
    if (expectedLong) {
      check(expectedLong.includes(release), `${label}: clipboard lacks the release`);
      check(expectedLong.includes('Correction:'), `${label}: clipboard lacks correction entries`);
    }
    await context.close();

    if (engine === 'chromium') {
      const shotContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const shotPage = await shotContext.newPage();
      await shotPage.goto(`${origin}${pagePath}`, { waitUntil: 'load' });
      const file = path.join(shots, `${tag}-390.png`);
      await shotPage.screenshot({ path: file, fullPage: true });
      console.log(`${engine} ${tag}: ${file}`);
      await shotContext.close();
    }
  }
  await browser.close();
}
server.close();
if (fails.length) {
  console.log(`${fails.length} failure(s)`);
  process.exit(1);
}
console.log('Translation review pages passed in Chromium and WebKit at 390 px.');
