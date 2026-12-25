// Presses and scrolling for the same moments in the built round.
//   PLAYWRIGHT_BROWSERS_PATH=~/.cache/ms-playwright node <this>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(fileURLToPath(new URL("../../../../web/package.json", import.meta.url)));
const { chromium } = require("playwright");
const body = readFileSync(new URL("../../dist/2026-12-25-mallin-pikavalinta-2/offline.html", import.meta.url), "utf8");
const claude = "claude-bridge/claude-", fable = `${claude}fable-5-2`, luna = "openai-codex/gpt-6.1-luna", api = "anthropic/claude-haiku-5-5";
const opus = `[data-pick="own:${claude}opus-5-5:high"]`, use = `[data-model="${fable}"]`, all = "[data-all]";
const same = (...s) => [s, s, s];
// Opening is the first press; the page has already done it.
const tasks = [
  ["Arki: Sonnet medium → Opus high", "daily", same(opus)],
  ["Arki: Opus max, muu taso kuin muistettu", "daily", [[`[data-levels="${claude}opus-5-5"]`, `[data-pick="level:${claude}opus-5-5:max"]`], [`[data-levels="${claude}opus-5-5"]`, `[data-pick="level:${claude}opus-5-5:max"]`], [opus, "[data-testid=chip]", `[data-pick="level:${claude}opus-5-5:max"]`]]],
  ["Kerran: Fable", "once", same(all, use)],
  ["Kerran: API-avaimen Haiku, listan loppu", "once", [[all, `[data-model="${api}"]`], [all, `[data-model="${api}"]`], [`[data-pick="own:${api}:low"]`]]],
  ["Pidä: Fable", "keep", [[all, `[data-toggle="${fable}"]`, use], ["[data-edit]", `[data-testid="set:${fable}"]`, "[data-leave]", `[data-pick="own:${fable}:medium"]`], [all, use]]],
  ["Pidä pysyvästi: Fable", "keep", [[all, `[data-toggle="${fable}"]`, use], ["[data-edit]", `[data-testid="set:${fable}"]`, "[data-leave]", `[data-pick="own:${fable}:medium"]`], [all, use, "[data-testid=chip]", `[data-pin="${fable}:medium"]`]]],
  ["Poista: Luna", "drop", [[all, `[data-toggle="${luna}"]`], ["[data-edit]", `[data-testid="set:${luna}"]`], [`[data-drop="${luna}:low"]`]]],
  ["Uusi versio käyttöön", "month", [[`[data-pick="own:${claude}opus-5-6:high"]`], ["[data-news=swap]", `[data-pick="own:${claude}opus-5-6:high"]`], [`[data-pick="own:${claude}opus-5-6:high"]`]]],
  ["Vanha versio takaisin rinnalle", "month", [["[data-news=both]"], ["[data-news=both]"], []]],
  ["Ajastus → Opus high", "schedule", same(opus)],
];
const browser = await chromium.launch();
for (const [width, height] of [[1280, 800], [390, 844], [390, 664]])
  for (const [name, at, steps] of tasks) {
    const got = [];
    for (let d = 0; d < 3; d++) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(8000);
      await page.route("**/*", (r) => (r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body }) : r.abort()));
      await page.goto(`http://round.test/?v=${d + 1}&at=${at}`);
      await page.getByTestId("qm-panel").waitFor();
      let px = 0;
      for (const step of steps[d]) {
        px += await page.locator(step).first().evaluate((e) => {
          const l = e.closest(".qm-scroll, .qm-settings");
          if (!l) return 0;
          const a = e.getBoundingClientRect(), b = l.getBoundingClientRect(), was = l.scrollTop;
          if (a.top < b.top) l.scrollTop -= b.top - a.top;
          else if (a.bottom > b.bottom) l.scrollTop += a.bottom - b.bottom;
          return Math.round(Math.abs(l.scrollTop - was));
        });
        await page.locator(step).first().click();
      }
      const shown = await page.locator(".qm-count b").innerText();
      got.push(`${steps[d].length + 1}${px > 1 ? ` + ${px} px` : ""}${shown.match(/\d+/)[0] == steps[d].length + 1 ? "" : ` (sivu: ${shown})`}`);
      await page.close();
    }
    console.log(`${width}x${height} | ${name} | ${got.join(" | ")}`);
  }
await browser.close();
