// Likeness measurement for issues/memory-pressure-visible, slice 2.
// Build the prototype first:
//   cd design-system/prototypes && node build-round.mjs rounds/2026-12-28-server-resources-3
// Run the synthetic lab (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/measure-server-state-2.mjs
// Compares measured boxes and computed styles of the prototype's chosen
// version (round 2026-12-28-server-resources-3, Yksi sivu, at: normal) and the
// product's /server with matching synthetic own-work rows at 1280, 900 and
// 390 px in light and dark. Writes the report under
// ~/.local/state/oh-conductor/proto/server-state-2/likeness.md.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { openLab, origin } from "./session.mjs";

const protoHtml = readFileSync(
  new URL(
    "../../design-system/prototypes/dist/2026-12-28-server-resources-3/offline.html",
    import.meta.url,
  ),
  "utf8",
);

const protoSelectors = {
  panel: ".panel",
  header: ".panel header",
  inside: ".panel .inside",
  notice: ".panel .notice",
  machine: ".machine",
  work: ".work",
  roster: ".roster",
  heads: ".roster .usage.heads",
  rowProcess: ".roster .usage.process",
  rowJob: ".roster .usage.job",
  rowRest: ".roster .usage.rest",
  legend: ".work .legend",
  footer: ".panel footer",
  btop: "#btop",
};
const productSelectors = {
  panel: ".srv-panel",
  header: ".srv-header",
  inside: ".srv-inside",
  notice: ".srv-notice",
  machine: ".srv-machine",
  work: ".srv-work",
  roster: ".srv-roster-wrap",
  heads: ".srv-roster .srv-heads",
  rowProcess: ".srv-roster .srv-process",
  rowJob: ".srv-roster .srv-job",
  rowRest: ".srv-roster .srv-rest",
  legend: ".srv-work-legend",
  footer: ".srv-foot",
  btop: ".srv-btop-open",
};
const props = [
  "display",
  "gridTemplateColumns",
  "gap",
  "padding",
  "margin",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "color",
  "backgroundColor",
  "borderRadius",
  "maxWidth",
  "height",
  "width",
];

async function measure(page, selectors) {
  return page.evaluate(
    ([selectors, props]) => {
      const panel = document.querySelector(selectors.panel);
      if (!panel) return { error: "panel missing" };
      const pr = panel.getBoundingClientRect();
      const out = {};
      for (const [name, selector] of Object.entries(selectors)) {
        const el = document.querySelector(selector);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const style = {};
        for (const p of props) style[p] = cs[p];
        out[name] = {
          box: {
            x: +(r.x - pr.x).toFixed(1),
            y: +(r.y - pr.y).toFixed(1),
            w: +r.width.toFixed(1),
            h: +r.height.toFixed(1),
          },
          style,
        };
      }
      return {
        panel: { w: +pr.width.toFixed(1), h: +pr.height.toFixed(1) },
        elements: out,
      };
    },
    [selectors, props],
  );
}

const ownWork = () => ({
  schema_version: 1,
  sampled_at: new Date().toISOString(),
  coverage: "complete",
  truncated: false,
  remainder_bytes: 5033164800,
  groups: [
    {
      kind: "conversation",
      agent_id: "pi:a1a1a1a1-0000-4000-8000-000000000001",
      run_id: null,
      processes: [
        {
          pid: 3401,
          program: "pi",
          age_seconds: 2460,
          memory_bytes: 322122547,
          cpu_bp: 1000,
          disk_bytes_per_second: 100000,
        },
        {
          pid: 3412,
          program: "magick",
          age_seconds: 830,
          memory_bytes: 1717986918,
          cpu_bp: 14000,
          disk_bytes_per_second: 4200000,
        },
      ],
    },
    {
      kind: "conversation",
      agent_id: "pi:a1a1a1a1-0000-4000-8000-000000000002",
      run_id: null,
      processes: [
        {
          pid: 4102,
          program: "pi",
          age_seconds: 940,
          memory_bytes: 322122547,
          cpu_bp: 1000,
          disk_bytes_per_second: 100000,
        },
        {
          pid: 4120,
          program: "python3",
          age_seconds: 606,
          memory_bytes: 1181116006,
          cpu_bp: 2000,
          disk_bytes_per_second: 800000,
        },
      ],
    },
  ],
});

const lines = [
  "# Palvelin slice 2 · likeness measurement",
  "",
  "Compared: design-system/prototypes/rounds/2026-12-28-server-resources-3",
  "version 1 (*Yksi sivu*, `v: 1, at: normal, group: processes`) against the",
  "product's `/server` with the same four own-work rows, remainder and normal",
  "machine figures (server-resources fixture `normal`). The personal quota is",
  "hidden (account storage stubbed `not_in_use`) so the measured page matches",
  "the prototype's scope. The prototype's extra dials, history button and",
  "review bar are slice 1/5 scope, not slice 2. The product omits the",
  "prototype's separate sort button because the task asks for sorting by the",
  "table headings, and the worker-unassociated fixture has no counterpart in",
  "this four-row same-content state.",
  "",
];

let unresolved = 0;
function explained(name, prop, width) {
  const p = prop === "h" ? "height" : prop === "w" ? "width" : prop;
  if (name === "legend")
    return "the product shows the Muu käyttö explanation below the table on desktop and phone as instructed";
  if (name === "rowRest" && ["height", "y"].includes(p))
    return "the product shows only Muu käyttö with its figure and explains it below the table as instructed";
  if ((name === "panel" || name === "inside") && p === "height")
    return "the product fills the viewport while the prototype has the design-round review bar";
  if (
    width === 390 &&
    name === "panel" &&
    ["display", "gridTemplateColumns"].includes(p)
  )
    return "the product scrolls below a fixed header; visible layout matches";
  if (width === 390 && name === "header" && p === "padding")
    return "the product keeps the menu in the header flow; the prototype overlays a phone toolbar row";
  if (width === 390 && name === "roster")
    return "the product keeps a semantic table wrapper; the prototype uses a display:contents div";
  if (
    ["heads", "rowProcess", "rowJob", "rowRest"].includes(name) &&
    p === "gridTemplateColumns"
  )
    return "the ordinary table has no account column (all rows are the person's own), so the eight matching columns share the prototype's nine-column width";
  if (
    [
      "notice",
      "machine",
      "work",
      "roster",
      "heads",
      "rowProcess",
      "rowJob",
      "rowRest",
      "legend",
      "footer",
    ].includes(name) &&
    ["y", "height"].includes(p)
  )
    return "follows the explained shift/taller blocks of the prototype review bar, history action and extra dials";
  if (["dials", "dial"].includes(name) && ["height", "y"].includes(prop))
    return "the prototype shows swap and graphics dials; the contract has memory and disk";
  if (name === "machine" && ["height", "y"].includes(p) && width === 390)
    return "the prototype's extra dial row makes the machine block taller";

  if (name === "btop" && ["x", "y"].includes(prop))
    return "the prototype footer also has the uptime text; the product foot carries only Avaa btop";
  if (name === "footer" && prop === "height")
    return "the prototype footer shows uptime text; the product foot carries only Avaa btop";
  if (name === "legend" && ["y", "fontSize"].includes(prop))
    return "the prototype legend has the explanatory sentence; the product legend carries the reading time only";
  if (name === "rowRest" && ["height", "y"].includes(prop))
    return "the product labels Muu käyttö with its cache/kernel/services note; the prototype note is one short word";
  if (name === "rowRest" && prop === "fontSize")
    return "the product's rest note uses meta text inside the row";
  return undefined;
}

for (const width of [1280, 900, 390]) {
  const height = width === 390 ? 844 : 900;
  for (const theme of ["light", "dark"]) {
    const browser = await chromium.launch();
    let proto;
    try {
      const p = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
        colorScheme: theme,
      });
      await p.route("**/*", (route) =>
        route.request().url() === "https://view.test/offline.html"
          ? route.fulfill({ contentType: "text/html", body: protoHtml })
          : route.abort(),
      );
      await p.goto(`https://view.test/offline.html#ah-theme=${theme}`);
      await p.evaluate(() =>
        window.resources.show({
          v: 1,
          at: "normal",
          group: "processes",
          live: false,
          open: true,
        }),
      );
      await p.evaluate(() => document.fonts.ready);
      proto = await measure(p, protoSelectors);
      await p.close();
    } finally {
      await browser.close();
    }

    const { browser: productBrowser, page } = await openLab({
      width,
      height,
      deviceScaleFactor: 1,
    });
    let product;
    try {
      await page.evaluate(async () => {
        const session = await (await fetch("/auth/session")).json();
        const r = await fetch("/api/v1/account/preferences", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Host-CSRF": session.csrf,
          },
          body: JSON.stringify({ experimental: { "server-resources": true } }),
        });
        if (r.status !== 200) throw new Error(`prefs ${r.status}`);
      });
      await page.route("**/api/v1/account/storage", (route) =>
        route.fulfill({
          json: {
            schema_version: 1,
            limits: "not_in_use",
            filesystem: {
              capacity_bytes: 100 * 1024 ** 3,
              free_bytes: 50 * 1024 ** 3,
            },
          },
        }),
      );
      await page.route("**/api/v1/account/resources", (route) =>
        route.fulfill({ json: ownWork() }),
      );
      await page.request.get(`${origin}/fixture/server-resources?state=normal`);
      await page.goto(`${origin}/server`);
      await page.locator('[data-testid="own-work-table"]').waitFor();
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.waitForFunction(
        (wanted) => document.documentElement.dataset.theme === wanted,
        theme,
      );
      await page.evaluate(() => document.fonts.ready);
      product = await measure(page, productSelectors);
    } finally {
      await page.context().close();
      await productBrowser.close();
    }

    lines.push(`## ${width} px · ${theme}`, "");
    lines.push(
      `Panel: prototype ${proto.panel.w}×${proto.panel.h}; product ${product.panel.w}×${product.panel.h}`,
      "",
      "| Landmark | Box prototype | Box product | Style differences |",
      "| --- | --- | --- | --- |",
    );
    for (const name of Object.keys(protoSelectors)) {
      const a = proto.elements[name];
      const b = product.elements[name];
      if (!a || !b) {
        lines.push(
          `| ${name} | ${a ? "present" : "missing"} | ${b ? "present" : "missing"} | |`,
        );
        if (!!a !== !!b) unresolved++;
        continue;
      }
      const boxDiff = ["x", "y", "w", "h"].filter(
        (k) => Math.abs(a.box[k] - b.box[k]) > 1,
      );
      const styleDiff = Object.keys(a.style).filter(
        (k) => a.style[k] !== b.style[k],
      );
      const unknownStyle = styleDiff.filter((k) => !explained(name, k, width));
      const unknownBox = boxDiff.filter((k) => !explained(name, k, width));
      if (unknownStyle.length || unknownBox.length) unresolved++;
      const boxText = boxDiff.length
        ? boxDiff.map((k) => `${k}: ${a.box[k]}→${b.box[k]}`).join(", ")
        : "matches";
      const styleText = styleDiff.length
        ? styleDiff
            .map(
              (k) =>
                `${k}: ${String(a.style[k]).slice(0, 50)} → ${String(b.style[k]).slice(0, 50)}`,
            )
            .join("; ")
        : "matches";
      const unresolvedText = [
        ...unknownBox.map((k) => `box ${k}`),
        ...unknownStyle.map((k) => `style ${k}`),
      ];
      lines.push(
        `| ${name} | ${a.box.x},${a.box.y} ${a.box.w}×${a.box.h} | ${b.box.x},${b.box.y} ${b.box.w}×${b.box.h} (${boxText}) | ${styleText}${unresolvedText.length ? ` — UNRESOLVED: ${unresolvedText.join(", ")}` : ""} |`,
      );
    }
    lines.push("");
  }
}
lines.push(`Unresolved differences: ${unresolved}`, "");
const outDir = join(
  homedir(),
  ".local/state/oh-conductor/proto/server-state-2",
);
mkdirSync(outDir, { recursive: true });
const report = join(outDir, "likeness.md");
writeFileSync(report, lines.join("\n"));
console.log(report);
console.log(`unresolved differences: ${unresolved}`);
