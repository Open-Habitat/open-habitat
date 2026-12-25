// Today's picker in the synthetic lab: scripts/lab.sh start, then
//   PLAYWRIGHT_BROWSERS_PATH=~/.cache/ms-playwright node <this> <image-dir>
// The catalog is routed in the page; everything else is the product.
import { readFileSync } from "node:fs";
import { openLab } from "../../../../web/lab/session.mjs";

const out = process.argv[2];
const models = JSON.parse(readFileSync(new URL("catalog.json", import.meta.url)));
const tasks = [
  ["Sonnet 5.5 medium → Opus 5.5 high", "claude-bridge", "claude-sonnet-5-5", "medium", "claude-bridge", "claude-opus-5-5", "high"],
  ["Opus 5.5 high → GPT-6.1 Luna low", "claude-bridge", "claude-opus-5-5", "high", "openai-codex", "gpt-6.1-luna", "low"],
  ["GPT-6.1 Luna low → Opus 5.5 high", "openai-codex", "gpt-6.1-luna", "low", "claude-bridge", "claude-opus-5-5", "high"],
  ["Sonnet 5.5 medium → GPT-6.1 Astra xhigh", "claude-bridge", "claude-sonnet-5-5", "medium", "openai-codex", "gpt-6.1-astra", "xhigh"],
  ["Sonnet 5.5 medium → Haiku 5.5 low (avain)", "claude-bridge", "claude-sonnet-5-5", "medium", "anthropic", "claude-haiku-5-5", "low"],
];
for (const [width, height] of [[1280, 800], [390, 844], [390, 664]])
  for (const [name, p0, m0, t0, p1, m1, t1] of tasks) {
    const { browser, page } = await openLab({ width, height });
    page.setDefaultTimeout(15000);
    await page.route("**/api/v1/pi/models", (r) =>
      r.fulfill({ json: { schema_version: 1, default_provider: p0, default_model: m0, default_thinking: t0, models } }));
    await page.route("**/api/v1/pi/claude-login", (r) => r.fulfill({ json: { schema_version: 1, state: "completed" } }));
    await page.reload();
    await page.goto(new URL("/workspaces", page.url()).href);
    await page.locator("main").getByTestId("workspace-start-kotisivu").click();
    let presses = 0, scrolls = 0, px = 0;
    const menu = page.getByTestId("composer-model-menu");
    await page.getByTestId("composer-model-picker").click(); presses++;
    await menu.getByTestId("model-list").waitFor();
    await page.waitForTimeout(300);
    if (out) await page.screenshot({ path: `${out}/nyt-${width}-${tasks.findIndex((t) => t[0] === name)}.png` });
    const box = await menu.evaluate((e) => [e.clientHeight, e.scrollHeight]);
    async function press(id) {
      const at = await menu.evaluate((e) => e.scrollTop);
      await menu.getByTestId(id).evaluate((e) => {
        const row = e.closest(".md-row") ?? e, menu = e.closest(".md-pop");
        const a = row.getBoundingClientRect(), b = menu.getBoundingClientRect();
        if (a.top < b.top) menu.scrollTop -= b.top - a.top;
        else if (a.bottom > b.bottom) menu.scrollTop += a.bottom - b.bottom;
      });
      const d = Math.abs((await menu.evaluate((e) => e.scrollTop)) - at);
      if (d > 1) { scrolls++; px += Math.round(d); }
      await menu.getByTestId(id).click(); presses++;
    }
    await press(`model-${p1}-${m1}`);
    if (t1 !== t0) await press(`segment-${t1}`);
    await page.keyboard.press("Escape"); presses++;
    const chip = page.getByTestId("composer-model-picker");
    console.log(JSON.stringify({ width, name, presses, scrolls, px, box, got: `${await chip.getAttribute("data-model")} ${await chip.getAttribute("data-thinking")}` }));
    await browser.close();
  }
// The schedule's model: it has no level. Only the list answer is routed.
for (const [width, height] of [[1280, 800], [390, 664]]) {
  const { browser, page } = await openLab({ width, height });
  page.setDefaultTimeout(15000);
  const workspace = (await page.locator("main a[href^='/workspaces/ws_']").first().getAttribute("href")).split("/").pop();
  const made = "2026-12-05T07:00:00Z";
  const schedule = { id: "sch_0123456789abcdef", name: "Aamukatsaus", workspace_id: workspace, prompt: "Kokoa yön tapahtumat.", every: "daily", time: "05:30", zone: "Europe/Helsinki", cadence_text: "daily 05:30", model: "claude-bridge/claude-sonnet-5-5", notify: "always", state: "active", next_run_at: "2026-12-26T03:30:00Z", new: false, run_count: 0, created_by: { agent_id: null, at: made, what: "created" }, runs: [], attention_run: null };
  await page.route("**/api/v1/schedules", (r) => r.fulfill({ json: { schema_version: 1, enabled: true, limits: { active: 1, max_active: 10 }, schedules: [schedule] } }));
  await page.route("**/api/v1/pi/models", (r) => r.fulfill({ json: { schema_version: 1, default_provider: "claude-bridge", default_model: "claude-sonnet-5-5", default_thinking: "medium", models } }));
  await page.route("**/api/v1/pi/claude-login", (r) => r.fulfill({ json: { schema_version: 1, state: "completed" } }));
  await page.goto(new URL(`/schedules?schedule=${schedule.id}`, page.url()).href);
  const steps = ["schedule-model-edit", "model-claude-bridge-claude-opus-5-5", "schedule-model-save"];
  let scrolls = 0;
  for (const id of steps) {
    const el = page.getByTestId(id);
    await el.waitFor();
    await page.waitForTimeout(400);
    const y = (await el.boundingBox()).y;
    await el.scrollIntoViewIfNeeded();
    const moved = Math.round(Math.abs((await el.boundingBox()).y - y));
    if (moved > 1) scrolls++;
    console.log(JSON.stringify({ width, where: "schedule", id, moved }));
    if (id !== "schedule-model-save") await el.click();
  }
  console.log(JSON.stringify({ width, where: "schedule", presses: steps.length, scrolls }));
  await browser.close();
}
