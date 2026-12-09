// node scripts/og-image.mjs [<out-dir>]
// node scripts/og-image.mjs --github <out-dir>  (writes only social-preview.png)
// Renders the site's share image (og:image, 1200 × 630) and its 180 px
// apple-touch-icon from HTML with Playwright into public/og.png and
// public/apple-touch-icon.png, or into <out-dir>. The share image is the product's own
// look: the design system's tokens and fonts, the mark from
// src/components/mark.ts, the hero's headline and eyebrow (read from the
// front page's content.mjs) and the hero capture
// (public/landing/hero/hero.webp, the fictional Example Studio). Everything it
// loads is a local file, so the image has no outside resources.
//
// Share previews crop: some apps show a centred square or a 1.91:1 strip, and
// every app shows it small (about 400 px wide). So the headline sits in the
// middle third, large enough to read at a third of its size, and the capture
// below it is a glimpse, not something to read.
//
// Playwright comes from web/node_modules, or PROTO_WEB=<dir with package.json
// and node_modules>, as in check-landing.mjs. The page HTML is written to
// $TMPDIR (os.tmpdir()).
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mark } from '../src/components/mark.ts';
import { landingRound } from '../landing.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const repo = path.join(site, '..');
const require = createRequire(path.join(process.env.PROTO_WEB || path.join(repo, 'web'), 'package.json'));
const { chromium } = require('playwright');

const [target, githubOut] = process.argv.slice(2);
const github = target === '--github';
if (github && !githubOut) throw new Error('--github requires an output directory outside the repository');
const outDir = path.resolve((github ? githubOut : target) || path.join(site, 'public'));
const file = (p) => pathToFileURL(path.join(site, p)).href;

// The hero's headline, the line under it and the eyebrow, as the front page says them.
const { hero, eyebrow } = await import(pathToFileURL(path.join(landingRound, 'content.mjs')).href);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const headline = esc(hero.h1);
const sub = esc(hero.sub);

const width = github ? 1280 : 1200;
const height = github ? 640 : 630;
const og = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="${file('../design-system/styles.css')}">
<link rel="stylesheet" href="${file('src/styles/brand.css')}">
<style>
  html, body { margin: 0; }
  body {
    width: ${width}px; height: ${height}px; overflow: hidden; position: relative;
    background: var(--ah-bg); color: var(--ah-ink);
    font-family: var(--ah-font); -webkit-font-smoothing: antialiased;
  }
  .head { position: absolute; inset: 0 0 auto; text-align: center; padding-top: 40px; }
  .brand {
    display: inline-flex; align-items: center; gap: 12px;
    font-size: 30px; font-weight: 600; letter-spacing: -0.01em;
  }
  .brand .oh-mark { color: var(--ah-accent); }
  h1 {
    margin: 22px auto 0; max-width: 1060px; font-size: 62px; line-height: 1.04;
    letter-spacing: -0.03em; font-weight: 600; text-wrap: balance;
  }
  .sub { margin: 8px 0 0; font-size: 34px; line-height: 1.15; font-weight: 500; letter-spacing: -0.02em; color: var(--ah-ink-2); }
  .eyebrow { margin: 16px 0 0; font-size: 22px; color: var(--ah-muted); letter-spacing: 0.01em; }
  /* The capture spans the full width: its background is a soft vignette, so
     a band colour beside it would show a seam. */
  .band { position: absolute; inset: ${github ? 290 : 346}px 0 0; overflow: hidden; }
  .band img { position: absolute; left: 0; top: ${github ? -48 : -24}px; width: ${width}px; }
</style>
</head>
<body>
  <div class="band"><img src="${file('public/landing/hero/hero.webp')}" alt=""></div>
  <div class="head">
    <div class="brand">${mark('idle', 40)}<span>Open Habitat</span></div>
    <h1>${headline}</h1>
    <p class="sub">${sub}</p>
    ${github ? '' : `<p class="eyebrow">${esc(eyebrow)}</p>`}
  </div>
</body>
</html>`;

// The touch icon: the mark in the accent colour on the page background,
// inside the safe area iOS leaves when it rounds the corners.
const icon = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="${file('../design-system/styles.css')}">
<link rel="stylesheet" href="${file('src/styles/brand.css')}">
<style>
  html, body { margin: 0; }
  body { width: 180px; height: 180px; display: grid; place-items: center; background: var(--ah-bg); }
  .oh-mark { color: var(--ah-accent); }
</style>
</head>
<body>${mark('idle', 112)}</body>
</html>`;

const shots = [
  { name: github ? 'social-preview.png' : 'og.png', html: og, width, height, fonts: ['600 62px "Instrument Sans"'] },
];
if (!github) shots.push({ name: 'apple-touch-icon.png', html: icon, width: 180, height: 180, fonts: [] });

const tmp = mkdtempSync(path.join(os.tmpdir(), 'og-image-'));
const browser = await chromium.launch();
try {
  for (const { name, html, width, height, fonts } of shots) {
    const page = path.join(tmp, `${name}.html`);
    const out = path.join(outDir, name);
    writeFileSync(page, html);
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const outside = [];
    tab.on('request', (r) => { if (!r.url().startsWith('file:')) outside.push(r.url()); });
    await tab.goto(pathToFileURL(page).href, { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    const missing = await tab.evaluate((list) => list.filter((f) => !document.fonts.check(f)), fonts);
    if (outside.length || missing.length) {
      throw new Error(`${name}: outside requests: ${outside.join(', ') || 'none'}; missing fonts: ${missing.join(', ') || 'none'}`);
    }
    await tab.screenshot({ path: out, type: 'png' });
    await tab.close();
    console.log(`${path.relative(process.cwd(), out)} ${Math.round(statSync(out).size / 1024)} KB`);
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
