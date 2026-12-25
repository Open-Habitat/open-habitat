// The same changes as measure-now.mjs, in the built round's three directions.
//   PLAYWRIGHT_BROWSERS_PATH=~/.cache/ms-playwright node <this>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(fileURLToPath(new URL("../../../../web/package.json", import.meta.url)));
const { chromium } = require("playwright");
const body = readFileSync(new URL("../../dist/2026-12-25-mallin-pikavalinta-1/offline.html", import.meta.url), "utf8");
const opus = "claude-bridge/claude-opus-5-5", luna = "openai-codex/gpt-6.1-luna", astra = "openai-codex/gpt-6.1-astra", haiku = "anthropic/claude-haiku-5-5";
const tasks = [
  ["Opus high", [[`own:${opus}:high`], [`cell:${opus}:high`], ["type:op high"]]],
  ["Luna low", [[`own:${luna}:low`], [`cell:${luna}:low`], ["type:luna"]]],
  ["Astra xhigh, uusi", [["all", `model:${astra}`, `level:${astra}:xhigh`], [`cell:${astra}:xhigh`], ["type:astra x"]]],
  ["Astra medium, selaten", [["all", `model:${astra}`, `level:${astra}:medium`], [`cell:${astra}:medium`], [`hit:${astra}`]]],
  ["Haiku API low", [[`own:${haiku}:low`], [`cell:${haiku}:low`], ["type:haiku low api"]]],
  ["Haiku API high, uusi", [["all", `model:${haiku}`, `level:${haiku}:high`], [`cell:${haiku}:high`], ["type:haiku high anth"]]],
];
const browser = await chromium.launch();
for (const [width, height, moment] of [[1280, 800, "m1"], [390, 844, "m1"], [390, 664, "m1"], [1280, 800, "m3"]])
  for (let d = 0; d < 3; d++)
    for (const [name, steps] of tasks) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(8000);
      await page.route("**/*", (r) => (r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body }) : r.abort()));
      await page.goto(`http://round.test/?v=${d + 1}`);
      if (moment !== "m1") await page.getByTestId(`segment-${moment}`).click();
      const opener = page.getByTestId(moment === "m1" ? "chip" : "edit-model");
      await opener.click();
      let presses = 1, keys = 0, scrolls = 0, px = 0;
      const list = page.getByTestId("qm-list");
      const size = await list.evaluate((e) => [e.clientHeight, e.scrollHeight]);
      for (const step of steps[d]) {
        if (step.startsWith("type:")) {
          await page.keyboard.type(step.slice(5));
          await page.keyboard.press("Enter");
          keys += step.length - 5 + 1;
          continue;
        }
        const el = page.locator(step === "all" ? "[data-all]" : step.startsWith("model:") ? `[data-model="${step.slice(6)}"]` : `[data-pick="${step}"]`);
        const at = await list.evaluate((e) => e.scrollTop);
        await el.evaluate((e) => {
          const l = e.closest(".qm-scroll");
          if (!l) return;
          const a = e.getBoundingClientRect(), b = l.getBoundingClientRect();
          if (a.top < b.top) l.scrollTop -= b.top - a.top;
          else if (a.bottom > b.bottom) l.scrollTop += a.bottom - b.bottom;
        });
        const moved = Math.abs((await list.evaluate((e) => e.scrollTop)) - at);
        if (moved > 1) { scrolls++; px += Math.round(moved); }
        await el.click();
        presses++;
      }
      const got = await (moment === "m1" ? opener.locator("[data-model]").evaluate((e) => `${e.dataset.model} ${e.dataset.thinking}`) : page.getByTestId("model-value").innerText());
      console.log(`${width}x${height} ${moment} ${["Omat", "Taulukko", "Kirjoita"][d]} | ${name} | painallukset ${presses} näppäimet ${keys} vieritykset ${scrolls} (${px} px) | lista ${size.join("/")} | ${got.replace(/\s+/g, " ")}`);
      await page.close();
    }
await browser.close();
