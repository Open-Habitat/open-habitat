// node design-system/prototypes/check-round.mjs rounds/<name> [--out <evidence-dir>]
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {roundInfo, requireWeb, checkSources} from './round-config.mjs';
import {checkPicker} from './picker-check.mjs';

export async function checkRound(round, {out = join(round.out, 'checks'), input = join(round.out, 'offline.html'), compare} = {}) {
  checkSources(round);
  const config = round.check;
  assert.ok(config && typeof config.ready === 'string' && config.ready.trim(), 'Export const check = {ready: <selector>, clicks: [[<selector>, ...], ...]} in round.tsx');
  assert.ok(Array.isArray(config.clicks) && config.clicks.length > 1 && config.clicks.every(list => Array.isArray(list) && list.every(s => typeof s === 'string' && s.trim())), 'check.clicks needs one selector list per direction');
  const {chromium} = requireWeb('playwright');
  const html = readFileSync(input, 'utf8');
  const before = compare ? readFileSync(compare, 'utf8') : undefined;
  mkdirSync(out, {recursive:true});
  const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? {executablePath:process.env.PROTO_CHROMIUM} : {});
  let captures = 0;
  try {
    for (const theme of ['light', 'dark']) for (const width of [1440, 390]) for (let direction = 0; direction < config.clicks.length; direction++) {
      const tag = `${direction + 1}-${theme}-${width}`;
      const renders = [];
      for (const [kind, body] of before ? [['before', before], ['after', html]] : [['after', html]]) {
        const page = await browser.newPage({viewport:{width,height:width === 390 ? 844 : 900}, deviceScaleFactor:width === 390 ? 2 : 1, hasTouch:width === 390, reducedMotion:'reduce'});
        page.setDefaultTimeout(10000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        await page.clock.setFixedTime(new Date('2026-12-01T10:00:00Z'));
        const url = `http://prototype.test/?v=${direction + 1}&theme=${theme}`;
        await page.route('**/*', route => {
          if (route.request().url() === url && route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html', body});
          errors.push(`Unexpected request: ${route.request().url()}`);
          return route.abort();
        });
        try {
          await page.goto(url);
          await page.locator(config.ready).waitFor({state:'visible'});
          await page.evaluate(() => document.fonts.ready);
          await checkPicker(page, round.name, round.name);
          const items = page.locator('.proto-picker-item:not(.proto-picker-replay)');
          assert.equal(await items.count(), config.clicks.length, 'click lists must cover every direction');
          assert.equal(await items.nth(direction).getAttribute('aria-current'), 'true', `${tag}: requested direction`);
          assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme, `${tag}: requested theme`);
          // Exercise the picker before a round's clicks can open a modal,
          // whose focus/pointer containment correctly blocks harness chrome.
          const next = (direction + 1) % config.clicks.length;
          await items.nth(next).click();
          await checkPicker(page, round.name, round.name);
          assert.equal(await items.nth(next).getAttribute('aria-current'), 'true', `${tag}: picker switches`);
          await items.nth(direction).click();
          const shots = [];
          async function capture(step) {
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}/${step}: horizontal overflow`);
            // Portals and resize observers may settle after the click itself.
            // Require stable pixels rather than blessing an intermediate frame.
            let previous;
            for (let attempt = 0; attempt < 20; attempt++) {
              const image = await page.screenshot({animations:'disabled'});
              if (previous?.equals(image)) {
                writeFileSync(join(out, `${tag}-${kind}-${step}.png`), image);
                shots.push(image);
                captures++;
                return;
              }
              previous = image;
              await page.waitForTimeout(100);
            }
            throw new Error(`${tag}/${step}: render did not settle`);
          }
          await capture(0);
          for (const [index, selector] of config.clicks[direction].entries()) {
            await page.locator(selector).click();
            await capture(index + 1);
          }
          assert.deepEqual(errors, [], `${tag}: clean console and no external requests`);
          renders.push(shots);
        } finally { await page.close(); }
      }
      if (before) for (let step = 0; step < renders[0].length; step++) {
        assert.ok(renders[0][step].equals(renders[1][step]), `${tag}/${step}: rendered pixels differ (see ${out})`);
      }
    }
  } finally { await browser.close(); }
  return {captures, out};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log('Usage: node design-system/prototypes/check-round.mjs rounds/<name> [--out <evidence-dir>]');
  } else {
    try {
      if (!(args.length === 1 || (args.length === 3 && args[1] === '--out' && args[2].trim()))) throw new Error('Expected rounds/<name> [--out <evidence-dir>]');
      const result = await checkRound(roundInfo(args[0]), args.length === 3 ? {out:resolve(args[2])} : {});
      console.log(`ok: ${result.captures} captures in ${result.out}`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = error.code ? 2 : 1;
    }
  }
}
