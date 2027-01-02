import { expect, type Page } from "@playwright/test";
import { experimentLanded } from "./experiment-catalog";
import { createHostTest } from "./worker-host";
import { openWorkspaceSettings } from "./workspaces";

const test = createHostTest(true);

async function signIn(page: Page, code: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator(`a[href*="code=${code}"]`).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  // Older fixture builds still require the account preference for sharing.
  if (experimentLanded("multiplayer")) {
    const session = await (await page.request.get("/auth/session")).json();
    const response = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { experimental: { multiplayer: true } },
    });
    expect(response.ok()).toBe(true);
  }
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
}

test("a hard crash leaves a participant's message for its writer to send once", async ({
  page: owner,
  browser,
  hostProcess,
}) => {
  test.setTimeout(120_000);
  await signIn(owner, "42");
  const snapshot = await (await owner.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "muistiinpanot",
  );
  if (!workspace) throw new Error("Lab notes workspace not found");
  await owner.goto(`/workspaces/${workspace.workspace_id}`);
  await openWorkspaceSettings(owner);
  await owner.getByTestId("start-multiplayer").click({ timeout: 20_000 });
  await owner.getByTestId("invite-dialog-close").click();
  await send(owner, "Start the shared notebook.");
  await expect(owner).toHaveURL(/conversation=pi:|\/agents\/pi:/, {
    timeout: 20_000,
  });
  await expect(owner.getByTestId("people-band")).toBeVisible({
    timeout: 20_000,
  });
  await expect(owner.locator(".ah-turn-reply").last()).toBeVisible();
  const ownerURL = owner.url();

  const context = await browser.newContext({
    baseURL: new URL(ownerURL).origin,
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
  });
  try {
    const writer = await context.newPage();
    await signIn(writer, "43");
    await owner.getByTestId("people-invite").click();
    await owner
      .getByTestId("invite-person")
      .filter({ hasText: "Bob Example" })
      .getByTestId("invite-person-add")
      .click();
    await owner.getByTestId("invite-dialog-close").click();
    await writer.reload();
    await writer.getByTestId("shared-with-you-item").click();
    await writer.getByTestId("shared-join").click();
    await expect(
      owner.locator('[data-testid="habitat-line"][data-event="joined"]'),
    ).toBeVisible();
    const writerURL = writer.url();

    expect(
      (
        await owner.request.get("/fixture/scenario?value=pi-visual-hold")
      ).status(),
    ).toBe(204);
    await send(owner, "Keep the notebook open.");
    await expect(writer.getByTestId("shared-stop")).toBeVisible({
      timeout: 8000,
    });
    const words = "Add a sketch of a moon garden.";
    const toEdit = "Try a blue pencil.";
    const toRemove = "Use the old cover.";
    const row = (page: Page, text = words) =>
      page.getByTestId("shared-held").filter({ hasText: text });
    for (const text of [words, toEdit, toRemove]) {
      await send(writer, text);
      await expect(row(writer, text)).toHaveAttribute("data-state", "held");
    }
    await expect(row(writer)).toHaveAttribute("data-state", "held");
    await expect(row(owner)).toHaveAttribute("data-state", "held");
    const id = await row(writer).getAttribute("data-message-id");
    if (!id) throw new Error("Held message has no ID");

    // Lab gateway and daemons share a process. SIGKILL it without any stop
    // hooks, then open both views against a new process with the same files.
    await hostProcess.hardRestart();
    expect(
      (await owner.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
    await Promise.all([owner.goto(ownerURL), writer.goto(writerURL)]);
    for (const page of [owner, writer]) {
      await expect(row(page)).toHaveAttribute("data-state", "undelivered", {
        timeout: 30_000,
      });
      await expect(row(page)).toContainText("Ei toimitettu");
    }
    await expect(row(owner).getByRole("button")).toHaveCount(0);
    for (const action of ["send", "edit", "remove"])
      await expect(
        row(writer).getByTestId(`shared-undelivered-${action}`),
      ).toBeVisible();

    await row(writer, toEdit).getByTestId("shared-undelivered-edit").click();
    await expect(writer.getByTestId("message-input")).toHaveValue(toEdit);
    await expect(row(owner, toEdit)).toHaveCount(0);
    await row(writer, toRemove)
      .getByTestId("shared-undelivered-remove")
      .click();
    await expect(row(owner, toRemove)).toHaveCount(0);
    await expect(writer.getByTestId("message-input")).toHaveValue(toEdit);

    const written = (page: Page) =>
      page.getByTestId("participant-message").filter({ hasText: words });
    await send(owner, "Now open a fresh notebook.");
    await expect(writer.getByTestId("shared-feed")).toContainText(
      "Now open a fresh notebook.",
      { timeout: 20_000 },
    );
    await expect(writer.getByTestId("shared-stop")).toHaveCount(0);
    await expect(row(writer)).toHaveAttribute("data-state", "undelivered");
    await expect(written(owner)).toHaveCount(0);

    const second = await context.newPage();
    await second.goto(writerURL);
    await expect(row(second)).toHaveAttribute("data-state", "undelivered");
    // Both presses leave their windows before either sees the updated row.
    // Drop the reply to the winning press as well.
    let arrived = 0;
    let go!: () => void;
    const together = new Promise<void>((resolve) => {
      go = resolve;
    });
    const statuses: number[] = [];
    await context.route("**/api/v1/shared/*/resend", async (route) => {
      expect(route.request().postDataJSON()).toEqual({ message_id: id });
      if (++arrived === 2) go();
      await together;
      const response = await route.fetch();
      statuses.push(response.status());
      if (response.ok()) await route.abort();
      else await route.fulfill({ response });
    });
    await Promise.all(
      [writer, second].map((page) =>
        row(page).getByTestId("shared-undelivered-send").click(),
      ),
    );
    await expect.poll(() => [...statuses].sort()).toEqual([200, 409]);
    for (const page of [owner, writer, second]) {
      await expect(row(page)).toHaveCount(0);
      await expect(written(page)).toHaveCount(1);
      await expect(written(page)).toHaveAttribute("data-message-id", id);
    }
  } finally {
    await context.unrouteAll({ behavior: "ignoreErrors" });
    await context.close();
  }
});
