import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

test("starting in an explicitly chosen unused workspace makes no usage claim", async ({
  page,
}) => {
  await signIn(page);
  await page.getByTestId("fold-spaces").click();
  const row = page
    .getByTestId(/^workspace-row-/)
    .filter({ hasText: "without-metadata" });
  const id = (await row.getAttribute("data-testid"))?.replace(
    "workspace-row-",
    "",
  );
  expect(id).toBeTruthy();
  await page.getByTestId(`workspace-start-${id}`).click();
  await expect(page.getByTestId("message-input")).toBeVisible();
  await expect(page.locator(".ncp-why")).toBeVisible();
  await expect(
    page.getByText("Käytät tätä eniten", { exact: true }),
  ).toHaveCount(0);
});

test("@new-conversation-plus a failed first quick-choice read still has buttons and recovers", async ({
  page,
}) => {
  await signIn(page);
  const snapshot = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as {
    workspaces: {
      workspace_id: string;
      name: string;
      visibility?: string;
    }[];
  };
  const visible = snapshot.workspaces.filter(
    (w) => w.visibility === "visible" && !w.name.startsWith("."),
  );
  expect(visible.length).toBeGreaterThanOrEqual(3);
  const saved = visible[0];
  const offered = visible[2];

  let reads = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/v1/account/workspace-quick-choices",
    async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      reads++;
      if (reads === 1) {
        await route.fulfill({
          status: 503,
          json: { error: { code: "native_source_unavailable" } },
        });
        return;
      }
      await gate;
      await route.fulfill({
        json: {
          schema_version: 1,
          list: [saved.workspace_id],
          answered: [],
          quick: [saved.workspace_id],
          default: saved.workspace_id,
          offer: offered.workspace_id,
          usage: {
            [saved.workspace_id]: { days_used: 4, last_used_days: 1 },
            [offered.workspace_id]: { days_used: 3, last_used_days: 2 },
          },
        },
      });
    },
  );

  await page.goto("/");
  await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=new$/);
  await expect.poll(() => reads).toBeGreaterThanOrEqual(2);
  // The failed read left the browser's own guess as working buttons and no
  // error line while the repair read is still open.
  await expect(
    page.getByTestId(`place-${visible[0].workspace_id}`),
  ).toBeVisible();
  await expect(page.getByTestId("place-more")).toBeVisible();
  await expect(page.getByTestId("ncp-error")).toHaveCount(0);

  release();
  await expect(page.getByTestId("place-offer")).toBeVisible();
  await expect(page.getByTestId(`place-${saved.workspace_id}`)).toBeVisible();
  await expect(page.getByTestId("place-edit")).toBeVisible();
  await expect(page.getByTestId("ncp-error")).toHaveCount(0);
});
