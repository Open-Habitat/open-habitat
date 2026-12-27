import { hostOrigin } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const offerId = "41414141-4444-4444-8444-414141414141";
const browserOffer = {
  id: offerId,
  target: "server-browser",
  prompt: "synthetic-prompt",
};

async function open(page: Page, language: "fi" | "en") {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  for (const data of [{ language }, { experimental: { "agent-show": true } }]) {
    expect(
      (
        await page.request.put("/api/v1/account/preferences", { headers, data })
      ).ok(),
    ).toBe(true);
  }
  expect(
    (
      await page.request.post("/api/v1/pi/models", {
        headers,
        data: {
          provider: "openai-codex",
          model: "gpt-6.1-sol",
          thinking: "high",
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/workspaces");
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const small = (page.viewportSize()?.width ?? 1440) < 400;
  await page
    .getByRole(small ? "region" : "navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
}

for (const language of ["fi", "en"] as const) {
  for (const width of [1440, 390]) {
    test(`a deferred Show remains on the reply (${language}, ${width})`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, language);
      await page.route("**/show-history", async (route) => {
        const body = route.request().postDataJSON();
        await route.fulfill({
          json: {
            schema_version: 1,
            offers: [
              {
                id: offerId,
                target: "attach-file",
                prompt: body.prompts.at(-1),
              },
            ],
          },
        });
      });
      await page.route("**/show-presence", (route) =>
        route.fulfill({ json: { schema_version: 1, offer: null } }),
      );
      const field = page.getByTestId("message-input");
      await field.fill("Where can I attach a file?");
      await page.getByTestId("send").click();
      const show = page.getByTestId("agent-show-button");
      await expect(show).toBeVisible();
      await expect(page.locator(".ah-pin")).toHaveCount(0);
      await show.click();
      await expect(page.locator(".ah-pin")).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath(`show-${language}-${width}.png`),
      });
      await page.reload();
      await expect(show).toBeVisible();
      await expect(page.locator(".ah-pin")).toHaveCount(0);
      await pressHeaderRow(page, "explain");
      await show.hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "B14",
      );
      await page.screenshot({
        path: testInfo.outputPath(`explain-${language}-${width}.png`),
      });
    });
  }
}

test("a fresh active window shows the Browser without starting it or taking control", async ({
  page,
}) => {
  await open(page, "en");
  await page.bringToFront();
  await expect(page.getByTestId("browser-rail-row")).toBeVisible();
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: browserOffer } }),
  );
  const field = page.getByTestId("message-input");
  await field.fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("browser-panel-start")).toBeVisible();
  await expect(page).toHaveURL(/conversation=pi:/);
  expect(
    await (await page.request.get("/fixture/browser?input=1")).json(),
  ).toMatchObject({ running: false, pointer_events: 0, key_events: 0 });
});

test("an automatic Browser preview stays read-only even when the person controls the server browser", async ({
  page,
}) => {
  await open(page, "en");
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  expect(
    (await page.request.post("/api/v1/browser/start", { headers })).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post("/api/v1/browser/control", {
        headers,
        data: { control: "person" },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await expect(page.getByTestId("browser-rail-row")).toBeVisible();
  const field = page.getByTestId("message-input");
  await field.fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeHidden();
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: browserOffer } }),
  );
  await field.click();
  const viewer = page.getByTestId("browser-viewer");
  await expect(viewer).toHaveAttribute("data-phase", "connected");
  await expect(viewer).toHaveAttribute("data-view-only", "true");
  await expect(field).toBeFocused();
  await page.keyboard.type("Keep typing here");
  await expect(field).toHaveValue("Keep typing here");
  expect(
    await (await page.request.get("/fixture/browser?input=1")).json(),
  ).toMatchObject({ running: true, pointer_events: 0, key_events: 0 });
  await viewer.locator("canvas").click();
  await expect(viewer).not.toHaveAttribute("data-view-only", "true");
});

test("a window that left the conversation ignores a late live offer", async ({
  page,
}) => {
  await open(page, "en");
  await page.bringToFront();
  await expect(page.getByTestId("browser-rail-row")).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  let arrive!: () => void;
  const arrived = new Promise<void>((done) => {
    arrive = done;
  });
  let finish!: () => void;
  const finished = new Promise<void>((done) => {
    finish = done;
  });
  await page.route("**/show-presence", async (route) => {
    arrive();
    await held;
    try {
      await route.fulfill({ json: { schema_version: 1, offer: browserOffer } });
    } catch (error) {
      if (!route.request().failure()) throw error;
    } finally {
      finish();
    }
  });
  await page
    .getByTestId("message-input")
    .fill("Show the Browser beside this conversation.");
  await page.getByTestId("send").click();
  await arrived;
  await page.getByTestId("home-link").filter({ visible: true }).click();
  await expect(page).not.toHaveURL(/conversation=pi:/);
  release();
  await finished;
  await expect(page.getByTestId("browser-panel-start")).toHaveCount(0);
});
