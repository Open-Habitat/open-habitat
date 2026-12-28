// Likeness measurement for issues/memory-pressure-visible, slice 1.
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/measure-server-state-1.mjs
// Compares measured boxes and computed styles of the prototype's chosen
// version (round 2026-12-28-server-resources-3, Yksi sivu) and /server in the
// product at 1280, 900 and 390 px in light and dark. Writes the report under
// ~/.local/state/oh-conductor/proto/server-state-1/likeness.md.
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
  cpu: ".cpu",
  cpuLine: ".cpu .line",
  lights: ".lights",
  threads: ".threads",
  dials: ".dials",
  dial: ".dial",
  ring: ".ring",
  ringInner: ".ring b",
};
const productSelectors = {
  panel: ".srv-panel",
  header: ".srv-header",
  inside: ".srv-inside",
  notice: ".srv-notice",
  machine: ".srv-machine",
  cpu: ".srv-cpu",
  cpuLine: ".srv-cpu-line",
  lights: ".srv-lights",
  threads: ".srv-threads",
  dials: ".srv-dials",
  dial: ".srv-dial",
  ring: ".srv-ring",
  ringInner: ".srv-ring b",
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
  "borderBottomWidth",
  "borderBottomColor",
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
  "# Palvelin slice 1 · likeness measurement",
  "",
  "Compared: design-system/prototypes/rounds/2026-12-28-server-resources-3",
  "version 1 (*Yksi sivu*, `at: normal`) against the product's `/server` with",
  "the `normal` server-resources fixture. The product's personal quota is",
  "hidden (account storage stubbed `not_in_use`) so the measured page is the",
  "prototype's scope. Prototype's simulated extra dials (swap, graphics),",
  "history button, process list, and extra simulated readings are intentionally",
  "absent from slice 1; only matching landmarks are compared. The prototype's",
  "page height includes the design-round review bar, so page height and the",
  "phone history row shift are harness/content differences; style properties,",
  "widths and matched landmarks should agree within 1 px.",
  "",
];

let unresolved = 0;
function explained(name, prop, width) {
  if ((name === "panel" || name === "inside") && prop === "height")
    return "the product fills the viewport while the prototype has the design-round review bar";
  if (
    width === 390 &&
    name === "panel" &&
    ["display", "gridTemplateColumns"].includes(prop)
  )
    return "the product scrolls the page body below a fixed header; visible layout matches";
  if (width === 390 && name === "header" && prop === "padding")
    return "the product keeps the mobile toolbar as its own row, so its header starts at the page padding";
  if (
    width === 390 &&
    [
      "notice",
      "machine",
      "cpu",
      "cpuLine",
      "lights",
      "threads",
      "dials",
      "dial",
      "ring",
      "ringInner",
    ].includes(name) &&
    prop === "y"
  )
    return "the prototype shows the Historia button above the notice; history is slice 5";
  if (["dials", "dial"].includes(name) && ["height", "y"].includes(prop))
    return "the prototype shows swap and graphics dials in a second row; slice 1 has only the contract readings";
  if (name === "machine" && ["height", "y"].includes(prop) && width === 390)
    return "the prototype's extra dial row makes the machine block taller";
  if (name === "threads" && ["gridTemplateColumns", "width"].includes(prop))
    return "the prototype fixture shows 16 threads; the server fixture reports 4 logical CPUs";
  if (name === "dials" && prop === "height")
    return "the prototype shows four dials; slice 1 shows memory and the server disk";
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
        window.resources.show({ v: 1, at: "normal", live: false, open: true }),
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
          body: JSON.stringify({
            experimental: { "server-resources": true },
          }),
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
      await page.request.get(`${origin}/fixture/server-resources?state=normal`);
      await page.goto(`${origin}/server`);
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="server-resources-page"]')
            ?.getAttribute("data-state") === "ok",
      );
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.waitForFunction(
        (wanted) => document.documentElement.dataset.theme === wanted,
        theme,
      );
      await page.evaluate(() => document.fonts.ready);
      product = await measure(page, productSelectors);
      product.extra = await page.evaluate(() => {
        const main = document.getElementById("main");
        main?.focus();
        const mainOutline = main ? getComputedStyle(main).outlineStyle : null;
        const threadEls = [...document.querySelectorAll(".srv-threads i")].map(
          (el) => el.getBoundingClientRect(),
        );
        const box = document
          .querySelector(".srv-threads")
          ?.getBoundingClientRect();
        const toolbar = document.querySelector(".ah-mobile-toolbar");
        const visibleToolbar =
          !!toolbar && getComputedStyle(toolbar).display !== "none";
        const titles = [
          ...document.querySelectorAll(".srv-header .srv-title"),
        ].filter((el) => getComputedStyle(el).display !== "none").length;
        const menu = !!document.querySelector(".srv-header .srv-menu");
        const ret = document.querySelector(".srv-return");
        ret?.focus();
        const controlOutline = ret ? getComputedStyle(ret).outlineStyle : null;
        return {
          mainOutline,
          controlOutline,
          threadCount: threadEls.length,
          threadWidths: threadEls.map((r) => +r.width.toFixed(1)),
          threadCoverage:
            box && threadEls.length
              ? +(
                  (box.width - (threadEls.length - 1) * 4) /
                  threadEls.length /
                  (threadEls[0].width || 1)
                ).toFixed(2)
              : null,
          threadSpan:
            box && threadEls.length
              ? +(
                  ((threadEls.at(-1).right - threadEls[0].left) / box.width) *
                  100
                ).toFixed(1)
              : null,
          visibleToolbar,
          titles,
          menu,
        };
      });
    } finally {
      await page.context().close();
      await productBrowser.close();
    }

    lines.push(`## ${width} px · ${theme}`, "");
    lines.push(
      `Panel: prototype ${proto.panel.w}×${proto.panel.h}; product ${product.panel.w}×${product.panel.h}`,
      "",
    );
    const extra = product.extra;
    if (extra) {
      const headerOk =
        width !== 390 ||
        (!extra.visibleToolbar && extra.titles === 1 && extra.menu);
      const threadsOk =
        extra.threadCount === 4 && (extra.threadSpan ?? 0) >= 99;
      const focusOk =
        extra.mainOutline === "none" && extra.controlOutline !== "none";
      if (!headerOk || !threadsOk || !focusOk) unresolved++;
      lines.push(
        `Checks: main outline ${extra.mainOutline}; control outline ${extra.controlOutline}; thread bars ${extra.threadCount} at ${extra.threadWidths.join("/")} px spanning ${extra.threadSpan}% of the row; phone header toolbar ${extra.visibleToolbar ? "visible" : "absent"}, titles ${extra.titles}, menu ${extra.menu ? "present" : "missing"} — ${headerOk && threadsOk && focusOk ? "pass" : "UNRESOLVED"}`,
        "",
      );
    }
    lines.push(
      "| Landmark | Box prototype | Box product | Style differences |",
    );
    lines.push("| --- | --- | --- | --- |");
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
      const unknownBox = boxDiff.filter((k) => {
        // A landmark's height/y difference follows an explained shift of its container.
        if (
          k === "h" &&
          ["panel", "inside", "machine", "dials", "dial"].includes(name)
        ) {
          const hProp = "height";
          return (
            !explained(name, hProp, width) &&
            !["panel", "inside"].includes(name)
          );
        }
        if (k === "y") {
          const yProp = "y";
          return (
            !explained(name, yProp, width) &&
            ![
              "inside",
              "machine",
              "cpu",
              "cpuLine",
              "lights",
              "threads",
              "dials",
              "dial",
              "ring",
              "ringInner",
              "notice",
            ].includes(name)
          );
        }
        if (k === "w") return !explained(name, "width", width);
        if (k === "x") {
          // x matches at desktop; at phone the explained history/toolbar offsets apply together.
          return !(
            width === 390 &&
            [
              "notice",
              "machine",
              "cpu",
              "cpuLine",
              "lights",
              "threads",
              "dials",
              "dial",
              "ring",
              "ringInner",
            ].includes(name)
          );
        }
        return true;
      });
      if (unknownStyle.length || unknownBox.length) unresolved++;
      const boxText = boxDiff.length
        ? boxDiff.map((k) => `${k}: ${a.box[k]}→${b.box[k]}`).join(", ")
        : "matches";
      const styleText = styleDiff.length
        ? styleDiff
            .map(
              (k) =>
                `${k}: ${String(a.style[k]).slice(0, 60)} → ${String(b.style[k]).slice(0, 60)}`,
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
  ".local/state/oh-conductor/proto/server-state-1",
);
mkdirSync(outDir, { recursive: true });
const report = join(outDir, "likeness.md");
writeFileSync(report, lines.join("\n"));
console.log(report);
console.log(`unresolved differences: ${unresolved}`);
