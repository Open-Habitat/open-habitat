import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./lab-host";

// Workspace deletion and the Trash from the UI (ADR 0019, direction
// Tallennustila) through the real gateway, CSRF check and daemon handler on a
// synthetic home: the /proc scan, the Trash and the fetch before an outright
// deletion are the production code paths.

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByRole("navigation").first()).toBeVisible();
}

async function openSettings(page: Page, id: string) {
  const fold = page.getByTestId(`fold-own:${id}:settings`);
  if ((await fold.getAttribute("aria-expanded")) !== "true") await fold.click();
}

async function openWorkspace(page: Page, name: string) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === name,
  );
  expect(workspace, name).toBeDefined();
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await openSettings(page, workspace.workspace_id as string);
  return workspace.workspace_id as string;
}

const dialog = (page: Page) => page.getByRole("dialog");
async function accessible(page: Page) {
  // react-aria's live announcer keeps a role=img node whose label points at
  // a dialog heading for a few seconds after the dialog closed.
  const result = await new AxeBuilder({ page })
    .exclude("[data-live-announcer]")
    .analyze();
  expect(
    result.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    ),
  ).toEqual([]);
}
const trashStatus = (page: Page) =>
  page.getByRole("region").and(page.getByTestId("trash")).getByRole("status");
const trashRow = (page: Page, name: string) =>
  page.getByRole("listitem").and(page.getByTestId(`trash-row-${name}`));

test("@workspace-trash delete, undo, restore, purge and empty from the UI", async ({
  page,
}) => {
  await signIn(page);
  // An installed Taskfleet that answers with no runs; one that cannot be
  // read blocks every Git workspace, as the ADR requires.
  expect(
    (await page.request.get("/fixture/taskfleet?status=empty")).status(),
  ).toBe(204);

  // A directory has nowhere else that holds it: it goes to the Trash, and
  // the notice undoes the move.
  const id = await openWorkspace(page, "muistiinpanot");
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await expect(dialog(page).getByRole("heading")).toBeVisible();
  await expect(dialog(page)).toBeVisible();
  await expect(
    dialog(page).getByRole("button").and(page.getByTestId("purge-workspace")),
  ).toHaveCount(0);
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("trash-workspace"))
    .click();
  const notice = page.getByTestId("archive-notice");
  await expect(notice).toBeVisible();
  await expect(page).toHaveURL(/\/workspaces$/);
  await notice
    .getByRole("button")
    .and(page.getByTestId("restore-notice"))
    .click();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await openSettings(page, id);

  // Moved again, the notice leads to the Trash in Tallennustila.
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("trash-workspace"))
    .click();
  await notice.getByRole("button").and(page.getByTestId("notice-link")).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(trashRow(page, "muistiinpanot")).toBeVisible();
  // The storage breakdown (graduated) shows the use, with the Trash's share
  // as its own row that leads down to the Trash.
  const breakdown = page.getByTestId("storage-breakdown");
  await expect(
    breakdown.getByRole("img").and(page.getByTestId("usage-bar")),
  ).toBeVisible();
  await expect(
    breakdown.getByRole("button").and(page.getByTestId("trash-below")),
  ).toBeVisible();
  await trashRow(page, "muistiinpanot")
    .getByRole("button")
    .and(page.getByTestId("restore-trash"))
    .click();
  await expect(trashRow(page, "muistiinpanot")).toHaveCount(0);
  await expect(page.getByTestId("trash-empty")).toBeVisible();

  // A real process inside blocks, names itself and moves nothing.
  expect(
    (
      await page.request.get("/fixture/busy-process?name=reseptikirja")
    ).status(),
  ).toBe(204);
  await openWorkspace(page, "reseptikirja");
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await expect(dialog(page).getByRole("heading")).toBeVisible();
  await expect(dialog(page)).toContainText("sleep");
  await accessible(page);
  await expect(
    dialog(page).getByRole("button").and(page.getByTestId("trash-workspace")),
  ).toHaveCount(0);
  await page.request.get("/fixture/busy-process?name=reseptikirja&stop=1");
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("recheck"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("trash-workspace"))
    .click();
  await expect(notice).toContainText("reseptikirja");

  // A clean, fully pushed clone is deleted outright after a fetch; there is
  // no Trash alternative, and its ignored files are named.
  expect(
    (
      await page.request.get("/fixture/pushed-clone?name=kokeilu-wasm")
    ).status(),
  ).toBe(204);
  await page.reload();
  await openWorkspace(page, "kokeilu-wasm");
  expect(
    (await page.request.get("/fixture/taskfleet?status=none")).status(),
  ).toBe(204);
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await expect(dialog(page).getByRole("heading")).toBeVisible();
  const guard = dialog(page).locator("[data-service-status=waiting]");
  await expect(guard).toContainText("Taskfleetin ajoja ei voitu lukea.");
  expect((await guard.boundingBox())?.width).toBeGreaterThan(200);
  await expect(dialog(page).getByTestId("purge-workspace")).toHaveCount(0);
  expect(
    (await page.request.get("/fixture/taskfleet?status=empty")).status(),
  ).toBe(204);
  await dialog(page).getByTestId("recheck").click();
  await expect(guard).toHaveCount(0);
  await expect(dialog(page)).toContainText(".env");
  await expect(
    dialog(page).getByRole("button").and(page.getByTestId("trash-workspace")),
  ).toHaveCount(0);
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("purge-workspace"))
    .click();
  await expect(notice).toBeVisible();

  // Permanent deletion needs only two clicks; emptying removes the rest.
  await openWorkspace(page, "muistiinpanot");
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("trash-workspace"))
    .click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await page.goto("/settings/storage");
  await trashRow(page, "muistiinpanot")
    .getByRole("button")
    .and(page.getByTestId("purge-trash"))
    .click();
  const purge = dialog(page)
    .getByRole("button")
    .and(page.getByTestId("purge-workspace"));
  await expect(purge).toBeEnabled();
  await expect(dialog(page).getByRole("textbox")).toHaveCount(0);
  await purge.click();
  await expect(trashRow(page, "muistiinpanot")).toHaveCount(0);
  await expect(trashRow(page, "reseptikirja")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await accessible(page);
  await page
    .getByRole("button")
    .and(page.getByTestId("open-empty-trash"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("empty-trash"))
    .click();
  await expect(trashStatus(page)).toBeVisible();
  await expect(page.getByTestId("trash-empty")).toBeVisible();

  // The gateway's write check still applies to every deletion action.
  const forged = await page.evaluate(async () => {
    const r = await fetch("/api/v1/workspaces", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trash_list" }),
    });
    return r.status;
  });
  expect(forged).toBe(403);
});

test("@workspace-trash at a full quota the conversation leads to the Trash, which empties without the agent", async ({
  page,
}) => {
  await signIn(page);
  expect(
    (await page.request.get("/fixture/taskfleet?status=empty")).status(),
  ).toBe(204);
  // Something in the Trash, moved while there was still room.
  await openWorkspace(page, "muistiinpanot");
  await page
    .getByRole("button")
    .and(page.getByTestId("delete-workspace"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("trash-workspace"))
    .click();
  await expect(page.getByTestId("archive-notice")).toBeVisible();
  // Then the quota fills: the agent cannot save a conversation, so the
  // conversation says where the person frees space themselves.
  await page.route("**/api/v1/account/storage", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        usage_bytes: 100 * 1024 ** 2,
        limit_bytes: 100 * 1024 ** 2,
      },
    }),
  );
  await openWorkspace(page, "reseptikirja");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page
    .getByTestId("storage-full-notice")
    .getByRole("button")
    .and(page.getByTestId("storage-full-open"))
    .click();
  await expect(page).toHaveURL(/settings\/storage/);
  await expect(trashRow(page, "muistiinpanot")).toBeVisible();
  await accessible(page);
  await page
    .getByRole("button")
    .and(page.getByTestId("open-empty-trash"))
    .click();
  await dialog(page)
    .getByRole("button")
    .and(page.getByTestId("empty-trash"))
    .click();
  await expect(page.getByTestId("trash-empty")).toBeVisible();
});
