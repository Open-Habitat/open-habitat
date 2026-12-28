import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { requireWeb } from "../../round-config.mjs";
const { chromium } = requireWeb("playwright");
const [file, out, mode] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const html = readFileSync(file, "utf8");
const origin = "http://view.test";
const csp = `sandbox allow-scripts; default-src 'none'; script-src ${origin} 'unsafe-inline' 'unsafe-eval'; style-src ${origin} 'unsafe-inline'; img-src ${origin} data: blob:; font-src ${origin} data:; media-src ${origin} data: blob:; connect-src 'none'; frame-src ${origin} data: blob:; child-src ${origin} data: blob:; worker-src 'none'; object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'`;
const browser = await chromium.launch();
const errors = [];
let measured = 0;
async function test(width, theme) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    hasTouch: width === 390,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(4800);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/focus-without-user-activation/.test(m.text())) errors.push(m.text());
  });
  await page.route("**/*", (r) => {
    if (r.request().url() === "http://host.test/")
      return r.fulfill({
        contentType: "text/html",
        body: `<style>body{margin:0}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts" src="${origin}/round#ah-theme=${theme}"></iframe>`,
      });
    if (
      r
        .request()
        .url()
        .startsWith(origin + "/round")
    )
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
  const show = async (scene) => {
    await f.evaluate((s) => window.guide.show(s), scene);
    await f.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    );
  };
  async function measure(name) {
    const issues = await f.evaluate(() => {
      const b = document.querySelector(".ah-pin-box"),
        t = document.querySelector("[aria-details]");
      if (!b || !t) return ["missing", document.body.innerText.slice(-130)];
      const rect = (el) => el.getBoundingClientRect();
      const box = rect(b),
        target = rect(t);
      const overlaps = (a) =>
        box.left < a.right &&
        box.right > a.left &&
        box.top < a.bottom &&
        box.bottom > a.top &&
        a.width &&
        a.height;
      const result = [];
      if (
        box.left < 0 ||
        box.top < 0 ||
        box.right > innerWidth ||
        box.bottom > innerHeight ||
        !box.width ||
        getComputedStyle(b).visibility === "hidden"
      )
        result.push("outside");
      if (overlaps(target)) result.push("target");
      if (
        !t.contains(document.elementFromPoint(target.x + target.width / 2, target.y + target.height / 2))
      )
        result.push("unreachable");
      if (document.querySelectorAll(".ah-pin-box").length !== 1) result.push("count");
      for (const el of document.querySelectorAll(
        ".own, textarea, .proto-picker, .tools, .stop, .ah-share-step-footer span, .ah-share-chip-field input",
      ))
        if (el !== t && overlaps(rect(el))) result.push(el.className || el.tagName);
      return result;
    });
    if (issues.length) errors.push(`${width}/${theme}/${name}: ${issues.join(";")}`);
    measured++;
    if (mode === "shots" || issues.length) await shot(name);
  }
  const click = (key) => f.locator(`[data-go=${key}], [data-testid=${key}]`).first().click();
  for (const v of [1, 2, 3])
    for (const [task, keys] of Object.entries({
      share: ["share", "named", "meeri", "save"],
      file: ["attach-file", "message-input", "send"],
      model: ["model", "sonnet"],
    })) {
      for (let i = 0; i < keys.length; i++) {
        const name = `${v}-${task}-${i + 1}`;
        if (mode === "play") {
          if (!i) await show({ task, v });
          await f.waitForSelector(`main[data-step="${i + 1}"][data-wait=false]`);
        } else await show({ task, v, step: i + 1 });
        await measure(name);
        if (mode !== "play") continue;
        if (keys[i] === "message-input") await f.locator("textarea").fill("Mitä kahvi maksaa?");
        else await click(keys[i]);
        if (keys[i] === "attach-file") {
          await f.waitForSelector("dialog[open]");
          assert.equal(await f.locator(".ah-pin").count(), 0);
          await click("sample");
        }
        if (v === 3 && i < keys.length - 1) await f.waitForSelector("main[data-wait=true]");
      }
      if (mode === "play") await f.waitForSelector(`main[data-step="${keys.length + 1}"]`);
    }
  if (mode === "cases")
    for (const v of [1, 2, 3])
      for (const task of ["share", "file", "model"])
        for (const at of await f.evaluate(() => Object.keys(window.guide.moments))) {
          await show({ v, task, at });
          const name = `${v}-${task}-${at}`;
          if (["wrong", "route", "pause", "closed", "why"].includes(at)) await measure(name);
          else if (at !== "start") assert.equal(await f.locator(".ah-pin").count(), 0, name);
        }
  if (mode === "cases") {
    await show({ v: 1, task: "share" });
    await f.locator("[data-go=share]").press("Enter");
    await f.locator("[data-go=named]:focus").press("Enter");
    const search = f.locator("[data-go=find]:focus");
    await search.fill("Paju");
    await measure("filtered");
    await search.fill("Meeri");
    await search.press("Tab");
    await page.keyboard.press("Space");
    await f.waitForSelector('main[data-step="4"]');
    await f.waitForFunction(() =>
      document.querySelector("[aria-atomic=true]")?.textContent.includes("Kun painat Jaa"),
    );
    await page.keyboard.press("Escape");
    assert.equal(await f.locator(".ah-pin").count(), 0);
    await f.locator("[data-go=save]").press("Enter");
    await f.waitForSelector('main[data-step="5"]');
    await show({ v: 2, task: "share", at: "route" });
    await click("preview");
    await click("named");
    await f.locator("textarea").fill("Mitä tämä tarkoittaa?");
    await click("send");
    await f.getByText("Meeri saa tästä tiedostosta", { exact: false }).first().waitFor();
    await click("meeri");
    await measure("alternate");
    await show({ v: 3, task: "model" });
    await click("model");
    await f.waitForSelector("main[data-wait=true]");
    await f.locator(".stop").click();
    await page.waitForTimeout(2700);
    assert.equal(await f.locator(".ah-pin").count(), 0);
    await show({ task: "file", dialog: true });
    await f.waitForSelector("dialog[open]");
    await page.keyboard.press("Escape");
    await f.waitForSelector("[data-testid=attach-file][aria-details]");
  }
  if (mode === "play") {
    for (const at of await f.evaluate(() => Object.keys(window.guide.moments))) {
      await show({ at });
      assert.ok((await f.locator(".ah-pin").count()) <= 1);
      if (at === "away" || at === "page") await f.locator(".elsewhere button").click();
      if (await f.locator(".resume button").count()) await f.locator(".resume button").click();
      if (!["done", "unavailable"].includes(at)) await f.waitForSelector(".ah-pin-box");
    }
    await page.keyboard.press("Escape");
    assert.equal(await f.locator(".ah-pin").count(), 0);
  }
  await page.close();
  console.log(width, theme, measured, errors.length);
}
try {
  for (const width of mode === "cases" ? [390, 760] : [390, 760, 900, 1280])
    await Promise.all(
      (mode === "cases" ? ["dark"] : ["light", "dark"]).map((theme) => test(width, theme)),
    );
} finally {
  await browser.close();
  console.log([...new Set(errors)].slice(0, 40));
}
assert.equal(errors.length, 0);
