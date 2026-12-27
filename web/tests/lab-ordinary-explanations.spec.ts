import { join, resolve } from "node:path";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// The experiment in ordinary use: the box that grows at the pointer, and
// stepping from it into Explain mode at the same control.
test.use({
  baseURL: labOrigin,
  deviceScaleFactor: 2,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
});

async function signIn(page: Page) {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
}

const box = (page: Page) => page.getByTestId("ordinary-box");

test("@lab @ordinary-explain the box comes at 250 ms, explains at 1100 ms, closes on leaving, and steps into the mode", async ({
  page,
}) => {
  await signIn(page);
  await page.clock.install();
  const control = page.getByTestId("workspace-create").last();
  await expect(control).toBeVisible();
  await control.hover();
  await page.clock.fastForward(200);
  await expect(box(page)).toHaveCount(0);
  await page.clock.fastForward(80);
  await expect(box(page)).toHaveAttribute("data-card", "S15");
  await expect(box(page)).not.toHaveAttribute("data-told", "true");
  await page.clock.fastForward(800);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  // Moving to empty space closes it after its leave time.
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  await page.mouse.move(viewport.width - 1, viewport.height - 1);
  await page.clock.fastForward(280);
  await expect(box(page)).toBeVisible();
  await page.clock.fastForward(40);
  await expect(box(page)).toHaveCount(0);
  // Asking from the box opens Explain mode at the same control.
  await control.hover();
  await page.clock.fastForward(1150);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  await page.keyboard.press("?");
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "S15",
  );
  await page.keyboard.press("?");
  await expect(page.getByTestId("explain-bar")).toHaveCount(0);
});

test("@lab @ordinary-explain the name and explanation line up when the box grows to the left", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await openWorkspacePage(page, "aurinkokello");
  await page.getByTestId("conversation-start").click();
  const control = page.getByTestId("toggle-editor");
  await expect(control).toBeVisible();
  await page.clock.install();
  await control.hover();
  await page.clock.fastForward(300);
  await expect(box(page)).toBeVisible();
  const small = await box(page).boundingBox();
  await page.clock.fastForward(850);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  const grown = await box(page).boundingBox();
  const name = await box(page).locator("b").boundingBox();
  const lead = await box(page).locator("p").boundingBox();
  if (!small || !grown || !name || !lead)
    throw new Error("Explanation content missing");
  expect(grown.x).toBeLessThan(small.x);
  expect(Math.abs(name.x - lead.x)).toBeLessThan(1);
});

test("@ordinary-explain a dialog explanation leaves its other controls clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  // Stack action buttons as in the archive warning on a narrow phone.
  await page.evaluate(() => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-label", "Archive conversation");
    dialog.style.cssText =
      "position:fixed;inset:300px 16px auto;z-index:10000;display:grid;gap:8px";
    for (const [action, label] of [
      ["cancel", "Cancel"],
      ["confirm", "Archive anyway"],
    ]) {
      const button = document.createElement("button");
      button.dataset.testid = `archive-process-${action}`;
      button.style.height = "44px";
      button.textContent = label;
      dialog.append(button);
    }
    document.body.append(dialog);
  });
  await page.clock.install();
  await page.getByTestId("archive-process-cancel").hover();
  await page.clock.fastForward(1150);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  await expect(box(page)).toHaveAttribute("data-card", "Y42");
  const confirm = page.getByTestId("archive-process-confirm");
  const helpBounds = await box(page).boundingBox();
  const confirmBounds = await confirm.boundingBox();
  if (!helpBounds || !confirmBounds)
    throw new Error("Dialog or explanation missing");
  expect(
    helpBounds.x + helpBounds.width <= confirmBounds.x ||
      helpBounds.x >= confirmBounds.x + confirmBounds.width ||
      helpBounds.y + helpBounds.height <= confirmBounds.y ||
      helpBounds.y >= confirmBounds.y + confirmBounds.height,
  ).toBe(true);
  await confirm.click({ trial: true });
});

test.describe("touch only", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("@ordinary-explain a first visit by touch opens no explanation box by itself", async ({
    page,
  }) => {
    await signIn(page);
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(
      true,
    );
    const control = page.getByTestId("workspace-create").last();
    await control.hover();
    await page.waitForTimeout(1300);
    await expect(box(page)).toHaveCount(0);
    await control.tap();
    await page.waitForTimeout(1300);
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByTestId("pin")).toHaveCount(0);
  });
});

const shotDir = process.env.OH_SHOTS;
const capture = shotDir ? test : test.skip;
for (const locale of ["fi-FI", "en-US"]) {
  test.describe(`pictures ${locale}`, () => {
    test.use({ locale });
    capture(`@lab @ordinary-explain pictures ${locale}`, async ({ page }) => {
      await signIn(page);
      await page.clock.install();
      const control = page.getByTestId("workspace-create").last();
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        for (const width of [1440, 390]) {
          await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 900,
          });
          await page.goto("/workspaces");
          await control.hover();
          await page.clock.fastForward(1150);
          await expect(box(page)).toHaveAttribute("data-told", "true");
          await snapshot(
            page,
            join(resolve(shotDir ?? "."), `hover-${locale}-${theme}-${width}`),
            { labOrigin: new URL(page.url()).origin },
          );
        }
      }
    });
  });
}

const SWEEP_CONTROLS =
  'button, a[href], input:not([type="hidden"]), textarea, select, summary, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="slider"], [contenteditable="true"]';

async function emptyPoint(page: Page) {
  return page.evaluate((sel) => {
    for (let y = 12; y < window.innerHeight; y += 32) {
      for (let x = 12; x < window.innerWidth; x += 32) {
        const hit = document.elementFromPoint(x, y);
        if (
          hit &&
          !hit.closest(sel) &&
          !hit.closest(".ah-ordinary-box, .ah-pin")
        )
          return { x, y };
      }
    }
    return { x: window.innerWidth - 1, y: window.innerHeight - 1 };
  }, SWEEP_CONTROLS);
}

/** Hover every visible control in the region until its explanation is told,
 * then check no control under the box is blocked from a press. */
async function sweepRegion(page: Page, region: string, label: string) {
  const away = await emptyPoint(page);
  const targets = await page.evaluate(
    ({ region, sel }) => {
      const root = document.querySelector(region);
      if (!root) throw new Error(`missing region ${region}`);
      const out: { x: number; y: number; where: string }[] = [];
      for (const el of root.querySelectorAll<HTMLElement>(sel)) {
        if (el.closest(".ah-ordinary-box, .ah-pin")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 3 || r.height < 3) continue;
        const style = getComputedStyle(el);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.visibility === "collapse" ||
          style.pointerEvents === "none"
        )
          continue;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (x < 1 || y < 1 || x >= innerWidth || y >= innerHeight) continue;
        out.push({
          x,
          y,
          where:
            el.getAttribute("data-testid") ??
            `${el.tagName.toLowerCase()}.${el.className}`,
        });
      }
      return out;
    },
    { region, sel: SWEEP_CONTROLS },
  );
  let told = 0;
  for (const point of targets) {
    await page.mouse.move(away.x, away.y);
    await page.clock.fastForward(400);
    await page.mouse.move(point.x, point.y);
    await page.clock.fastForward(1150);
    const box = page.getByTestId("ordinary-box");
    if (!(await box.count())) continue;
    if ((await box.getAttribute("data-told")) !== "true") continue;
    told += 1;
    const bad = await page.evaluate(
      ({ sel, where }) => {
        const box = document.querySelector<HTMLElement>(
          '[data-testid="ordinary-box"]',
        );
        if (!box) return [];
        const b = box.getBoundingClientRect();
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>(sel)) {
          if (el.closest(".ah-ordinary-box")) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 3 || r.height < 3) continue;
          const style = getComputedStyle(el);
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            style.visibility === "collapse"
          )
            continue;
          const left = Math.max(b.left, r.left);
          const right = Math.min(b.right, r.right);
          const top = Math.max(b.top, r.top);
          const bottom = Math.min(b.bottom, r.bottom);
          if (right - left < 0.5 || bottom - top < 0.5) continue;
          const x = (left + right) / 2;
          const y = (top + bottom) / 2;
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          const hit = document.elementFromPoint(x, y);
          // A control may have its own overlay (row actions under the
          // pointer); only the explanation box itself must not stand there.
          if (!hit || hit.closest(".ah-ordinary-box")) {
            out.push(
              `${where} -> ${el.getAttribute("data-testid") ?? el.tagName.toLowerCase()} blocked by ${hit?.closest(".ah-ordinary-box") ? "explanation box" : "nothing"}`,
            );
          }
        }
        return out;
      },
      { sel: SWEEP_CONTROLS, where: point.where },
    );
    expect(bad, `${label}: explanation blocked a control`).toEqual([]);
    // Let this read end past the hasty window and before the twice-read
    // silence, so the sweep's own schedule does not hush the next control.
    await page.clock.fastForward(400);
  }
  expect(told, `${label}: no explanation opened`).toBeGreaterThan(0);
}

for (const width of [1440, 1280, 900]) {
  test(`@lab @ordinary-explain sweep leaves every covered control clickable at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await openWorkspacePage(page, "aurinkokello");
    await expect(page.getByTestId("workspace-strip")).toBeVisible();
    await page.clock.install();
    await sweepRegion(page, ".ah-workspace-page", `workspace page ${width}`);
  });

  test(`@lab @ordinary-explain sweep covers the conversation and its rail at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await startEmptyConversation(page, "aurinkokello");
    await expect(page.getByTestId("toggle-editor")).toBeVisible();
    await page.clock.install();
    await sweepRegion(page, ".ah-agent-header", `conversation head ${width}`);
    await sweepRegion(page, ".ah-composer", `message field ${width}`);
    await sweepRegion(page, ".ah-rail", `sidebar ${width}`);
    // From Editor to the Explain button below it: the first press works.
    const away = await emptyPoint(page);
    await page.mouse.move(away.x, away.y);
    await page.clock.fastForward(400);
    const editor = await page.getByTestId("toggle-editor").boundingBox();
    const explain = await page.getByTestId("header-explain").boundingBox();
    if (!editor || !explain) throw new Error("header controls missing");
    await page.mouse.move(
      editor.x + editor.width / 2,
      editor.y + editor.height / 2,
    );
    await page.clock.fastForward(1150);
    await expect(box(page)).toHaveAttribute("data-told", "true");
    await page.mouse.move(
      explain.x + explain.width / 2,
      explain.y + explain.height / 2,
    );
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId("header-explain")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
}
