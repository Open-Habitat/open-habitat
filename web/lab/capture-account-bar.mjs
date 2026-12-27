#!/usr/bin/env node
// Synthetic lab only (account-bar-spans-places-strip): the bottom of the
// sidebar at 1440 and 1280, light and dark, open and folded, and in a
// 500 px high window with the places strip scrolled to its end.
//   node web/lab/capture-account-bar.mjs <out-dir> <before|after>
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { openLab, snapshot } from "./session.mjs";

const [outArg, tag] = process.argv.slice(2);
if (!outArg || !["before", "after"].includes(tag))
  throw new Error("usage: capture-account-bar.mjs <out-dir> <before|after>");
const out = resolve(outArg);
await mkdir(out, { recursive: true });

const cases = [
  { width: 1440, height: 900, theme: "light", folded: false },
  { width: 1440, height: 900, theme: "dark", folded: false },
  { width: 1440, height: 900, theme: "light", folded: true },
  { width: 1440, height: 900, theme: "dark", folded: true },
  { width: 1280, height: 900, theme: "light", folded: false },
  { width: 1280, height: 900, theme: "dark", folded: false },
  { width: 1280, height: 900, theme: "light", folded: true },
  { width: 1280, height: 900, theme: "dark", folded: true },
  { width: 1280, height: 500, theme: "light", folded: false },
  { width: 1280, height: 500, theme: "dark", folded: false },
  { width: 1280, height: 500, theme: "light", folded: true },
  { width: 1280, height: 500, theme: "dark", folded: true },
];

for (const { width, height, theme, folded } of cases) {
  const { browser, page } = await openLab({ width, height });
  try {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(page.url());
    await page.getByTestId("workspaces-page").waitFor();
    const nav = page.getByTestId("workspace-navigation");
    await nav.waitFor();
    if (folded) {
      await page.getByTestId("close-navigation").click();
      await nav.getByTestId("navigation-open").waitFor();
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const name = `bar-${tag}-${width}x${height}-${theme}-${folded ? "folded" : "open"}`;
    await snapshot(page, resolve(out, name), { html: true });
    // A close crop of the sidebar's bottom for judging the line and bar.
    const box = await nav.boundingBox();
    if (box) {
      await page.screenshot({
        path: resolve(out, `${name}-rail-bottom.png`),
        clip: {
          x: Math.max(0, box.x - 2),
          y: Math.max(0, box.y + box.height - 140),
          width: Math.min(width, box.width + 4),
          height: Math.min(142, box.height),
        },
      });
    }
    // Scroll the places strip to its end in a low window.
    if (height === 500 && !folded) {
      const strip = nav.locator(".ah-nsp-strip");
      await strip.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(100);
      await page.screenshot({
        path: resolve(out, `${name}-strip-end.png`),
        clip: {
          x: Math.max(0, box.x - 2),
          y: Math.max(0, box.y),
          width: Math.min(width, box.width + 4),
          height: Math.min(height, box.height),
        },
      });
    }
  } finally {
    await browser.close();
  }
}
