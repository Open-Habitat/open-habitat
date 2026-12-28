import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";
import {
  pdfFixture,
  pdfLongFixture,
  pdfMixedSizesFixture,
  pdfRotatedFixture,
  pdfScannedFixture,
  pdfSearchFixture,
} from "../src/app/documentFixtures";
import { hostOrigin } from "../test-ports.mjs";
import { dropFiles, openedConversation } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

const files = [
  { name: "haku.pdf", bytes: pdfSearchFixture() },
  { name: "skannattu.pdf", bytes: pdfScannedFixture() },
  { name: "kierretty.pdf", bytes: pdfRotatedFixture() },
  { name: "sekalaiset.pdf", bytes: pdfMixedSizesFixture() },
  { name: "pitka.pdf", bytes: pdfLongFixture(500) },
  { name: "yksi.pdf", bytes: pdfFixture({ pages: ["Yksi sivu"] }) },
];

test("finds, jumps, marks, searches and fits a long PDF on a phone", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openWithFiles(page, files);
  const preview = page.getByTestId("attachment-preview");
  const chips = page.locator(".ah-composer").getByTestId("attachment-chip");
  const openChip = async (index: number) => {
    await chips.nth(index).getByTestId("attachment-open").click();
    await expect(preview).toBeVisible();
  };
  const close = async () => {
    await preview.getByTestId("attachment-preview-close").click();
    await expect(preview).toHaveCount(0);
  };
  const document = preview.getByTestId("attachment-document");
  const bar = preview.getByTestId("attachment-pdf-bar");
  const scroller = preview.getByTestId("attachment-pdf-scroll");
  const pageInput = bar.getByTestId("attachment-pdf-page-input");

  // The long document has a place for every page, but draws only near view.
  await openChip(4);
  await expect(document).toHaveAttribute("data-preview-kind", "pdf");
  const holders = scroller.locator("[data-page-number]");
  await expect(holders).toHaveCount(500);
  await expect
    .poll(() =>
      scroller
        .locator('[data-page-number="450"]')
        .evaluate((node) => (node as HTMLElement).style.aspectRatio),
    )
    .toBe("612 / 792");
  await expect(pageInput).toHaveValue("1");
  await expect(bar.getByTestId("attachment-pdf-page-total")).toHaveText(
    "/ 500",
  );
  await expect
    .poll(
      () =>
        scroller
          .getByTestId("attachment-pdf-page")
          .evaluateAll(
            (canvases) =>
              canvases.filter((c) => (c as HTMLCanvasElement).width > 0).length,
          ),
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0);
  const drawnAtRest = await scroller
    .getByTestId("attachment-pdf-page")
    .evaluateAll(
      (canvases) =>
        canvases.filter((c) => (c as HTMLCanvasElement).width > 0).length,
    );
  expect(drawnAtRest).toBeLessThan(40);
  await expectBarClearsPage(bar, scroller);

  // Jump directly to page 73, then beyond the old 200-page limit.
  await pageInput.fill("73");
  await pageInput.press("Enter");
  await expect(pageInput).toHaveValue("73");
  const holder73 = scroller.locator('[data-page-number="73"]');
  await expect
    .poll(async () => {
      const box = await holder73.boundingBox();
      const frame = await scroller.boundingBox();
      return box && frame ? Math.round(box.y - frame.y) : 999;
    })
    .toBeLessThan(4);
  await expect
    .poll(() =>
      holder73
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width > 0),
    )
    .toBe(true);

  await pageInput.fill("450");
  await pageInput.press("Enter");
  await expect(pageInput).toHaveValue("450");
  await expect
    .poll(async () => {
      const box = await scroller
        .locator('[data-page-number="450"]')
        .boundingBox();
      const frame = await scroller.boundingBox();
      return box && frame
        ? box.y >= frame.y - 1 && box.y < frame.y + frame.height
        : false;
    })
    .toBe(true);
  await expect
    .poll(() =>
      scroller
        .getByTestId("attachment-pdf-page")
        .evaluateAll(
          (canvases) =>
            canvases.filter((c) => (c as HTMLCanvasElement).width > 0).length,
        ),
    )
    .toBeLessThan(40);
  await expect
    .poll(() =>
      holder73
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width),
    )
    .toBe(0);

  // Ctrl+F outside the document leaves the browser's own find alone.
  await preview.getByTestId("attachment-preview-close").focus();
  await page.keyboard.press("Control+f");
  await expect(bar.getByTestId("attachment-pdf-search-input")).toHaveCount(0);

  // Start from page 100: page 237 is found first and stays the present hit,
  // numbered in document order as more hits are found.
  await pageInput.fill("100");
  await pageInput.press("Enter");
  await expect(pageInput).toHaveValue("100");
  await scroller.focus();
  await page.keyboard.press("Control+f");
  const searchInput = bar.getByTestId("attachment-pdf-search-input");
  await expect(searchInput).toBeVisible();
  await expect(searchInput).toBeFocused();
  await searchInput.fill("KIRJAVA");
  const count = bar.getByTestId("attachment-pdf-search-count");
  await expect(count).toHaveText("2 / 2", { timeout: 60_000 });
  await expect.poll(() => pageInput.inputValue()).toBe("237");
  const page237 = scroller.locator('[data-page-number="237"]');
  await expect(page237.getByTestId("attachment-pdf-hit-active")).toHaveCount(1);
  await expect
    .poll(() =>
      page237
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width > 0),
    )
    .toBe(true);
  const ink237 = await markOnInk(page237);
  expect(ink237.dark).toBeGreaterThan(20);
  expect(ink237.markWidth).toBeLessThan(ink237.pageWidth * 0.4);

  // Enter moves to the next hit (wrapping from 2 to 1), Shift+Enter back,
  // Esc closes the search and gives focus back without closing the preview.
  await searchInput.press("Enter");
  await expect(count).toHaveText("1 / 2");
  await expect.poll(() => pageInput.inputValue()).toBe("73");
  await expect(
    scroller
      .locator('[data-page-number="73"]')
      .getByTestId("attachment-pdf-hit-active"),
  ).toHaveCount(1);
  await searchInput.press("Shift+Enter");
  await expect(count).toHaveText("2 / 2");
  await expect.poll(() => pageInput.inputValue()).toBe("237");
  await searchInput.press("Escape");
  await expect(searchInput).toHaveCount(0);
  await expect(preview).toBeVisible();
  await expect(scroller).toBeFocused();

  // Changing and closing a search while pages are still being read leaves no
  // stale hit behind when it is opened again.
  await bar.getByTestId("attachment-pdf-search-open").click();
  const raceSearch = bar.getByTestId("attachment-pdf-search-input");
  await raceSearch.fill("kir");
  await raceSearch.fill("tavallinen");
  await raceSearch.press("Escape");
  await expect(raceSearch).toHaveCount(0);
  await expect(scroller).toBeFocused();

  // The phone fits the bar and keeps it above the pages, never over them.
  await page.setViewportSize({ width: 390, height: 844 });
  await pageInput.fill("100");
  await pageInput.press("Enter");
  await expect(pageInput).toHaveValue("100");
  await bar.getByTestId("attachment-pdf-search-open").click();
  const phoneSearch = bar.getByTestId("attachment-pdf-search-input");
  await phoneSearch.fill("kirjava");
  await expect(bar.getByTestId("attachment-pdf-search-count")).toHaveText(
    "2 / 2",
  );
  const box = await preview.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
  expect(
    await bar.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
  await expectBarClearsPage(bar, scroller);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="attachment-preview"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  const active = scroller.getByTestId("attachment-pdf-hit-active").first();
  await expect(active).toBeVisible();
  const activePage = await active.evaluate((node) =>
    node.closest("[data-page-number]")?.getAttribute("data-page-number"),
  );
  const phoneHolder = scroller.locator(`[data-page-number="${activePage}"]`);
  await expect
    .poll(() =>
      phoneHolder
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width > 0),
    )
    .toBe(true);
  const phoneInk = await markOnInk(phoneHolder);
  expect(phoneInk.dark).toBeGreaterThan(20);
  await page.setViewportSize({ width: 1440, height: 900 });
  await close();

  // A search over split runs and a line-end hyphen, then no hits.
  await openChip(0);
  await bar.getByTestId("attachment-pdf-search-open").click();
  const search = bar.getByTestId("attachment-pdf-search-input");
  await search.fill("TARKISTETTAVA");
  await expect(bar.getByTestId("attachment-pdf-search-count")).toHaveText(
    /^[12] \/ 2$/,
  );
  await expect(bar.getByTestId("attachment-pdf-search-count")).toHaveText(
    "1 / 2",
  );
  await expect(
    scroller
      .locator('[data-page-number="1"]')
      .getByTestId("attachment-pdf-hit-active"),
  ).not.toHaveCount(0);
  // Every hit is yellow and the present one orange, multiplied onto white
  // paper so black text stays readable in both themes.
  await search.fill("a");
  const firstPage = scroller.locator('[data-page-number="1"]');
  await expect
    .poll(() =>
      firstPage
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width > 0),
    )
    .toBe(true);
  const activeMark = firstPage.getByTestId("attachment-pdf-hit-active").first();
  const otherMark = firstPage.getByTestId("attachment-pdf-hit").first();
  await expect(activeMark).toBeVisible();
  await expect(otherMark).toBeVisible();
  const lightActive = await markContrast(page, activeMark);
  const lightOther = await markContrast(page, otherMark);
  expect(lightActive.contrast).toBeGreaterThanOrEqual(7);
  expect(lightOther.contrast).toBeGreaterThanOrEqual(7);
  expect(lightActive.background[0]).toBeGreaterThan(
    lightActive.background[2] + 80,
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const darkActive = await markContrast(page, activeMark);
  const darkOther = await markContrast(page, otherMark);
  expect(darkActive.contrast).toBeGreaterThanOrEqual(7);
  expect(darkOther.contrast).toBeGreaterThanOrEqual(7);
  for (let channel = 0; channel < 3; channel++) {
    expect(
      Math.abs(
        darkActive.background[channel] - lightActive.background[channel],
      ),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(darkOther.background[channel] - lightOther.background[channel]),
    ).toBeLessThanOrEqual(2);
  }
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await search.fill("hyfenoitu");
  await expect(bar.getByTestId("attachment-pdf-search-count")).toHaveText(
    "1 / 1",
  );
  await expect
    .poll(() =>
      scroller
        .locator('[data-page-number="1"]')
        .getByTestId("attachment-pdf-hit-active")
        .count(),
    )
    .toBeGreaterThan(0);
  await search.fill("ei-ole-tallaista");
  await expect(bar.getByTestId("attachment-pdf-search-empty")).toHaveText(
    "Ei osumia",
  );
  await search.press("Escape");
  await close();

  // A rotated page marks its text on the word, also after the page resizes.
  await openChip(2);
  await expect
    .poll(() =>
      scroller
        .locator('[data-page-number="1"]')
        .evaluate((node) => (node as HTMLElement).style.aspectRatio),
    )
    .toBe("792 / 612");
  await bar.getByTestId("attachment-pdf-search-open").click();
  await search.fill("kierretty");
  await expect(bar.getByTestId("attachment-pdf-search-count")).toHaveText(
    "1 / 2",
  );
  const rotatedPage = scroller.locator('[data-page-number="1"]');
  await expect
    .poll(() =>
      rotatedPage
        .getByTestId("attachment-pdf-page")
        .evaluate((c: HTMLCanvasElement) => c.width > 0),
    )
    .toBe(true);
  const rotatedInk = await markOnInk(rotatedPage);
  expect(rotatedInk.dark).toBeGreaterThan(20);
  expect(rotatedInk.markHeight).toBeGreaterThan(rotatedInk.markWidth);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect
    .poll(async () => {
      const ink = await markOnInk(rotatedPage);
      return ink.dark;
    })
    .toBeGreaterThan(20);
  await page.setViewportSize({ width: 1440, height: 900 });
  await close();

  // A document without text says so instead of "no hits".
  await openChip(1);
  await bar.getByTestId("attachment-pdf-search-open").click();
  await search.fill("mitään");
  await expect(bar.getByTestId("attachment-pdf-search-empty")).toHaveText(
    "Asiakirjassa ei ole haettavaa tekstiä.",
    { timeout: 30_000 },
  );

  // Mixed page sizes keep each page's own shape for exact landings.
  await close();
  await openChip(3);
  await expect(holders).toHaveCount(3);
  await expect
    .poll(() =>
      scroller
        .locator('[data-page-number="2"]')
        .evaluate((node) => (node as HTMLElement).style.aspectRatio),
    )
    .toBe("792 / 306");
  await close();

  // A one-page document needs no page field at all.
  await openChip(5);
  await expect(bar.getByTestId("attachment-pdf-page-input")).toHaveCount(0);
  await expect(bar.getByTestId("attachment-pdf-page-total")).toHaveCount(0);
  await expect(bar.getByTestId("attachment-pdf-search-open")).toBeVisible();
});

type PixelColor = [number, number, number];

async function markContrast(
  page: Page,
  mark: Locator,
): Promise<{ text: PixelColor; background: PixelColor; contrast: number }> {
  const box = await mark.boundingBox();
  if (!box) throw new Error("mark is not visible");
  const inset = Math.min(4, box.width / 4, box.height / 4);
  const clip = {
    x: box.x + inset,
    y: box.y + inset,
    width: Math.max(1, box.width - 2 * inset),
    height: Math.max(1, box.height - 2 * inset),
    scale: 1,
  };
  const cdp = await page.context().newCDPSession(page);
  try {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip,
    });
    return await page.evaluate(async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas context");
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const linear = (channel: number) => {
        const value = channel / 255;
        return value <= 0.03928
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      };
      const pixels: { r: number; g: number; b: number; l: number }[] = [];
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        pixels.push({
          r,
          g,
          b,
          l: 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b),
        });
      }
      pixels.sort((left, right) => left.l - right.l);
      const dark = pixels[Math.floor(pixels.length * 0.03)];
      const bright = pixels[Math.floor(pixels.length * 0.97)];
      return {
        text: [dark.r, dark.g, dark.b] as PixelColor,
        background: [bright.r, bright.g, bright.b] as PixelColor,
        contrast: (bright.l + 0.05) / (dark.l + 0.05),
      };
    }, data);
  } finally {
    await cdp.detach();
  }
}

async function markOnInk(holder: Locator) {
  return holder.evaluate((node) => {
    const canvas = node.querySelector("canvas") as HTMLCanvasElement | null;
    const mark = node.querySelector(
      '[data-testid="attachment-pdf-hit-active"]',
    ) as SVGElement | null;
    if (!canvas || !mark || !canvas.width || !canvas.height) {
      return { dark: 0, markWidth: 0, markHeight: 0, pageWidth: 0 };
    }
    const canvasRect = canvas.getBoundingClientRect();
    const markRect = mark.getBoundingClientRect();
    const sx = canvas.width / canvasRect.width;
    const sy = canvas.height / canvasRect.height;
    const x = Math.max(0, Math.floor((markRect.left - canvasRect.left) * sx));
    const y = Math.max(0, Math.floor((markRect.top - canvasRect.top) * sy));
    const width = Math.max(
      1,
      Math.min(
        canvas.width - x,
        Math.ceil(
          (markRect.right - Math.max(markRect.left, canvasRect.left)) * sx,
        ),
      ),
    );
    const height = Math.max(
      1,
      Math.min(
        canvas.height - y,
        Math.ceil(
          (markRect.bottom - Math.max(markRect.top, canvasRect.top)) * sy,
        ),
      ),
    );
    const context = canvas.getContext("2d");
    if (!context) {
      return { dark: 0, markWidth: 0, markHeight: 0, pageWidth: 0 };
    }
    const { data } = context.getImageData(x, y, width, height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 128 && data[i + 3] > 0) dark += 1;
    }
    return {
      dark,
      markWidth: markRect.width,
      markHeight: markRect.height,
      pageWidth: canvasRect.width,
      pageHeight: canvasRect.height,
    };
  });
}

async function expectBarClearsPage(bar: Locator, scroller: Locator) {
  const barBox = await bar.boundingBox();
  const scrollBox = await scroller.boundingBox();
  if (!barBox || !scrollBox) throw new Error("missing bar or page frame");
  expect(barBox.y + barBox.height).toBeLessThanOrEqual(scrollBox.y + 1);
}

async function openWithFiles(
  page: Page,
  list: { name: string; bytes: Uint8Array }[],
) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  let releaseCreation!: () => void;
  const creationHeld = new Promise<void>((resolve) => {
    releaseCreation = resolve;
  });
  let releaseUpload!: () => void;
  const uploadHeld = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() === "POST") await creationHeld;
    await route.continue();
  });
  await page.route("**/api/v1/attachments", async (route) => {
    await uploadHeld;
    await route.continue();
  });
  try {
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(
      page.locator('.ah-conversation-frame[data-view="creation"]'),
    ).toBeVisible();
    const draft = page.getByTestId("message-input");
    await draft.fill("Liite PDF-kokeiluun.");
    const creating = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        request.url().endsWith("/api/v1/conversations"),
    );
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await creating;
    await expect(page.getByTestId("attach-file")).toBeEnabled();
    const uploading = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        request.url().endsWith("/api/v1/attachments"),
    );
    await dropFiles(page, list);
    await uploading;
    releaseCreation();
    await openedConversation(page);
  } finally {
    releaseCreation();
    releaseUpload();
  }
  const composer = page.locator(".ah-composer");
  await expect(composer.getByTestId("attachment-progress")).toHaveCount(0, {
    timeout: 90_000,
  });
  await expect(composer.getByTestId("attachment-saved")).toHaveCount(0);
  await expect(composer.locator("[role=alert]")).toHaveCount(0);
  await expect(composer.getByTestId("attachment-chip")).toHaveCount(
    list.length,
  );
}
