import AxeBuilder from "@axe-core/playwright";
import {
  docxFixture,
  markdownFixture,
  pdfFixture,
  pptxFixture,
  xlsxFixture,
} from "../src/app/documentFixtures";
import { hostOrigin } from "../test-ports.mjs";
import { dropFiles, openedConversation } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

// Each document carries what a hostile file could: a PDF that asks to run
// JavaScript on open, Markdown with script and handler HTML, a Word file
// with a `javascript:` link and an altChunk of foreign HTML with a script.
// Every one of them sets `__previewRan` or opens an alert if it ever runs.
const files = [
  {
    name: "tarjous.pdf",
    bytes: pdfFixture({
      pages: ["Tarjous", "Liite"],
      script: "app.alert(1); this.__previewRan = 1;",
    }),
  },
  { name: "muistio.md", bytes: new TextEncoder().encode(markdownFixture) },
  { name: "raportti.docx", bytes: docxFixture() },
  { name: "mittaukset.xlsx", bytes: xlsxFixture() },
  { name: "kvartaali.pptx", bytes: pptxFixture() },
  // A legacy format keeps the name, type and size view.
  { name: "vanha.doc", bytes: docxFixture() },
];

test("documents preview in the app's dialog without running anything they carry", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await dropInNewConversation(page, files);
  const chips = page.locator(".ah-composer").getByTestId("attachment-chip");
  // Six files upload one after another, which on a loaded host can outlast
  // any fixed wait. The paperclip stays enabled throughout, so wait for the
  // chips themselves: until no chip uploads or shows its brief saved moment,
  // each one changes size as it settles, and a click on a moving chip can
  // press one layout and release over another. A failed upload keeps its
  // progress and still fails here.
  const composer = page.locator(".ah-composer");
  await expect(composer.getByTestId("attachment-progress")).toHaveCount(0, {
    timeout: 90_000,
  });
  await expect(composer.getByTestId("attachment-saved")).toHaveCount(0);
  await expect(composer.locator("[role=alert]")).toHaveCount(0);
  await expect(chips).toHaveCount(files.length);
  const preview = page.getByTestId("attachment-preview");
  const document = preview.getByTestId("attachment-document");
  const openChip = async (index: number) => {
    await chips.nth(index).getByTestId("attachment-open").click();
    await expect(preview).toBeVisible();
  };
  const close = async (button = false) => {
    if (button) await preview.getByTestId("attachment-preview-close").click();
    else await page.keyboard.press("Escape");
    await expect(preview).toHaveCount(0);
  };
  const ran = () =>
    page.evaluate(() => (window as { __previewRan?: number }).__previewRan);

  // PDF: pdf.js draws the pages; the open action's script never runs.
  await openChip(0);
  await expect(document).toHaveAttribute("data-preview-kind", "pdf");
  const pages = preview.getByTestId("attachment-pdf-page");
  await expect(pages).toHaveCount(2);
  await expect
    .poll(() =>
      pages.first().evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext("2d");
        if (!context || !canvas.width) return 0;
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        let ink = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] < 128) ink += 1;
        return ink;
      }),
    )
    .toBeGreaterThan(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await close();

  // Markdown: rendered, with its HTML left out and its script link dead.
  await openChip(1);
  await expect(document).toHaveAttribute("data-preview-kind", "markdown");
  await expect(document.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(document.locator("script, img, [onerror]")).toHaveCount(0);
  for (const link of await document.locator("a").all())
    expect(await link.getAttribute("href")).not.toMatch(/^javascript:/i);
  await close();

  // Word: laid out in a frame the app cannot reach into and that cannot run
  // or navigate; clicking its script link does nothing.
  await openChip(2);
  const frame = preview.getByTestId("attachment-docx-frame");
  await expect(frame).toBeVisible();
  const word = page.frameLocator('[data-testid="attachment-docx-frame"]');
  await expectNativeText(word.locator("body"), "Synteettinen raportti");
  await expect(word.locator("script, iframe")).toHaveCount(0);
  expect(
    await frame.evaluate(
      (element: HTMLIFrameElement) => element.contentDocument === null,
    ),
  ).toBe(true);
  await word.locator("a").first().click();
  await expect(frame).toBeVisible();
  // axe cannot run inside a frame that runs no scripts. Legacy mode audits
  // the page and the frame element and skips cross-origin frame contents.
  expect(
    (await new AxeBuilder({ page }).setLegacyMode().analyze()).violations,
  ).toEqual([]);
  // Focus inside the frame keeps keys there, so the dialog closes by button.
  await close(true);

  // Excel: each visible sheet is a tab of a plain table.
  await openChip(3);
  const tabs = preview.getByRole("tab");
  await expect(tabs).toHaveCount(2);
  await expectNativeText(preview.getByTestId("attachment-sheet"), "Lämpötila");
  await tabs.nth(1).click();
  await expectNativeText(preview.getByTestId("attachment-sheet"), "Keskiarvo");
  await close();

  // PowerPoint: the slides' text, tables and the embedded picture.
  await openChip(4);
  await expect(preview.getByTestId("attachment-slide")).toHaveCount(2);
  await expect
    .poll(() =>
      preview
        .locator(".ah-attachment-slide-image")
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1);
  await close();

  // A legacy format: name, type and size, no document.
  await openChip(5);
  await expect(preview.getByTestId("attachment-size")).toHaveAttribute(
    "data-bytes",
    String(files[5].bytes.length),
  );
  await expect(document).toHaveCount(0);
  await close();

  // The same dialog on a phone stays within the screen; the page fits it.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const index of [0, 2]) {
    await openChip(index);
    const target =
      index === 0
        ? pages.first()
        : preview.getByTestId("attachment-docx-frame");
    await expect(target).toBeVisible();
    const box = await preview.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
    expect(box && box.y >= 0 && box.y + box.height <= 844).toBe(true);
    const shown = await target.boundingBox();
    expect(shown && shown.x >= 0 && shown.x + shown.width <= 390).toBe(true);
    await expect(preview.getByTestId("attachment-original")).toBeInViewport();
    await close();
  }

  expect(dialogs).toEqual([]);
  expect(await ran()).toBeUndefined();
});

/** Opens a new conversation and drops the files on it. */
async function dropInNewConversation(
  page: Page,
  list: { name: string; bytes: Uint8Array }[],
) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  // Hold first-send creation and the first upload independently. A drop into
  // the next draft while the conversation opens must survive the route swap.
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
    // The workspace start page has its own composer too. Drop into the new
    // conversation, not that previous page while navigation is committing.
    await expect(
      page.locator('.ah-conversation-frame[data-view="creation"]'),
    ).toBeVisible();
    const draft = page.getByTestId("message-input");
    const field = await draft.elementHandle();
    await draft.fill("I will add the supporting documents next.");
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
    expect(await field?.evaluate((node) => node.isConnected)).toBe(true);
  } finally {
    releaseCreation();
    releaseUpload();
  }
}

// Built-ins newer than many browsers people use: pdf.js's modern build calls
// them unguarded, the page's drawing in the app and font rebuilding in its
// worker. Deleting them makes this Chromium stand in for such a browser.
const newestBuiltins = `
delete Map.prototype.getOrInsert;
delete Map.prototype.getOrInsertComputed;
delete WeakMap.prototype.getOrInsert;
delete WeakMap.prototype.getOrInsertComputed;
delete Math.sumPrecise;
`;

test("a PDF with an embedded font draws its pages in a browser without the newest built-ins", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (/is not a function/.test(message.text())) warnings.push(message.text());
  });
  await page.addInitScript(newestBuiltins);
  // The worker is a script of its own, out of the init script's reach.
  await page.route(/pdf\.worker[^/]*\.mjs$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: newestBuiltins + (await response.text()),
    });
  });
  await dropInNewConversation(page, [
    {
      name: "leipa.pdf",
      bytes: pdfFixture({ pages: ["Leipa", "Juuri"], embeddedFont: true }),
    },
  ]);
  const chip = page.locator(".ah-composer").getByTestId("attachment-chip");
  await expect(chip).toHaveCount(1, { timeout: 30_000 });
  await chip.getByTestId("attachment-open").click();
  const preview = page.getByTestId("attachment-preview");
  const pages = preview.getByTestId("attachment-pdf-page");
  await expect(pages).toHaveCount(2);
  await expect(preview.getByTestId("attachment-pdf-page-failed")).toHaveCount(
    0,
  );
  // The squares of the embedded font sit in a band below the heading, from
  // 160 to 232 points down a 792-point page; ink there is the font drawn.
  await expect
    .poll(() =>
      pages.first().evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext("2d");
        if (!context || !canvas.width) return 0;
        const top = Math.floor((canvas.height * 160) / 792);
        const bottom = Math.ceil((canvas.height * 232) / 792);
        const { data } = context.getImageData(
          0,
          top,
          canvas.width,
          bottom - top,
        );
        let ink = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 3] > 0 && data[i] < 128) ink += 1;
        return ink;
      }),
    )
    .toBeGreaterThan(0);
  expect(warnings).toEqual([]);
});

// Native content is asserted only as the document's own text.
async function expectNativeText(
  scope: import("@playwright/test").Locator,
  text: string,
) {
  await expect
    .poll(() => scope.evaluate((node) => node.textContent ?? ""))
    .toContain(text);
}
