// Measures the sent bubble's movement in the built round, frame by frame:
//   node design-system/prototypes/rounds/<round>/measure.mjs <evidence-dir> [quick,medium,long]
// Writes measured.json beside this file (rebuild afterwards: the page shows
// it) and one picture per case, taken after the turn.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { requireWeb, roundInfo } from "../../round-config.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const [out, only = "quick,medium,long"] = process.argv.slice(2);
if (!out) throw new Error("usage: measure.mjs <evidence-dir> [lengths]");
mkdirSync(out, { recursive: true });
const { chromium } = requireWeb("playwright");
const round = roundInfo(`rounds/${here.split("/").at(-1)}`);
const body = readFileSync(join(round.out, "offline.html"), "utf8");
const file = join(here, "measured.json");
const result = JSON.parse(readFileSync(file, "utf8"));
const cases = [];
for (const length of only.split(",")) for (const width of [1440, 390]) for (const talk of ["short", "tall"]) for (const d of [-1, 0, 1, 2, 3]) cases.push({ length, width, talk, d });
const browser = await chromium.launch();
const trace = {};
async function measure({ length, width, talk, d }) {
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, hasTouch: width === 390 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body }) : r.abort());
  await page.goto(`http://prototype.test/?koko=1&d=${d}&length=${length}&talk=${talk}`);
  await page.waitForFunction(() => window.vp?.running, null, { timeout: 20000 });
  await page.waitForFunction(() => window.vp && !window.vp.running, null, { timeout: 60000 });
  await page.waitForTimeout(700);
  const vp = await page.evaluate(() => window.vp);
  const key = `${width}/${talk}/${length}/${d}`;
  result[key] = { up: Math.round(vp.up), down: Math.round(vp.down), moves: vp.moves, old: Math.round(vp.old), end: Math.round(vp.now) };
  trace[key] = vp.line.filter((p, i, a) => !i || p[1] !== a[i - 1][1]).map(([t, y]) => [Math.round(t), Math.round(y)]);
  await page.screenshot({ path: join(out, `${key.replaceAll("/", "-")}.png`) });
  if (errors.length) throw new Error(`${key}: ${errors.join("; ")}`);
  await page.close();
}
const waiting = [...cases];
await Promise.all(Array.from({ length: 2 }, async () => { for (let c = waiting.shift(); c; c = waiting.shift()) await measure(c); }));
await browser.close();
writeFileSync(file, `${JSON.stringify(result, null, 1)}\n`);
writeFileSync(join(out, "trace.json"), JSON.stringify(trace, null, 1));
for (const [k, v] of Object.entries(result)) console.log(k.padEnd(24), JSON.stringify(v));
