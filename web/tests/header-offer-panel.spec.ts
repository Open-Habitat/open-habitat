import { workerHostPort } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import {
  expectComposerClear,
  expectSound,
  expectWholeWords,
} from "./header-geometry";
import { createHostTest, expect } from "./worker-host";

// An offered view opens beside the conversation and leaves it the narrowest
// column the layout allows (360 px): the header keeps its title and reading
// row, and the composer's controls stay apart.
const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
test.use({
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

test("@header-lukema the header and the composer hold at the narrowest column beside a panel", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.request.get(`/fixture/view?target=${encodeURIComponent(id)}`);
  await page.getByTestId("offer-open").click();
  await expect(page.getByTestId("view-panel")).toBeVisible();
  const divider = page.getByTestId("resize-view");
  await divider.press("Home");
  const card = page
    .getByRole("note")
    .filter({ has: page.getByTestId("offer-open") });
  const title = card.getByTestId("offer-title").locator(".ah-offer-title-text");
  // Recreate the tight card from the report even if the split's minimum
  // changes. The view and its floating action row are still the real ones.
  await card.evaluate((el) => {
    el.style.maxWidth = "200px";
  });
  await expectWholeWords(title);
  const fullTitle = (await title.textContent()) ?? "";
  expect(fullTitle).not.toBe("");
  await expect(card.getByTestId("offer-open")).toHaveAccessibleName(
    new RegExp(fullTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  await expect(title).toHaveAttribute("title", fullTitle);
  if (process.env.OH_HEADER_CAPTURE) {
    await card.screenshot({
      path: `${process.env.OH_HEADER_CAPTURE}/offer-narrow-card-1280.png`,
    });
  }
  await card.evaluate((el) => {
    el.style.removeProperty("max-width");
  });
  await pressHeaderRow(page, "rename");
  const field = page.getByTestId("conversation-name-field");
  await field.fill(
    "Asiakaskyselyn tulosten yhteenveto ja jatkotoimenpiteet kevään suunnittelua varten",
  );
  await field.press("Enter");
  const header = page.locator(".ah-agent-header");
  await page.getByTestId("message-input").fill("kirjoitan pitkän viestin");
  for (const width of [1280, 1000]) {
    await page.setViewportSize({ width, height: 900 });
    if (process.env.OH_HEADER_CAPTURE) {
      await page.screenshot({
        path: `${process.env.OH_HEADER_CAPTURE}/offer-${width}.png`,
      });
    }
    // The panel leaves the conversation its minimum of the room beside the
    // rail, whatever the window was when the panel opened.
    const column = await page.locator(".ah-view-conversation").boundingBox();
    expect(column?.width ?? 0).toBeGreaterThanOrEqual(359);
    await expectSound(page, header, 150);
    await expectComposerClear(page);
  }
});
