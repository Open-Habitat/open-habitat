import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const { chromium } = requireWeb("playwright");
const [file, out, mode] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const html = readFileSync(file, "utf8");
const origin = "http://view.test";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${origin} 'unsafe-inline' 'unsafe-eval'; style-src ${origin} 'unsafe-inline'; img-src ${origin} data: blob:; font-src ${origin} data:; media-src ${origin} data: blob:; connect-src 'none'; frame-src ${origin} data: blob:; child-src ${origin} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors http://host.test`;
const browser = await chromium.launch();
const errors = [];
async function test(width, theme) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    hasTouch: width === 390,
  });
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/*", (r) => {
    if (r.request().url() === "http://host.test/")
      return r.fulfill({
        contentType: "text/html",
        body: `<style>body{margin:0}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts" src="${origin}/round#ah-theme=${theme}"></iframe>`,
      });
    if (r.request().url() === origin + "/round")
      return r.fulfill({
        contentType: "text/html",
        headers: { "Content-Security-Policy": csp },
        body: html,
      });
    errors.push(r.request().url());
    return r.abort();
  });
  await page.goto("http://host.test/");
  const f = page.frames()[1];
  const shot = (name) => page.screenshot({ path: join(out, `${width}-${theme}-${name}.png`) });
  await f.waitForSelector("main");
  await f.evaluate(() => document.fonts.ready);
  assert.equal(await f.evaluate(() => document.documentElement.dataset.theme), theme);
  const show = (scene) =>
    f.evaluate(async (s) => {
      window.eye.show(s);
      for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame);
    }, scene);
  if (mode === "perf") {
    const cdp = await page
      .context()
      .newCDPSession(f)
      .catch(() => page.context().newCDPSession(page));
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    for (const v of [1, 2, 3]) {
      await show({ v, at: "play" });
      const result = await f.evaluate(async () => {
        const frame = () => new Promise(requestAnimationFrame);
        const times = [],
          positions = new Set();
        const deadline = performance.now() + 3500;
        while (!document.querySelector(".flight") && performance.now() < deadline) await frame();
        while (document.querySelector(".flight") && times.length < 360) {
          times.push(await frame());
          positions.add(
            JSON.stringify(
              [
                ...document.querySelectorAll(".bar,.ah-offer,.cue,.ah-composer,textarea,[aria-details]"),
              ].map((e) => e.getBoundingClientRect()),
            ),
          );
        }
        const gaps = times.slice(1).map((t, i) => t - times[i]);
        return {
          frames: times.length,
          max: Math.max(...gaps),
          missed: gaps.flatMap((g, i) => (g > 25 ? [i] : [])),
          layouts: positions.size,
        };
      });
      console.log(width, theme, v, result);
      assert.equal(result.layouts, 1);
      assert.ok(result.frames > 5 && result.frames < 360);
    }
  } else {
    for (const v of [1, 2, 3]) {
      for (const place of ["browser", "model", "attach-file", "share", "drawer", "steps"]) {
        await show({ v, place, at: "middle" });
        const check = await f.evaluate(() => {
          const el = document.querySelector("[aria-details]"),
            box = document.querySelector(".ah-pin-box");
          if (!el || !box || !document.querySelector(".flight")) return document.body.innerText;
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!el.contains(hit)) return hit?.outerHTML || "offscreen";
          const cue = document.querySelector(".cue").getBoundingClientRect();
          if (document.querySelector(".ah-offer").getBoundingClientRect().bottom > cue.top)
            return "offer over reply";
          if (cue.bottom > document.querySelector(".log").getBoundingClientRect().bottom + 1)
            return "reply clipped";
          return "ok";
        });
        assert.equal(check, "ok", `${width} ${theme} ${v} ${place}: ${check}`);
        if (v === 2) await shot(place);
        if (mode === "frames" && place === "browser") {
          const total = await f.evaluate(() =>
            Math.max(
              ...document
                .getAnimations()
                .filter((a) => a.playState === "paused")
                .map((a) => a.effect.getComputedTiming().endTime),
            ),
          );
          for (let t = 0; t <= total + 49; t += 50) {
            await f.evaluate((t) => {
              for (const a of document.getAnimations()) if (a.playState === "paused") a.currentTime = t;
            }, t);
            await shot(`v${v}-${String(t).padStart(4, "0")}`);
          }
        }
        await f.locator("textarea").focus();
        await page.keyboard.press("Shift");
        assert.equal(await f.locator(".flight").count(), 0);
      }
      await show({ v, place: "browser", at: "middle" });
      await f.click("[data-go=browser]");
      await f.waitForSelector("[data-dismiss]");
      assert.equal(await f.locator(".flight").count(), 0);
      await show({ v, place: "steps", at: "start" });
      await f.click("[data-go=model]");
      await f.click("[data-go=sonnet]");
      await f.waitForSelector("[data-testid=attach-file][aria-details]");
      await f.locator("textarea").focus();
      await page.keyboard.type("Kesken");
      assert.equal(await f.locator(".flight").count(), 0);
      assert.ok(await f.locator("textarea").evaluate((el) => el === document.activeElement));
      assert.equal(await f.locator("textarea").inputValue(), "Kesken");
      await show({ v, place: "browser", at: "middle" });
      await page.mouse.move(width / 2, 360);
      await page.mouse.wheel(0, -100);
      await f.waitForSelector(".flight", { state: "detached" });
      await f.click("[data-go=browser]");
      await f.waitForSelector("[data-dismiss]");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await show({ v: 1, place: "browser", at: "start" });
    assert.equal(await f.locator(".flight").count(), 0);
    assert.match(await f.innerText(".cue"), /vasemmalla/);
    await shot("still");
  }
  console.log("ok", width, theme);
  await page.close();
}
try {
  for (const theme of ["light", "dark"])
    for (const width of mode === "frames" ? [1440] : [390, 700, 900, 1000, 1440, 2560])
      await test(width, theme);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
