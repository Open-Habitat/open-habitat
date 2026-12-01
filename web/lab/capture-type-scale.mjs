// Synthetic visual checks for issues/design-instructions-quality.
// Evidence stays outside git. Run after building the changed production bundle.
import { writeFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { openLab, origin, snapshot } from "./session.mjs";

const out = process.env.OH_TYPE_SCALE_EVIDENCE;
if (!out?.startsWith("/var/tmp/agent-keep/"))
  throw new Error(
    "Set OH_TYPE_SCALE_EVIDENCE to an external evidence directory",
  );
const { browser, page } = await openLab();
const measurements = {};
try {
  await page.request.get(`${origin}/fixture/conversations-reset`);
  await page.reload();
  await page.emulateMedia({ reducedMotion: "reduce" });
  async function capture(name) {
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await snapshot(page, `${out}/${name}`);
    measurements[name] = await page.evaluate(() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      subMeta: [...document.querySelectorAll("*")]
        .filter(
          (el) =>
            el.getClientRects().length &&
            [...el.childNodes].some(
              (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
            ) &&
            parseFloat(getComputedStyle(el).fontSize) > 0 &&
            parseFloat(getComputedStyle(el).fontSize) < 12.5,
        )
        .map((el) => ({
          selector: el.className,
          size: getComputedStyle(el).fontSize,
        })),
      treeRows: [...document.querySelectorAll(".ah-tree-row")]
        .slice(0, 5)
        .map((el) => el.getBoundingClientRect().height),
    }));
  }
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
  await capture("sidebar-desktop");
  await page.getByTestId("close-navigation").click();
  await expect(page.locator(".ah-rail-collapsed")).toBeVisible();
  await capture("sidebar-collapsed");
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("navigation-open")
    .click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-aurinkokello")
    .click();
  await capture("workspace-desktop");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page.getByTestId("message-input")).toBeVisible();
  const conversation = page.url();
  await page
    .getByTestId("message-input")
    .fill("Näytä tiedoston lyhyt yhteenveto");
  await page.getByTestId("message-input").press("Enter");
  await expect(page.locator(".ah-markdown").first()).toBeVisible();
  await capture("conversation-desktop");
  await page.getByTestId("toggle-editor").click();
  await expect(page.getByTestId("editor-file-entry").first()).toBeVisible();
  await capture("editor-tree-desktop");
  await page.getByTestId("close-editor").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("conversation-phone");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "ai",
      "agent-data",
      "experimental",
      "server-integrations",
    ]) {
      await page.goto(`${origin}/settings/${path}`);
      await expect(page.locator(".s-main")).toBeVisible();
      await capture(`settings-${path}-${width}`);
      if (path === "server-integrations") {
        for (const provider of ["google", "dropbox"]) {
          const disclose = page
            .getByTestId(`si-row-${provider}`)
            .locator(".ml-disclose");
          await disclose.click();
          await expect(page.locator(".ml-cmp")).toBeVisible();
          await page.locator(".ml-cmp").scrollIntoViewIfNeeded();
          await capture(`${provider}-levels-${width}`);
          await disclose.click();
        }
        await page.getByTestId("si-setup-microsoft").click();
        await expect(page.getByTestId("ml-dialog")).toBeVisible();
        await expect(page.locator(".ml-cmp").first()).toBeVisible();
        await capture(`microsoft-levels-${width}`);
      }
    }
  }
  await page.goto(conversation);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await capture("conversation-phone-dark");
  await writeFile(
    `${out}/measurements.json`,
    JSON.stringify(measurements, null, 2),
  );
} finally {
  await browser.close();
}
