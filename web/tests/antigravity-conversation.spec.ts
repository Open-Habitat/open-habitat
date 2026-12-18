import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

const api = "/api/v1/conversations/antigravity";
const feature = "antigravity-conversations";

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const ws = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).workspace_id as string;
  return `/workspaces/${ws}`;
}

async function enable(page: Page) {
  await page.goto("/settings/experimental");
  const choice = page.getByTestId(`experimental-${feature}-choice`);
  await expect(choice.getByTestId("segment-off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await choice.getByTestId("segment-on").click();
  await expect(choice.getByTestId("segment-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

async function pick(page: Page, workspace: string) {
  await page.goto(workspace);
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page.getByTestId("acp-runtime")).toHaveValue("pi");
  await page.getByTestId("acp-runtime").selectOption("agy");
  await page.getByTestId("conversation-model-start").click();
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
}

test.describe("English desktop", () => {
  test.use({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  });
  test("@antigravity opt in, stream, approve once, deny, stop, and replay from the native child", async ({
    page,
  }) => {
    const workspace = await signIn(page);
    expect((await page.request.get(api)).status()).toBe(404);
    await enable(page);
    await pick(page, workspace);
    await expect(page.getByTestId("antigravity-conversation")).toBeVisible();
    const model = page.getByTestId("acp-choice-model");
    await expect(model).toHaveValue("model-one");
    await model.selectOption("model-two");
    await expect(model).toHaveValue("model-two");
    await page.getByTestId("acp-choice-thought_level").selectOption("high");
    await expect(page.getByTestId("acp-choice-thought_level")).toHaveValue(
      "high",
    );
    await send(page, "approve");
    await expect(
      page.getByText("Synthetic streamed reply", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Synthetic thinking", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByTestId("tool-row").filter({ hasText: "Read example file" }),
    ).toBeVisible();
    const question = page.getByTestId("permission-question");
    await expect(question).toContainText("example.txt");
    await expect(question.getByTestId("permission-allow")).toHaveText(
      "Allow once",
    );
    await question.getByTestId("permission-allow").click();
    await expect(page.getByText("Allowed once", { exact: true })).toBeVisible();
    await send(page, "deny");
    await question.getByTestId("permission-deny").click();
    await expect(page.getByText("Denied", { exact: true })).toBeVisible();
    await send(page, "cancel");
    await expect(page.getByTestId("composer-mode")).toHaveCount(0);
    await page.getByTestId("composer-stop").click();
    await expect(page.getByText("The turn was stopped.")).toBeVisible();
    expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
      204,
    );
    await page.reload();
    await expect(page.getByText("Allowed once", { exact: true })).toBeVisible();
    await expect(page.getByText("Denied", { exact: true })).toBeVisible();
    await expect(page.getByTestId("acp-choice-model")).toHaveValue("model-two");
    await page.goto(workspace);
    await expect(
      page.getByTestId("acp-conversation-list").getByRole("link"),
    ).toHaveCount(1);
  });
});

test.describe("Finnish phone", () => {
  test.use({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("@antigravity a Finnish phone can allow once and stop a turn", async ({
    page,
  }) => {
    const workspace = await signIn(page);
    await enable(page);
    await pick(page, workspace);
    await send(page, "approve");
    const question = page.getByTestId("permission-question");
    await expect(question).toContainText("example.txt");
    await expect(question.getByTestId("permission-allow")).toHaveText(
      "Salli kerran",
    );
    const bounds = await question.boundingBox();
    expect(bounds?.x).toBeGreaterThanOrEqual(0);
    expect((bounds?.y ?? 0) + (bounds?.height ?? 0)).toBeLessThanOrEqual(844);
    await question.getByTestId("permission-allow").tap();
    await expect(page.getByText("Allowed once", { exact: true })).toBeVisible();
    await send(page, "cancel");
    await page.getByTestId("composer-stop").tap();
    await expect(page.getByText("Vuoro pysäytettiin.")).toBeVisible();
  });
  test("@antigravity signed out shows the native sign-in step at phone width", async ({
    page,
  }) => {
    const workspace = await signIn(page);
    await enable(page);
    expect((await page.request.get("/fixture/acp-sign-out")).status()).toBe(
      204,
    );
    await pick(page, workspace);
    await expect(page.getByTestId("acp-start-error")).toContainText(
      "agy acp --login",
    );
    await expect(page.getByTestId("acp-start-error")).toContainText(
      "ei ole kirjautunut",
    );
    await expect(page.getByTestId("antigravity-conversation")).toHaveCount(0);
    const dialog = await page
      .getByTestId("new-conversation-model")
      .boundingBox();
    expect(dialog?.x).toBeGreaterThanOrEqual(0);
    expect((dialog?.x ?? 0) + (dialog?.width ?? 0)).toBeLessThanOrEqual(390);
  });
});
