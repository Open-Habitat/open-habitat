import AxeBuilder from "@axe-core/playwright";
import { request as apiRequest, type Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

// The web search key in protected storage
// (contracts/v1/web-search-protected.schema.json): the real gateway route and
// the person's real daemon, which writes the sentinel into the home key
// file, with test/browser-host/web_search_protected.go standing in for the
// companion. Same-UID synthetic evidence: it proves the routes, the
// contract and the page, not the companion's UID isolation or its proxy.
const test = createHostTest(false, { BROWSER_HOST_EGRESS_COMPANION: "1" });
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

const ownKey = "BSAown00000000000000000000Ab12";
const protectedKey = "BSAprotected0000000000000Pq34";

async function signIn(page: Page, experiment: boolean) {
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf as string,
  };
  if (experiment)
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers,
          data: { experimental: { "web-search-protected": true } },
        })
      ).ok(),
    ).toBe(true);
  return headers;
}

const homeKey = async (page: Page) =>
  (await (await page.request.get("/api/v1/web-search/key")).json()) as {
    source: string | null;
    suffix: string | null;
    present: boolean;
  };

const companion = async (page: Page) =>
  (await (await page.request.get("/fixture/web-search-protected")).json()) as {
    held: boolean;
    writes: number;
  };

test("a key moves into protected storage write-only, and the home keeps only the sentinel", async ({
  page,
}) => {
  const headers = await signIn(page, true);
  expect(
    (
      await page.request.post("/api/v1/web-search/key", {
        headers,
        data: { backend: "brave", key: ownKey },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/settings/agent-data");
  const section = page.getByTestId("search-protected");
  await expect(section).toHaveAttribute("data-state", "absent");
  await expect(page.getByTestId("search-protected-not-yet")).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include("[data-testid=search-protected]")
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByTestId("search-protected-store").click();
  const dialog = page.getByTestId("search-protected-dialog");
  await expect(dialog.getByTestId("search-protected-replaces")).toBeVisible();
  await expect(dialog.getByTestId("search-protected-input")).toHaveValue("");
  await dialog.getByTestId("search-protected-input").fill(protectedKey);
  await dialog.getByTestId("search-protected-save").click();
  await expect(dialog).toHaveCount(0);
  await expect(section).toHaveAttribute("data-state", "ready");
  expect(await companion(page)).toEqual({ held: true, writes: 1 });
  // The home file holds the sentinel: no suffix, no own key, no buttons
  // that would bring a key back into the home.
  const home = await homeKey(page);
  expect(home.source).toBe("protected");
  expect(home.suffix).toBeNull();
  const card = page.getByTestId("search-key");
  await expect(card).toHaveAttribute("data-source", "protected");
  await expect(card.getByTestId("search-key-replace")).toHaveCount(0);
  await expect(card.getByTestId("search-key-remove")).toHaveCount(0);
  expect(
    (
      await page.request.post("/api/v1/web-search/key", {
        headers,
        data: { backend: "brave", key: ownKey },
      })
    ).status(),
  ).toBe(409);
  // Nothing on the page or in any reply shows the key back.
  await page.reload();
  await expect(section).toHaveAttribute("data-state", "ready");
  expect(await page.content()).not.toContain(protectedKey);
  expect(await page.content()).not.toContain("Pq34");
  // Disconnect lets the companion drop the key, then the sentinel goes.
  await page.getByTestId("search-protected-remove").click();
  await expect(section).toHaveAttribute("data-state", "absent");
  expect((await companion(page)).held).toBe(false);
  expect((await homeKey(page)).present).toBe(false);
  await expect(page.getByTestId("search-tile-brave")).toBeVisible();
});

test("a failed companion write leaves only the placeholder, which can be removed", async ({
  page,
}) => {
  const headers = await signIn(page, true);
  expect(
    (
      await page.request.post("/api/v1/web-search/key", {
        headers,
        data: { backend: "brave", key: ownKey },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/settings/agent-data");
  const section = page.getByTestId("search-protected");
  await expect(section).toHaveAttribute("data-state", "absent");
  await page.request.get("/fixture/web-search-protected?step=down");
  await page.getByTestId("search-protected-store").click();
  const dialog = page.getByTestId("search-protected-dialog");
  await dialog.getByTestId("search-protected-input").fill(protectedKey);
  await dialog.getByTestId("search-protected-save").click();
  await expect(dialog.getByTestId("search-protected-failed")).toContainText(
    "Suojattu säilö ei vastannut",
  );
  // The home was protected before the companion was asked, and stays so.
  expect((await homeKey(page)).source).toBe("protected");
  await page.request.get("/fixture/web-search-protected?step=up");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByTestId("search-protected-state")).toContainText(
    "paikkamerkki",
  );
  await page.getByTestId("search-protected-remove").click();
  await expect(page.getByTestId("search-tile-brave")).toBeVisible();
  expect((await homeKey(page)).present).toBe(false);
});

test("a CLI key write runs once after its code is confirmed, without showing the key", async ({
  page,
}) => {
  await signIn(page, true);
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("search-protected")).toHaveAttribute(
    "data-state",
    "absent",
  );
  const cli = await apiRequest.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  const begun = await cli.post("/api/v1/cli/microsoft/begin", {
    data: { operation: "web-search-key", key: protectedKey },
  });
  expect(begun.status()).toBe(200);
  const { transaction, code } = await begun.json();
  await page.getByTestId("search-protected-cli").click();
  const dialog = page.getByTestId("microsoft-cli-dialog");
  await dialog.getByTestId("microsoft-cli-code").fill(code);
  await dialog.getByTestId("microsoft-cli-next").click();
  await expect(dialog.getByTestId("microsoft-cli-request")).toHaveAttribute(
    "data-operation",
    "web-search-key",
  );
  await expect(dialog).not.toContainText(protectedKey);
  expect(await companion(page)).toEqual({ held: false, writes: 0 });
  await dialog.getByTestId("microsoft-cli-confirm").click();
  await expect(dialog.getByTestId("microsoft-cli-result")).toBeVisible();
  await dialog.getByTestId("microsoft-cli-close").click();
  await expect(page.getByTestId("search-protected")).toHaveAttribute(
    "data-state",
    "ready",
  );
  const run = await (
    await cli.post("/api/v1/cli/microsoft/run", {
      data: { transaction, action: "poll" },
    })
  ).json();
  expect(run).toMatchObject({
    state: "done",
    operation: "web-search-key",
    protected_state: "ready",
  });
  expect(JSON.stringify(run)).not.toContain(protectedKey);
  expect(await companion(page)).toEqual({ held: true, writes: 1 });
  expect((await homeKey(page)).source).toBe("protected");
  await cli.dispose();
});

test("without the experiment and a protected key the section stays away", async ({
  page,
}) => {
  await signIn(page, false);
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
  await expect(page.getByTestId("search-tile-brave")).toBeVisible();
  await expect(page.getByTestId("search-protected")).toHaveCount(0);
});
