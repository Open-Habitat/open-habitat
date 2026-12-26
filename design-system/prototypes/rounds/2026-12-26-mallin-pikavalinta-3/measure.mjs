// Presses for the same moments in the built round, and the list each one leaves.
// Every step runs in a sandboxed frame with the policy Habitat gives a view.
//   PROTO_CHROMIUM=<binary> node <this>
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(fileURLToPath(new URL("../../../../web/package.json", import.meta.url)));
const { chromium } = require("playwright");
const body = readFileSync(new URL("../../dist/2026-12-26-mallin-pikavalinta-3/offline.html", import.meta.url));
const server = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"), self = `http://${q.headers.host}`;
  if (u.pathname !== "/view") return r.writeHead(200, { "content-type": "text/html" }).end(`<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh;display:block" src="/view?${u.search.slice(1)}#ah-theme=light"></iframe>`);
  r.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; connect-src 'none'; frame-src ${self}; object-src 'none'; form-action 'none'; base-uri 'none'` }).end(body);
}).listen(0);
await new Promise((r) => server.on("listening", r));

const S = "claude-bridge/claude-sonnet-5-5", O = "claude-bridge/claude-opus-5-5", N = "claude-bridge/claude-opus-5-6", F = "claude-bridge/claude-fable-5-2", L = "openai-codex/gpt-6.1-luna";
const id = (t) => `[data-testid="${t}"]`, row = (m) => `[data-open-row="${m}"]`, pick = (m) => `[data-pick="${m}"]`;
const lv = (m, l) => `[data-level="${m}"] ${id(`segment-${l}`)}`;
const radio = (l) => `.mo-unfold label:has(input[value=${l}])`;
const same = (...s) => [s, s, s];
const all = id("all"), tab = id("segment-all");
// [name, moment, steps per direction (on a phone, if other), list left behind]
const tasks = [
  ["Arki: Opus 5.5", "daily", same(pick(O))],
  ["Toinen taso kerran: Sonnet High", "once", same(lv(S, "high"))],
  ["Toinen malli ja toinen taso: Opus Max", "daily", same(pick(O), id("chip"), lv(O, "max"))],
  ["Listan ulkopuolinen kerran: Fable", "daily", same(all, pick(F))],
  ["Oletustaso: Sonnet High", "level", [[row(S), radio("high")], [lv(S, "high")], [lv(S, "high")]], [null, [row(S), lv(S, "high")], null]],
  ["Lisää Fable, taso High", "add", [[`[data-add="${F}"]`, radio("high")], [id(`toggle:${F}`), lv(F, "high")], [id("more:hard"), `[data-take="${F}"]`, lv(F, "high")]], [null, [tab, id(`toggle:${F}`), lv(F, "high")], null]],
  ["Ota Luna pois", "drop", same(id(`drop:${L}`))],
  ["Uusi versio käyttöön", "month", same(id("news-swap"), id("done"), pick(N))],
];
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? { executablePath: process.env.PROTO_CHROMIUM } : {});
const errors = [];
async function open(v, at, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 }, hasTouch: width < 500 });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  // Newer Chrome says so when a frame asks for focus before the first press; nothing is lost.
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("focus-without-user-activation")) errors.push(m.text()); });
  await page.goto(`http://localhost:${server.address().port}/?v=${v}&at=${at}`);
  const f = page.frames()[1];
  await f.locator(".mo-panel, .mo-page").first().waitFor();
  return [page, f];
}
const order = (f) => f.locator("[data-item]").evaluateAll((l) => l.map((e) => e.dataset.item.split("/")[1]));
for (const width of [1280, 390]) {
  for (const [name, at, steps, phone] of tasks) {
    const got = [];
    for (let d = 0; d < 3; d++) {
      const [page, f] = await open(d + 1, at, width);
      for (const s of (width < 500 && phone?.[d]) || steps[d]) await f.locator(s).first().click();
      got.push((await f.locator(".mo-count").innerText()).match(/\d+/)[0]);
      await page.close();
    }
    console.log(`${width} | ${name} | ${got.join(" | ")}`);
  }
  // Order: dragged, by arrows with focus kept on the handle, and back.
  for (let d = 0; d < 3; d++) {
    const [page, f] = await open(d + 1, "order", width);
    if (d === 2 && width < 500) {
      await f.locator(id("up-use:hard")).click();
      assert.match((await order(f))[0], /opus-5-5/, "3: the arrow moves a use on a phone");
      await page.close();
      continue;
    }
    const key = d === 2 ? "hard" : O;
    const handle = f.locator(`[data-handle="${key}"]`);
    const before = await order(f);
    const a = await handle.boundingBox(), b = await f.locator("[data-handle]").first().boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + 10, a.y - 20, { steps: 4 });
    await page.mouse.move(b.x + 10, b.y - 4, { steps: 8 });
    await page.mouse.up();
    assert.equal((await order(f))[0], "claude-opus-5-5", `${d + 1}: dragged first`);
    await handle.focus();
    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await order(f), before, `${d + 1}: arrow down puts it back`);
    assert.equal(await f.evaluate(() => document.activeElement.dataset.handle), key, `${d + 1}: focus stays on the handle`);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Escape");
    await f.locator("[data-face=short]").waitFor();
    assert.match(await f.locator("[data-pick]").first().getAttribute("data-pick"), /opus-5-5/, `${d + 1}: picker shows the order`);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.equal(await f.evaluate(() => document.activeElement.dataset.testid), "chip", `${d + 1}: a choice returns to the chip`);
    // The last model cannot be taken out.
    const [p2, g] = await open(d + 1, "edit", width);
    for (let i = 0; i < 3; i++) await g.locator('[data-testid^="drop:"]').first().click();
    assert.ok(await g.locator('[data-testid^="drop:"]').first().isDisabled(), `${d + 1}: the last one stays`);
    await g.locator(id("undo")).click();
    assert.equal((await order(g)).length, 2, `${d + 1}: undo`);
    await page.close(); await p2.close();
  }
  // Every control of every moment answers without an error.
  for (let d = 0; d < 3; d++) for (const at of ["edit", "day1", "month", "barred", "long", "daily", "schedule", "phone"]) {
    const [page, f] = await open(d + 1, at, width);
    let pressed = 0;
    for (;;) {
      if (!(await f.locator(".mo-panel, .mo-page").count())) await f.locator('[data-testid="chip"], [data-testid="edit-model"]').first().click();
      // The next control not pressed yet, by its name; the way back comes last.
      const found = await f.evaluate(() => {
        window.pressed ??= new Set();
        const name = (b) => (b.getAttribute("aria-label") ?? b.textContent).replace(/, paikka.*/, "");
        const left = [...document.querySelectorAll(".mo-panel button, .mo-page button, .mo-panel label, .mo-page label")].filter((b) => b.offsetParent && !b.disabled && !window.pressed.has(name(b)));
        const b = left.find((e) => e.dataset.testid !== "done") ?? left[0];
        document.querySelector("[data-next]")?.removeAttribute("data-next");
        if (!b) return false;
        window.pressed.add(name(b));
        b.setAttribute("data-next", "");
        return true;
      });
      if (!found) break;
      await f.locator("[data-next]").click();
      pressed++;
    }
    assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${d + 1} ${at}: no sideways scrolling`);
    console.log(`${width} | v${d + 1} ${at}: ${pressed} pressed`);
    await page.close();
  }
}
// The model in hand after a new version takes the old one's place, and back.
const shown = async (f, bench) => bench ? (await f.locator(".mo-about h3").innerText()).trim() : (await f.locator("[data-item][data-unfolded] .mo-name").innerText()).split("\n")[0];
for (const width of [1280, 1000, 390]) for (const d of [0, 1]) {
  const [page, f] = await open(d + 1, "month", width);
  const bench = d === 1 && width === 1280, now = () => shown(f, bench);
  if (!bench) await f.locator(row(O)).click();
  await f.locator(id("news-swap")).click();
  assert.equal(await now(), "Opus 5.6", `${d + 1} ${width}: the new version is shown`);
  await f.locator(id("undo")).click();
  assert.equal(await now(), "Opus 5.5", `${d + 1} ${width}: undo shows the old one`);
  await f.locator(id("news-both")).click();
  assert.equal(await now(), "Opus 5.5", `${d + 1} ${width}: with both kept, the one in hand stays`);
  await page.close();
}
// In a panel beside the conversation no model name is squeezed and nothing is cut.
for (const width of [700, 780, 800, 860, 900, 1000, 1075, 1100]) for (let d = 0; d < 3; d++) for (const at of ["edit", "month", "barred", "long", "phone"]) {
  const [page, f] = await open(d + 1, at, width);
  for (const t of [null, tab]) {
    if (t && !(await f.locator(t).count())) continue;
    if (t) await f.locator(t).click();
    const bad = await f.evaluate(() => [...document.querySelectorAll(".mo-page *, .mo-panel *, .mo-phones")].filter((e) => e.offsetParent && !e.closest(".ah-visually-hidden") && getComputedStyle(e).display !== "inline" && (e.scrollWidth > e.clientWidth + 1 || (e.matches(".mo-name") && e.clientWidth < 130))).map((e) => `${e.className} ${e.clientWidth}<${e.scrollWidth}`));
    assert.deepEqual(bad, [], `${d + 1} ${at} ${width}: fits`);
  }
  await page.close();
}
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log("ok");
