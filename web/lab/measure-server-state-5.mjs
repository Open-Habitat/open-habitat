// Likeness measurement for issues/memory-pressure-visible, slice 5 (Historia).
// Build the prototype first:
//   cd design-system/prototypes && node build-round.mjs rounds/2026-12-28-server-resources-3
// Run the synthetic lab (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/measure-server-state-5.mjs
// Compares measured boxes and computed styles of the prototype's chosen
// version (round 2026-12-28-server-resources-3, Yksi sivu, history day at the
// gap) and the product's /server history day at its gap, at 1280, 900 and
// 390 px in light and dark. Writes the report under
// ~/.local/state/oh-conductor/proto/server-state-5/likeness.md.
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
  section: ".panel .ah-server-section",
  head: ".panel .ah-server-section > .line",
  switch: ".panel .switch",
  card: ".panel .ah-server-section > .s-card",
  plots: ".panel .plots",
  plot: ".panel .plots section",
  plotSvg: ".panel .plots svg",
  scrub: ".panel .scrub",
  scrubInput: ".panel .scrub input[type=range]",
  scrubRow: ".panel .scrub .line",
  footnote: ".panel .ah-server-section > small",
  log: ".panel .log",
};
const productSelectors = {
  panel: ".srv-panel",
  header: ".srv-header",
  inside: ".srv-inside",
  notice: ".srv-notice",
  section: ".srv-history .ah-server-section",
  head: ".srv-hist-head",
  switch: '[data-testid="server-history-range"]',
  card: '[data-testid="server-history-card"]',
  plots: ".srv-hist-plots",
  plot: ".srv-hist-plots section",
  plotSvg: ".srv-hist-plots svg",
  scrub: ".srv-hist-scrub",
  scrubInput: '[data-testid="server-history-time"]',
  scrubRow: ".srv-hist-scrub-row",
  footnote: ".srv-hist-footnote",
  log: ".srv-hist-log",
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

const lines = [
  "# Palvelin slice 5 · Historia likeness measurement",
  "",
  "Compared: design-system/prototypes/rounds/2026-12-28-server-resources-3",
  "version 1 (*Yksi sivu*, `v: 1, at: history, history: true, day: true,",
  "cursor: 826`) against the product's `/server` with Historia open on the day",
  "range at the gap (fixture `slowdown_gap`). The chosen state is the day at",
  "the gap, where all four figures say no reading. Both are measured at 1280,",
  "900 and 390 px in light and dark. The prototype's review bar and simulated",
  "contact log are outside the product; the product's own contact breaks",
  "appear only when this tab has one, so the log is absent here.",
  "",
];

let unresolved = 0;
function explained(name, prop, width) {
  const p = prop === "h" ? "height" : prop === "w" ? "width" : prop;
  if ((name === "panel" || name === "inside") && p === "height")
    return "the product fills the viewport while the prototype has the design-round review bar";
  if (name === "panel" && ["display", "gridTemplateColumns"].includes(prop))
    return "the product fixes its header over a scrolling inside area; the prototype scrolls one panel";
  if (name === "inside" && ["display", "gridTemplateColumns"].includes(prop))
    return "the product lays its sections in a flex column; the prototype uses a grid";
  if (name === "inside" && p === "y")
    return "follows the 2 px taller shared header row";
  if (name === "log")
    return "the product shows this tab's own contact breaks only when the tab has one; the prototype always shows a simulated log";
  if (name === "section" && ["y", "height", "h"].includes(p))
    return "the product omits the prototype's simulated contact log and adds the pressed gap sentence inside the scrub, so its content is shorter";
  if (name === "header" && p === "height")
    return "the product's Historia action uses the shared row ControlButton (32 px) where the prototype header buttons are 30 px";
  if (name === "header" && width === 390 && p === "padding")
    return "the product keeps the menu button in the header flow; the prototype overlays a phone toolbar row";
  if (
    name === "switch" &&
    [
      "height",
      "width",
      "gridTemplateColumns",
      "display",
      "gap",
      "borderRadius",
      "padding",
      "backgroundColor",
    ].includes(p)
  )
    return "the product uses the shared Segmented control (design.md, Painikkeet) for the range choice";
  if (name === "switch" && ["x", "y", "w"].includes(prop))
    return "the shared Segmented control is a different width from the prototype's two plain buttons";
  if (name === "head" && p === "height")
    return "the product's shared row control is taller than the prototype's plain buttons";
  if (name === "head" && ["y", "x", "w"].includes(prop))
    return "follows the shared row control in the head line";
  if (name === "card" && ["y", "height", "h"].includes(p))
    return "the product shows the pressed gap and warning in words inside the scrub (the brief requires it); the prototype has no detail row";
  if (name === "scrub" && ["y", "height", "h"].includes(p))
    return "the product shows the pressed gap and warning in words inside the scrub; the prototype has no detail row";
  if (name === "scrubRow" && ["y", "height", "w"].includes(p))
    return "the product uses shared ControlButton rows for the warning, gap and Now actions instead of underlined text links";
  if (name === "scrubRow" && p === "gap")
    return "the product keeps the shared control gap between event buttons";
  if (name === "scrubInput" && ["y", "height"].includes(p))
    return "the scrub's detail row sits below the slider and the shared control changes the row height";
  if (name === "plots" && ["y", "height"].includes(p))
    return "follows the shared Segmented control and the product's detail row";
  if (["plot", "plotSvg"].includes(name) && p === "y")
    return "follows the taller header line from the shared Segmented control";
  if (name === "footnote")
    return "the product uses the prototype's intended --ah-size-ui (13.5 px; the prototype's selector does not reach this small) and keeps the readable minimum";
  if (name === "notice" && p === "y")
    return width === 390
      ? "the product keeps Historia in the header on the phone; the prototype puts its action row above the notice"
      : "follows the 2 px taller shared row control in the header";
  if (name === "section" && width === 390 && p === "y")
    return "follows the product keeping Historia in the phone header instead of the prototype's action row";
  if (
    name === "header" &&
    width === 390 &&
    ["gridTemplateColumns"].includes(prop)
  )
    return "the product header is flex; the prototype overlays a phone toolbar row";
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
          at: "history",
          history: true,
          day: true,
          cursor: 826,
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
      await page.request.get(`${origin}/fixture/server-resources?state=normal`);
      await page.request.get(
        `${origin}/fixture/server-resources-history?state=slowdown_gap`,
      );
      await page.goto(`${origin}/server`);
      await page
        .locator('[data-testid="server-resources-page"][data-state="ok"]')
        .waitFor();
      await page.getByTestId("server-history-toggle").click();
      await page
        .getByTestId("server-history-range")
        .getByTestId("segment-day")
        .click();
      await page
        .locator('[data-testid="server-history"][data-range="day"]')
        .waitFor();
      await page.getByTestId("server-history-gap-0").click();
      await page.getByTestId("server-history-detail").waitFor();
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
        if (!!a !== !!b && !explained(name, "present", width)) unresolved++;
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
  ".local/state/oh-conductor/proto/server-state-5",
);
mkdirSync(outDir, { recursive: true });
const report = join(outDir, "likeness.md");
writeFileSync(report, lines.join("\n"));
console.log(report);
console.log(`unresolved differences: ${unresolved}`);
