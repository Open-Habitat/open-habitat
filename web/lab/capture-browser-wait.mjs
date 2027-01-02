// Evidence for issues/browser-button-shows-wait: the browser's waiting mark
// at the chosen moments, light and dark, desktop and phone, plus a sheet.
// node web/lab/capture-browser-wait.mjs <lab-url> <out-dir>

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(
  pathToFileURL(join(process.cwd(), "web/package.json")),
);
const { chromium } = require("playwright");
const url = process.argv[2];
const out = process.argv[3];
if (!url || !out)
  throw new Error("usage: capture-browser-wait.mjs <url> <dir>");
mkdirSync(out, { recursive: true });

const moments = [0, 300, 820, 1080, 1400, 1620, 1820, 2060, 2220];
const executablePath = `${process.env.HOME}/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath, headless: true });

async function shoot(page, url, conversation, theme, width) {
  const height = 844;
  await page.setViewportSize({ width, height });
  await page.emulateMedia({
    colorScheme: theme,
    reducedMotion: "no-preference",
  });
  await page.waitForFunction(
    (theme) => document.documentElement.dataset.theme === theme,
    theme,
  );
  await page.waitForTimeout(250);
  if (width <= 800) {
    if (!(await page.locator(".ah-mobile-open").count())) {
      await page.locator('[data-testid="navigation-open"]').first().click();
      await page.waitForTimeout(150);
    }
  } else if (await page.locator(".ah-mobile-open").count()) {
    const close = page.locator(".ah-mobile-close");
    if (await close.count()) await close.first().click();
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => {
    window.__waitPaused = false;
  });
  await page.evaluate(() => {
    for (const a of document.getAnimations())
      if (a.id?.startsWith("wait-")) a.cancel();
  });
  await page.waitForTimeout(60);
  await page.screenshot({
    path: join(out, `${theme}-${width}-rest-ordinary.png`),
  });
  const response = await page.request.get(
    `${url}/fixture/browser?request=${encodeURIComponent("Vahvista kirjautuminen")}&window=0&conversation=${encodeURIComponent(conversation)}`,
  );
  if (response.status() >= 300)
    throw new Error(`fixture browser ${response.status()}`);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-testid="place-browser"]')].some(
        (el) => el.getAttribute("data-state") === "ask",
      ),
    null,
    { timeout: 10000 },
  );
  await page.evaluate(() => {
    for (const a of document.getAnimations())
      if (a.id?.startsWith("wait-")) {
        a.pause();
        a.currentTime = 0;
      }
  });
  const metrics = {};
  for (const ms of moments) {
    metrics[ms] = await page.evaluate((ms) => {
      for (const a of document.getAnimations())
        if (a.id?.startsWith("wait-")) a.currentTime = ms;
      const b = [...document.querySelectorAll('[data-testid="place-browser"]')]
        .filter((el) => el.offsetWidth)
        .sort(
          (a, b) =>
            b.getBoundingClientRect().width - a.getBoundingClientRect().width,
        )[0];
      if (!b) return null;
      const rect = (sel) => {
        const node =
          b.querySelector(sel.split(", ")[0]) ??
          (sel.includes(",") ? b.querySelector(sel.split(", ")[1]) : null);
        if (!node) return null;
        const r = node.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(
          (v) => Math.round(v * 100) / 100,
        );
      };
      const br = b.getBoundingClientRect();
      const tile = getComputedStyle(b, "::before");
      return {
        btn: [br.x, br.y, br.width, br.height].map(
          (v) => Math.round(v * 100) / 100,
        ),
        pic: rect(".ah-nsp-pic"),
        name: rect(".wait-name, .ah-nsp-name"),
        word: rect(".wait-word"),
        point: rect(".point"),
        stem: rect(".stem"),
        window: rect(".window"),
        color: getComputedStyle(b).color,
        ground: tile.backgroundColor,
        line: tile.boxShadow,
        letters: [...b.querySelectorAll(".wait-word .letter")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
        carets: [...b.querySelectorAll(".wait-word .caret")]
          .map((n) => getComputedStyle(n).opacity)
          .join(""),
      };
    }, ms);
    await page.screenshot({ path: join(out, `${theme}-${width}-${ms}.png`) });
  }
  await page.evaluate(() => {
    for (const a of document.getAnimations())
      if (a.id?.startsWith("wait-")) a.finish();
  });
  await page.waitForTimeout(60);
  await page.screenshot({
    path: join(out, `${theme}-${width}-rest-waiting.png`),
  });
  await page.request.get(`${url}/fixture/browser?clear=1`);
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('[data-testid="place-browser"]')].some(
        (el) => el.getAttribute("data-state") === "ask",
      ),
    null,
    { timeout: 10000 },
  );
  await page.evaluate(() => {
    for (const a of document.getAnimations())
      if (a.id?.startsWith("wait-")) a.finish();
  });
  await page.waitForTimeout(120);
  await page.screenshot({
    path: join(out, `${theme}-${width}-rest-after.png`),
  });
  return metrics;
}

const all = {};
if (!process.env.OH_CAPTURE_SHEET_ONLY) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 844 },
    locale: "fi-FI",
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto(`${url}/workspaces`);
  await page
    .getByRole("button", { name: /Kirjaudu GitHubilla|Sign in with GitHub/ })
    .click();
  await page.getByRole("link", { name: "Alice", exact: true }).click();
  await page.waitForTimeout(1000);
  const href = await page
    .locator('[data-testid^="agent-item-"] a')
    .first()
    .getAttribute("href");
  const conversation = href.split("/").pop();
  await page.goto(url + href);
  await page.waitForTimeout(700);
  await page.getByTestId("place-browser").click();
  await page.waitForTimeout(450);
  const close = page.getByTestId("browser-close");
  if (await close.count()) await close.click();
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    window.__waitPaused = false;
    const pause = () => {
      if (window.__waitPaused) return;
      const list = document
        .getAnimations()
        .filter((a) => a.id?.startsWith("wait-"));
      if (!list.length) return;
      window.__waitPaused = true;
      for (const a of list) {
        a.pause();
        a.currentTime = 0;
      }
    };
    new MutationObserver(pause).observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-state"],
    });
  });
  for (const theme of ["light", "dark"]) {
    for (const width of [1280, 390]) {
      all[`${theme}-${width}`] = await shoot(
        page,
        url,
        conversation,
        theme,
        width,
      );
      console.log("captured", theme, width);
    }
  }
  await context.close();
  writeFileSync(join(out, "metrics.json"), JSON.stringify(all, null, 2));
}

// One contact sheet of every moment, grouped by theme and width.
const sheet = await browser.newPage({ viewport: { width: 2520, height: 900 } });
const cells = [];
for (const theme of ["light", "dark"]) {
  for (const width of [1280, 390]) {
    cells.push(
      `<h2>${theme} · ${width} px</h2><div class="row"><div class="cell"><img src="${theme}-${width}-rest-ordinary.png"><span>rest ordinary</span></div><div class="cell"><img src="${theme}-${width}-rest-waiting.png"><span>rest waiting</span></div>${moments
        .map(
          (ms) =>
            `<div class="cell"><img src="${theme}-${width}-${ms}.png"><span>${ms} ms</span></div>`,
        )
        .join(
          "",
        )}<div class="cell"><img src="${theme}-${width}-rest-after.png"><span>rest after</span></div></div>`,
    );
  }
}
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:16px;background:#d8d8d8;font:13px system-ui;color:#111}
h2{margin:14px 0 6px;font-size:14px}.row{display:flex;gap:6px;align-items:flex-start}
.cell{width:200px;background:#fff;padding:4px;border-radius:4px;box-sizing:border-box}
.cell img{display:block;width:100%;height:auto;border:1px solid #bbb}.cell span{display:block;padding:3px 1px 1px;font-size:11px}
</style>${cells.join("")}`;
const sheetFile = join(out, "sheet.html");
writeFileSync(sheetFile, html);
await sheet.goto(pathToFileURL(sheetFile).href);
await sheet.evaluate(async () => {
  for (const img of document.images) await img.decode().catch(() => {});
});
await sheet.screenshot({ path: join(out, "sheet.png"), fullPage: true });
await sheet.close();
await browser.close();
