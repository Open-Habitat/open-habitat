// Presses, words and fit of the built round, in a sandboxed frame with the
// content policy Habitat gives a view.   node <this> [words|use|press|fit] [version] [width]
// Parts and versions are independent, so they can run beside each other.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(fileURLToPath(new URL("../../../../web/package.json", import.meta.url)))("playwright");
const body = readFileSync(new URL("../../dist/2026-12-26-mallin-pikavalinta-4/offline.html", import.meta.url));
const server = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"), self = `http://${q.headers.host}`;
  if (u.pathname !== "/view") return r.writeHead(200, { "content-type": "text/html" }).end(`<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh;display:block" src="/view?${u.search.slice(1)}#ah-theme=${u.searchParams.get("t")}"></iframe>`);
  r.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": `sandbox allow-scripts; default-src 'none'; script-src ${self} 'unsafe-inline' 'unsafe-eval'; style-src ${self} 'unsafe-inline'; img-src ${self} data: blob:; font-src ${self} data:; connect-src 'none'; frame-src ${self}; object-src 'none'; form-action 'none'; base-uri 'none'` }).end(body);
}).listen(0);
await new Promise((r) => server.on("listening", r));
const browser = await chromium.launch(process.env.PROTO_CHROMIUM ? { executablePath: process.env.PROTO_CHROMIUM } : {});
const errors = [];
async function open(v, at, width, { theme = "light", lang = "fi" } = {}) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 }, hasTouch: width < 500, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  const tell = (m) => errors.push(`${v} ${at} ${width}: ${m}`);
  page.on("pageerror", (e) => tell(e.message));
  // Newer Chrome says so when a frame asks for focus before the first press.
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("focus-without-user-activation")) tell(m.text()); });
  await page.goto(`http://localhost:${server.address().port}/?v=${v}&at=${at}&t=${theme}&lang=${lang}`);
  const f = page.frames()[1];
  await f.locator("[data-prepared]").waitFor();
  await f.locator(".ml-page, .ml-panel, .mo-page, .mo-panel").first().waitFor();
  assert.equal(await f.evaluate(() => document.documentElement.dataset.theme), theme);
  return [page, f];
}
/** Four pages at a time, of the one version when it is named. */
async function each(jobs, run) {
  const out = [];
  if (process.argv[3]) jobs = jobs.filter(([v]) => v === +process.argv[3]);
  if (process.argv[4]) jobs = jobs.filter((j) => [j[2]].flat(2).includes(+process.argv[4]));
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const n = i++; out[n] = await run(...jobs[n]); } }));
  return out;
}
const moments = ["edit", "level", "add", "month", "barred", "long", "daily", "day1", "w900", "phone"];
const cross = (...l) => l.reduce((a, b) => a.flatMap((x) => b.map((y) => [...x, y])), [[]]);
const S = "claude-bridge/claude-sonnet-5-5", O = "claude-bridge/claude-opus-5-5", N = "claude-bridge/claude-opus-5-6", F = "claude-bridge/claude-fable-5-2", L = "openai-codex/gpt-6.1-luna";
const id = (t) => `[data-testid="${t}"]`, row = (m) => `[data-open-row="${m}"]`, pick = (m) => `[data-pick="${m}"]`, lv = (m, l) => `[data-level="${m}"] ${id(`segment-${l}`)}`;

const parts = {
  async words() {
    for (const width of [1280, 900, 390]) for (const at of moments) {
      const n = await each([1, 2, 3, 4].map((v) => [v]), async (v) => { const [page, f] = await open(v, at, width); const t = (await f.locator("[data-words]").innerText()).match(/\d+/)[0]; await page.close(); return t; });
      console.log(`sanat ${width} | ${at} | ${n.join(" | ")}`);
    }
  },
  /** Presses from the opened picker or page. */
  async use() {
    const tab = id("segment-all"), all4 = (...s) => [s, s, s, s];
    const tasks = [
      ["Arki: Opus 5.5", "daily", all4(pick(O))],
      ["Oletustaso: Sonnet High", "edit", all4(lv(S, "high")), all4(row(S), lv(S, "high"))],
      ["Selvitä ja lisää Fable", "edit", [[id(`add:${F}`)], [`[data-see="${F}"]`, id(`add:${F}`)], [id(`add:${F}`)], [id(`toggle:${F}`)]], [[tab, id(`add:${F}`)], [tab, `[data-see="${F}"]`, id(`add:${F}`)], [tab, id(`add:${F}`)], [tab, id(`toggle:${F}`)]]],
      ["Poista Luna", "edit", [[id(`drop:${L}`)], [row(L), id(`drop:${L}`)], [row(L), id(`drop:${L}`)], [id(`drop:${L}`)]]],
      ["Uusi versio sivulla", "month", all4(id("news-swap"))],
    ];
    for (const width of [1280, 390]) for (const [name, at, wide, phone] of tasks) {
      const n = await each([0, 1, 2, 3].map((d) => [d]), async (d) => {
        const [page, f] = await open(d + 1, at, width);
        for (const s of ((width < 500 && phone) || wide)[d]) await f.locator(s).first().click();
        const t = (await f.locator(".mo-count").innerText()).match(/\d+$|\d+(?=\D*$)/)[0];
        await page.close();
        return t;
      });
      console.log(`painallukset ${width} | ${name} | ${n.join(" | ")}`);
    }
    await each(cross([1, 2, 3], [1280, 900, 390]), async (v, width) => {
      const say = `${v} ${width}`, order = (f) => f.locator("[data-item]").evaluateAll((l) => l.map((e) => e.dataset.item));
      const [page, f] = await open(v, "edit", width);
      const before = await order(f), handle = f.locator(`[data-handle="${O}"]`);
      const a = await handle.boundingBox(), b = await f.locator("[data-item]").first().boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(a.x + 10, a.y - 20, { steps: 4 });
      await page.mouse.move(b.x + 10, b.y - 2, { steps: 8 });
      await page.mouse.up();
      assert.equal((await order(f))[0], O, `${say}: dragged first`);
      assert.equal(await f.locator(".ml-arrows").count(), 0, `${say}: a drag is not a press`);
      await handle.focus();
      await page.keyboard.press("ArrowDown");
      assert.deepEqual(await order(f), before, `${say}: arrow key`);
      assert.equal(await f.evaluate(() => document.activeElement.dataset.handle), O, `${say}: focus stays`);
      await handle.click();
      await f.locator(id(`up:${O}`)).click();
      assert.equal((await order(f))[0], O, `${say}: arrow button`);
      assert.equal(await f.evaluate(() => document.activeElement.dataset.testid), `down:${O}`, `${say}: focus goes to the other arrow`);
      await page.keyboard.press("Escape");
      assert.equal(await f.locator(".ml-arrows").count(), 0, `${say}: Esc puts the arrows away first`);
      // Adding hands focus to the level, and removing to the next row.
      if (width === 390) await f.locator(tab).click();
      if (v === 2) await f.locator(`[data-see="${F}"]`).click();
      await f.locator(id(`add:${F}`)).click();
      await page.waitForTimeout(60);
      assert.ok(await f.evaluate(() => !!document.activeElement.closest("[data-level], [data-testid^='drop:']")), `${say}: focus after adding`);
      await page.keyboard.press("Escape");
      await f.locator(".ml-panel").waitFor();
      assert.equal(await f.locator("[data-pick]").first().getAttribute("data-pick"), O, `${say}: the picker has the order`);
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Enter");
      assert.equal(await f.evaluate(() => document.activeElement.dataset.testid), "chip", `${say}: a choice returns to the chip`);
      await page.close();
      // The last one stays and says so.
      const [p2, g] = await open(v, "edit", width);
      for (let i = 0; i < 4; i++) {
        const drop = g.locator('[data-testid^="drop:"]').first();
        if (!(await drop.count())) await g.locator("[data-open-row]").first().click();
        else if (v === 2 && !(await g.locator('.ml-item[data-current]').count())) await g.locator("[data-open-row]").first().click();
        await g.locator('[data-testid^="drop:"]').first().click();
      }
      assert.equal((await order(g)).length, 1, `${say}: one is left`);
      assert.match(await g.locator(".ml-said").innerText(), /ainakin yksi/, `${say}: and it is told why`);
      await p2.close();
      // From the picker a new version is one press, and Kumoa one more.
      const [p3, h] = await open(v, "month", width);
      await h.locator(id("done")).click();
      await h.locator(id("news-swap")).click();
      assert.ok(await h.locator(pick(N)).count(), `${say}: swapped in the picker`);
      await h.locator(id("undo")).click();
      assert.ok(await h.locator(pick(O)).count(), `${say}: undone`);
      await p3.close();
    });
    // The documented call for a video.
    const [page, f] = await open(1, "edit", 1280);
    await f.evaluate(() => window.round.show(3, "long"));
    await f.locator('.ml-page[data-q="2"]').waitFor();
    assert.equal(await f.locator("[data-item]").count(), 12);
    await f.evaluate(() => window.round.show(3, "daily"));
    await f.locator(".ml-panel").waitFor();
    await page.close();
  },
  /** Every control of every moment answers without an error. */
  async press() {
    await each(cross([1, 2, 3, 4], moments, [[1280, "light"], [900, "dark"], [390, "dark"], [390, "light"]]), async (v, at, [width, theme]) => {
      const [page, f] = await open(v, at, width, { theme });
      let n = 0;
      for (; n < 150; n++) {
        const panes = f.locator(".mo-panel, .mo-page, .ml-panel, .ml-page");
        // Leaving the page opens the picker a frame later.
        if (!(await panes.count())) await page.waitForTimeout(80);
        if (!(await panes.count())) await f.locator(id("chip")).first().click();
        const found = await f.evaluate(() => {
          window.pressed ??= new Set();
          const name = (b) => (b.getAttribute("aria-label") ?? b.textContent).replace(/, paikka.*/, "");
          const left = [...document.querySelectorAll(":is(.mo-panel, .mo-page, .ml-panel, .ml-page) button")].filter((b) => b.offsetParent && !b.disabled && !window.pressed.has(name(b)));
          const b = left.find((e) => e.dataset.testid !== "done") ?? left[0];
          document.querySelector("[data-next]")?.removeAttribute("data-next");
          if (!b) return false;
          window.pressed.add(name(b));
          b.setAttribute("data-next", "");
          return true;
        });
        if (!found) break;
        await f.locator("[data-next]").click();
      }
      assert.ok(n > 8 && n < 150, `${v} ${at} ${width}: ${n} pressed`);
      assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${v} ${at} ${width}: no sideways scrolling`);
      await page.close();
      return n;
    }).then((n) => console.log(`painettu ${n.reduce((a, b) => a + b)} ohjainta, ${n.length} hetkeä`));
  },
  /** Nothing is cut or squeezed at any width, in any of the languages. */
  async fit() {
    const bad = [];
    let n = 0;
    const cases = [...cross([1, 2, 3, 4], moments, ["fi"], [[1280, 1100, 1000, 900, 860, 780], [760, 700, 390]]), ...cross([1, 2, 3], ["level", "month", "barred", "long", "daily"], ["en", "ja"], [[1280, 900], [390]])];
    await each(cases, async (v, at, lang, widths) => {
      const [page, f] = await open(v, at, widths[0], { lang });
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(80);
        // Too narrow for two columns, the level is under the chosen row.
        for (const t of [null, row(O), id("segment-all")]) {
          if (t && !(await f.locator(t).count())) continue;
          if (t) await f.locator(t).first().click();
          n++;
          const out = await f.evaluate(() => [...[...document.querySelectorAll(":is(.mo-page, .mo-panel, .ml-page, .ml-panel) *")].filter((e) => e.offsetParent && !e.closest(".ah-visually-hidden") && getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className || e.tagName} ${e.clientWidth}<${e.scrollWidth}`),
            // A track of levels is one line, and so is a model's name.
            ...[...document.querySelectorAll(".ml-level fieldset")].filter((e) => e.offsetHeight > 46).map(() => "level track wraps"),
            ...[...document.querySelectorAll(".ml-news")].filter((e) => e.offsetHeight > 44).map(() => "the new version's line wraps"),
            ...[...document.querySelectorAll(".ml-name > span:first-child, .ml-for, .ml-sect > span")].filter((e) => e.offsetHeight > 24).map((e) => `wraps: ${e.textContent}`)]);
          if (out.length) bad.push(`${v} ${at} ${width} ${lang}: ${[...new Set(out)].join("; ")}`);
        }
      }
      await page.close();
    });
    assert.deepEqual(bad, []);
    console.log(`mahtuu: ${n} näkymää`);
  },
};
for (const p of process.argv[2] ? [process.argv[2]] : Object.keys(parts)) await parts[p]();
assert.deepEqual(errors, []);
await browser.close();
server.close();
console.log("ok");
