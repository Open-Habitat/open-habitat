import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import {
  openFold,
  openWorkspacePage,
  openWorkspaceSettings,
  workspaceId,
} from "./workspaces";

// Archiving a workspace is the host's visibility write. The browser shows the
// result at once and lets the next snapshot confirm it; a refused write puts
// the workspace back. Hidden workspaces stay in the page's hidden section.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
});
const listed = (page: Page, id: string) =>
  page.getByTestId(`workspace-row-${id}`);
const hiddenRow = (page: Page, id: string) =>
  page.getByTestId(`hidden-workspace-${id}`);
async function openWorkspace(page: Page, name = "ordinary-dir") {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, name);
  await openWorkspaceSettings(page, name);
  await expect(
    page
      .getByRole("button")
      .and(page.getByTestId(/^workspace-(archive|restore)$/)),
  ).toBeEnabled();
  return workspaceId(page, name);
}
const isWrite = (url: string, method: string) =>
  new URL(url).pathname === "/api/v1/workspaces" && method === "POST";

test("@workspace-archive archive shows at once, is findable and restores from the page", async ({
  page,
}) => {
  const id = await openWorkspace(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue().catch(() => {});
  });
  const written = page.waitForResponse((r) =>
    isWrite(r.url(), r.request().method()),
  );
  try {
    await page
      .getByRole("button")
      .and(page.getByTestId(/^workspace-(archive|restore)$/))
      .click();
    // Before the host has answered, the page's own state already shows it
    // hidden and offers the notice saying nothing was deleted.
    await expect(
      page
        .getByRole("status")
        .filter({ has: page.getByTestId("restore-notice") }),
    ).toBeVisible();
    await page.getByTestId("place-spaces").click();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await openFold(page, "spaces");
    await expect(listed(page, id)).toHaveCount(0);
    await expect(page.getByTestId("hidden-workspaces-toggle")).toBeVisible();
    await page.getByTestId("hidden-workspaces-toggle").click();
    await expect(hiddenRow(page, id)).toBeVisible();
  } finally {
    release();
  }
  expect((await written).ok()).toBe(true);
  await page.unroute("**/api/v1/workspaces");

  // The host keeps it hidden; the hidden section restores it.
  await page.goto("/workspaces");
  await openFold(page, "spaces");
  await expect(listed(page, id)).toHaveCount(0);
  const toggle = page.getByTestId("hidden-workspaces-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  const restored = page.waitForResponse((r) =>
    isWrite(r.url(), r.request().method()),
  );
  await page.getByTestId(`restore-hidden-workspace-${id}`).click();
  await expect(listed(page, id)).toBeVisible();
  expect((await restored).ok()).toBe(true);
  await page.reload();
  await expect(listed(page, id)).toBeVisible();
  await expect(page.getByTestId("hidden-workspaces-toggle")).toHaveCount(0);
});

test("@workspace-archive an interrupted restore puts the hidden row back and says so", async ({
  page,
}) => {
  const id = await openWorkspace(page);
  const written = page.waitForResponse((r) =>
    isWrite(r.url(), r.request().method()),
  );
  await page.getByTestId("workspace-archive").click();
  expect((await written).ok()).toBe(true);
  await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await page.getByTestId("hidden-workspaces-toggle").click();
  await page.route("**/api/v1/workspaces", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.getByTestId(`restore-hidden-workspace-${id}`).click();
  await expect(hiddenRow(page, id).getByRole("alert")).toHaveText(
    "Palautus ei tallentunut. Työtila on yhä piilotettu.",
  );
  await expect(listed(page, id)).toHaveCount(0);

  await page.unroute("**/api/v1/workspaces");
  await page.getByTestId(`restore-hidden-workspace-${id}`).click();
  await expect(listed(page, id)).toBeVisible();
  await expect(hiddenRow(page, id)).toHaveCount(0);
});

test("@workspace-archive a refused archive puts the workspace back and says so", async ({
  page,
}) => {
  const id = await openWorkspace(page);
  await page.route("**/api/v1/workspaces", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ schema_version: 1, error: "workspace_busy" }),
        })
      : route.continue(),
  );
  await page
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  // The header's single hide button names its state by what it does next.
  await expect(
    page.getByRole("button").and(page.getByTestId("workspace-archive")),
  ).toBeEnabled();
  await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await expect(listed(page, id)).toBeVisible();
  await expect(page.getByTestId("hidden-workspaces-toggle")).toHaveCount(0);
});

test("@workspace-archive the host's later answer wins over the overlay", async ({
  page,
}) => {
  const id = await openWorkspace(page);
  // Between this tab's archive and its next read, another tab restores the
  // workspace. The overlay must yield to that read, not keep it hidden.
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const reply = await route.fetch();
    const { csrf } = await (await page.request.get("/auth/session")).json();
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const ws = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "ordinary-dir",
    );
    const other = await page.request.post("/api/v1/workspaces", {
      headers: {
        "X-Agent-Host-CSRF": csrf,
        Origin: new URL(page.url()).origin,
      },
      data: {
        action: "visibility",
        workspace_id: ws.workspace_id,
        observation_token: ws.observation_token,
        hidden: false,
      },
    });
    expect(other.ok()).toBe(true);
    await route.fulfill({ response: reply });
  });
  await page
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await expect(listed(page, id)).toBeVisible();
  await expect(page.getByTestId("hidden-workspaces-toggle")).toHaveCount(0);
});

test("@workspace-archive the hidden section toggles on every click and by keyboard", async ({
  page,
}) => {
  const id = await openWorkspace(page);
  const written = page.waitForResponse((r) =>
    isWrite(r.url(), r.request().method()),
  );
  await page
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  expect((await written).ok()).toBe(true);
  await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await expect(listed(page, id)).toHaveCount(0);
  const toggle = page.getByTestId("hidden-workspaces-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(hiddenRow(page, id)).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(hiddenRow(page, id)).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(hiddenRow(page, id)).toHaveCount(0);
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(hiddenRow(page, id)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});
