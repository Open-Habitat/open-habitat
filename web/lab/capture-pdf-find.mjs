#!/usr/bin/env node
// Synthetic lab only. Evidence for issues/pdf-find-page: the PDF bar at rest,
// a search hit marked, a textless document and the phone, at 1440 and 390 in
// both themes. Also writes the measured mark and bar geometry beside them.
//
//   node --experimental-strip-types web/lab/capture-pdf-find.mjs <out-dir>
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  pdfLongFixture,
  pdfScannedFixture,
} from "../src/app/documentFixtures.ts";
import { openLab, snapshot } from "./session.mjs";

const [outArg] = process.argv.slice(2);
if (!outArg) throw new Error("usage: capture-pdf-find.mjs <out-dir>");
const out = resolve(outArg);
await mkdir(out, { recursive: true });

const files = [
  { name: "pitka.pdf", bytes: pdfLongFixture(500) },
  { name: "skannattu.pdf", bytes: pdfScannedFixture() },
];

async function prepare(theme, width, height) {
  const { browser, page } = await openLab({
    width,
    height,
    deviceScaleFactor: 2,
  });
  const origin = new URL(page.url()).origin;
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.evaluate(
    (choice) => localStorage.setItem("nah:theme", choice),
    theme,
  );
  await page.goto(`${origin}/workspaces`);
  const body = await (
    await page.request.get(`${origin}/api/v1/snapshot`)
  ).json();
  const workspace =
    body.workspaces.find((w) => w.name === "ordinary-dir") ??
    body.workspaces[0];
  await page.goto(`${origin}/workspaces/${workspace.workspace_id}`);
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("PDF-katselun kuvakaappaus.");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await page.waitForURL(/conversation=pi:/);
  await page.locator(".ah-conversation-stream").waitFor();
  await page.evaluate(
    (items) => {
      const data = new DataTransfer();
      for (const file of items)
        data.items.add(
          new File([new Uint8Array(file.bytes)], file.name, {
            type: "application/pdf",
          }),
        );
      const stream = document.querySelector(".ah-conversation-stream");
      if (!stream) throw new Error("no conversation stream");
      stream.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    files.map((f) => ({ ...f, bytes: Array.from(f.bytes) })),
  );
  const composer = page.locator(".ah-composer");
  await page.waitForFunction(
    (count) =>
      document.querySelectorAll(".ah-composer [data-testid='attachment-chip']")
        .length === count,
    files.length,
  );
  await composer.getByTestId("attachment-open").first().waitFor();
  return { browser, page, origin };
}

async function openChip(page, index) {
  const preview = page.getByTestId("attachment-preview");
  await page
    .locator(".ah-composer")
    .getByTestId("attachment-chip")
    .nth(index)
    .getByTestId("attachment-open")
    .click();
  await preview.waitFor();
  await page.getByTestId("attachment-document").waitFor();
  return preview;
}

async function measure(page) {
  const preview = page.getByTestId("attachment-preview");
  const bar = preview.getByTestId("attachment-pdf-bar");
  const scroller = preview.getByTestId("attachment-pdf-scroll");
  const barBox = await bar.boundingBox();
  const scrollBox = await scroller.boundingBox();
  const overflow = await bar.evaluate((el) => el.scrollWidth - el.clientWidth);
  const activeHit = scroller.getByTestId("attachment-pdf-hit-active");
  const ink =
    (await activeHit.count()) > 0
      ? await activeHit.first().evaluate((mark) => {
          const holder = mark.closest("[data-page-number]");
          const canvas = holder?.querySelector("canvas");
          if (!canvas?.width) return { dark: 0 };
          const cr = canvas.getBoundingClientRect();
          const mr = mark.getBoundingClientRect();
          const sx = canvas.width / cr.width;
          const sy = canvas.height / cr.height;
          const x = Math.max(0, Math.floor((mr.left - cr.left) * sx));
          const y = Math.max(0, Math.floor((mr.top - cr.top) * sy));
          const w = Math.max(
            1,
            Math.min(
              canvas.width - x,
              Math.ceil((mr.right - Math.max(mr.left, cr.left)) * sx),
            ),
          );
          const h = Math.max(
            1,
            Math.min(
              canvas.height - y,
              Math.ceil((mr.bottom - Math.max(mr.top, cr.top)) * sy),
            ),
          );
          const data = canvas.getContext("2d").getImageData(x, y, w, h).data;
          let dark = 0;
          for (let i = 0; i < data.length; i += 4)
            if (data[i] < 128 && data[i + 3] > 0) dark += 1;
          return { dark, markWidth: mr.width, pageWidth: cr.width };
        })
      : null;
  return {
    barBottom: barBox ? barBox.y + barBox.height : null,
    scrollTop: scrollBox?.y ?? null,
    barOverflow: overflow,
    markInk: ink,
  };
}

const geometry = {};
for (const width of [1440, 390]) {
  const height = width === 390 ? 844 : 900;
  for (const theme of ["light", "dark"]) {
    const { browser, page } = await prepare(theme, width, height);
    try {
      const key = `${width}-${theme}`;
      const long = await openChip(page, 0);
      const bar = long.getByTestId("attachment-pdf-bar");
      const scroller = long.getByTestId("attachment-pdf-scroll");
      await page.waitForFunction(() => {
        const preview = document.querySelector(
          '[data-testid="attachment-preview"]',
        );
        const total = preview?.querySelector(
          '[data-testid="attachment-pdf-page-total"]',
        );
        return total?.textContent?.includes("500");
      });
      await page.waitForFunction(() => {
        const preview = document.querySelector(
          '[data-testid="attachment-preview"]',
        );
        return [
          ...(preview?.querySelectorAll(
            '[data-testid="attachment-pdf-page"]',
          ) ?? []),
        ].some((c) => c.width > 0);
      });
      await snapshot(page, resolve(out, `bar-rest-${key}`), {
        region: '[data-testid="attachment-preview"]',
      });
      geometry[`bar-rest-${key}`] = await measure(page);

      const pageInput = bar.getByTestId("attachment-pdf-page-input");
      await pageInput.fill("100");
      await pageInput.press("Enter");
      await page.waitForFunction(() => {
        const input = document.querySelector(
          '[data-testid="attachment-pdf-page-input"]',
        );
        return input?.value === "100";
      });
      await bar.getByTestId("attachment-pdf-search-open").click();
      const search = bar.getByTestId("attachment-pdf-search-input");
      await search.fill("kirjava");
      await page.waitForFunction(() => {
        const count = document.querySelector(
          '[data-testid="attachment-pdf-search-count"]',
        );
        return count?.textContent?.includes("2 / 2");
      });
      await scroller.getByTestId("attachment-pdf-hit-active").first().waitFor();
      await page.waitForFunction(() => {
        const preview = document.querySelector(
          '[data-testid="attachment-preview"]',
        );
        return [
          ...(preview?.querySelectorAll(
            '[data-testid="attachment-pdf-page"]',
          ) ?? []),
        ].some((c) => c.width > 0);
      });
      await snapshot(page, resolve(out, `search-hit-${key}`), {
        region: '[data-testid="attachment-preview"]',
      });
      const hitGeometry = await measure(page);
      geometry[`search-hit-${key}`] = hitGeometry;
      if (width === 390) {
        await snapshot(page, resolve(out, `phone-${theme}`), {
          region: '[data-testid="attachment-preview"]',
        });
      }
      await search.fill("ja");
      await page.waitForFunction(() => {
        const count = document.querySelector(
          '[data-testid="attachment-pdf-search-count"]',
        );
        return count?.textContent?.includes("3 / 4");
      });
      await snapshot(page, resolve(out, `search-hits-${key}`), {
        region: '[data-testid="attachment-preview"]',
      });
      geometry[`search-hits-${key}`] = await measure(page);
      await page.getByTestId("attachment-preview-close").click();
      await long.waitFor({ state: "detached" });

      const scanned = await openChip(page, 1);
      await scanned.getByTestId("attachment-pdf-search-open").click();
      await scanned.getByTestId("attachment-pdf-search-input").fill("mitään");
      await scanned.getByTestId("attachment-pdf-search-empty").waitFor();
      await snapshot(page, resolve(out, `no-text-${key}`), {
        region: '[data-testid="attachment-preview"]',
      });
    } finally {
      await browser.close();
    }
  }
}
await writeFile(
  resolve(out, "geometry.json"),
  `${JSON.stringify(geometry, null, 2)}\n`,
);
