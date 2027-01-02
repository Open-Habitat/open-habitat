import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { expect, test } from "./lab-host";
import { openWorkspaceGoals, openWorkspacePage } from "./workspaces";

// A conversation started from a start-page goal is named after the goal,
// and the person can name any conversation by hand from its header and from
// the rail (Jari 30.10.2026). The name is Pi's own session name, so it
// survives a reload, and no background write replaces it.
test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
}

async function startFromGoal(page: Page, phone = false) {
  if (phone) await page.getByTestId("navigation-open").click();
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceGoals(page, "aurinkokello");
  const goal = page.getByTestId("landing").getByTestId("starting-goal").first();
  // The goal's authored title is repository content, shown unchanged.
  const goalTitle = (await goal.locator("strong").textContent()) ?? "";
  expect(goalTitle).not.toBe("");
  await goal.click();
  await expect(page).toHaveURL(/\?conversation=pi:/);
  const agent = new URL(page.url()).searchParams.get("conversation") ?? "";
  return { goalTitle, agent };
}

async function sendAndSettle(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByText(/Selvä\. Kysyit/).first()).toBeVisible({
    timeout: 20000,
  });
}

async function captureState(page: Page, name: string) {
  const directory = process.env.OH_RENAME_CAPTURE_DIR;
  if (directory)
    await snapshot(page, join(directory, name), {
      labOrigin: new URL(page.url()).origin,
    });
}

for (const width of [1440, 390]) {
  test(`@lab @a11y rename states in the header and rail at ${width}px`, async ({
    page,
  }) => {
    const phone = width === 390;
    await page.setViewportSize({ width, height: 900 });
    const openRail = async () => {
      if (phone) await page.getByTestId("navigation-open").click();
    };
    const closeRail = async () => {
      if (phone)
        await page
          .getByTestId("close-navigation")
          .and(page.locator(".ah-mobile-close"))
          .click();
    };
    const capture = (state: string) => captureState(page, `${width}-${state}`);
    // Wire seam: a finished conversation is not in Käynnissä
    // (rail-running-after-done), so each one here has a worker waiting at its
    // own prompt, which keeps its row in sight without a host write.
    await page.route("**/api/v1/snapshot", async (route) => {
      try {
        const response = await route.fetch();
        const body = await response.json();
        for (const a of body.agents) a.spinoffs_idle = 1;
        await route.fulfill({ response, json: body });
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await signIn(page);
    const { goalTitle, agent } = await startFromGoal(page, phone);
    const header = page.getByTestId("conversation-title");
    const title = header.getByTestId("workspace-title");
    const rename = header.getByTestId("conversation-rename");
    // Named before the first message, while Pi has no session file yet.
    await expect(title).toHaveText(goalTitle);
    await sendAndSettle(page, "Kartta ei lataudu");
    await page.reload();
    // Now Pi's own session file carries it, and the name did not change.
    await expect(title).toHaveText(goalTitle);

    // The header's title is its own rename control.
    await rename.click();
    const field = header.getByTestId("conversation-name-field");
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(goalTitle);
    const audit = await new AxeBuilder({ page })
      .include(".ah-agent-header")
      .analyze();
    expect(audit.violations).toEqual([]);
    let releaseRename!: () => void;
    const renameHeld = new Promise<void>((resolve) => {
      releaseRename = resolve;
    });
    await page.route("**/api/v1/conversations/*/name", async (route) => {
      await renameHeld;
      await route.continue();
    });
    await field.fill("Oma nimi");
    await field.press("Enter");
    await expect(field).toHaveCount(0);
    await expect(
      phone ? rename : page.getByTestId("message-input"),
    ).toBeFocused();
    await expect(title.locator('[data-name-phase="pending"]')).toHaveText(
      "Oma nimi",
    );
    await expect(header.getByTestId("name-wait")).toHaveCount(0);
    // The request does not go to the host until both views show the clock.
    await expect(header.getByTestId("name-wait")).toBeVisible();
    await capture("slow-header");
    const row = page.getByTestId(`agent-item-${agent}`);
    await openRail();
    await expect(row.getByRole("link", { name: "Oma nimi" })).toBeVisible();
    await expect(row).toHaveAttribute("data-name-phase", "slow");
    await expect(row.getByTestId("name-wait")).toBeVisible();
    await capture("slow-rail");
    const hostWhileHeld = await (
      await page.request.get("/api/v1/snapshot")
    ).json();
    expect(
      hostWhileHeld.agents.find(
        (item: { agent_id: string }) => item.agent_id === agent,
      )?.title.display,
    ).toBe(goalTitle);
    const confirmation = page.waitForResponse(
      (response) =>
        response.url().endsWith("/name") &&
        response.request().method() === "POST",
    );
    releaseRename();
    expect((await confirmation).ok()).toBe(true);
    await expect(row).not.toHaveAttribute("data-name-phase");
    await closeRail();
    await expect(title).toHaveText("Oma nimi");
    await expect(header.getByTestId("name-wait")).toHaveCount(0);
    await page.unroute("**/api/v1/conversations/*/name");

    // Escape keeps the name.
    await page.getByTestId("conversation-rename").click();
    await field.fill("Ei tätä");
    await field.press("Escape");
    await expect(field).toHaveCount(0);
    await expect(title).toHaveText("Oma nimi");

    // From the rail, in place of the row's title.
    await openRail();
    await row.hover();
    await row.getByTestId("rail-rename-conversation").click();
    const railField = row.getByTestId("conversation-name-field");
    await expect(railField).toBeFocused();
    await railField.fill("Rivistä annettu");
    const railConfirmation = page.waitForResponse(
      (response) =>
        response.url().endsWith("/name") &&
        response.request().method() === "POST",
    );
    await railField.press("Enter");
    await expect(
      row.getByRole("link", { name: "Rivistä annettu" }),
    ).toBeFocused();
    expect((await railConfirmation).ok()).toBe(true);
    await closeRail();
    await expect(title).toHaveText("Rivistä annettu");
    // Renaming from the rail does not leave the conversation.
    expect(new URL(page.url()).searchParams.get("conversation")).toBe(agent);

    await page.reload();
    await expect(title).toHaveText("Rivistä annettu");

    // Both a pre-write refusal and a native failure inside a 200 reply are
    // definitive. Neither reaches the synthetic host's real write endpoint.
    for (const hostReply of [
      {
        status: 409,
        json: { error: { code: "writer_conflict" } },
        reason: /toinen Pi/,
      },
      {
        status: 200,
        json: {
          schema_version: 1,
          state: "failed",
          reason: "name_write_failed",
        },
        reason: /ei voitu tallentaa/,
      },
    ]) {
      await page.route("**/api/v1/conversations/*/name", (route) =>
        route.fulfill({ status: hostReply.status, json: hostReply.json }),
      );
      await rename.click();
      await field.fill("Hylätty nimi");
      await field.press("Enter");
      const rejectedTitle = title.locator('[data-name-phase="rejected"]');
      await expect(rejectedTitle).toHaveText("Hylätty nimi");
      await expect(rejectedTitle).toHaveCSS("text-decoration-style", "dashed");
      await expect(
        phone ? rename : page.getByTestId("message-input"),
      ).toBeFocused();
      await openRail();
      await expect(
        row.getByRole("link", { name: "Hylätty nimi" }),
      ).toBeVisible();
      await expect(row).toHaveAttribute("data-name-phase", "rejected");
      await expect(row.getByTestId("name-refusal")).toBeVisible();
      await closeRail();
      await header.getByTestId("name-refusal").click();
      const dialog = page.getByTestId("name-refusal-dialog");
      await expect(dialog).toContainText(hostReply.reason);
      if (hostReply.status === 409) {
        await capture("refusal");
        const retry = page.waitForRequest(
          (request) =>
            request.url().endsWith("/name") && request.method() === "POST",
        );
        await dialog.getByTestId("name-retry").click();
        expect((await retry).postDataJSON().name).toBe("Hylätty nimi");
        await expect(rejectedTitle).toHaveText("Hylätty nimi");
        await header.getByTestId("name-refusal").click();
      }
      await dialog.getByTestId("name-edit").click();
      await expect(field).toHaveValue("Hylätty nimi");
      await expect(field).toBeFocused();
      await field.press("Escape");
      await header.getByTestId("name-refusal").click();
      await dialog.getByTestId("name-dismiss").click();
      await expect(title).toHaveText("Rivistä annettu");
      await page.unroute("**/api/v1/conversations/*/name");
    }

    let releaseUndo!: () => void;
    const hold = new Promise<void>((resolve) => {
      releaseUndo = resolve;
    });
    const writes: string[] = [];
    await page.route("**/api/v1/conversations/*/name", async (route) => {
      writes.push(route.request().postDataJSON().name);
      if (writes.length === 1) await hold;
      await route.continue();
    });
    await rename.click();
    await field.fill("Vaihda takaisin");
    await field.press("Enter");
    await expect(title).toHaveText("Vaihda takaisin");
    await header.getByTestId("name-undo").click();
    await expect(title).toHaveText("Rivistä annettu");
    expect(writes).toEqual(["Vaihda takaisin"]);
    const restored = page.waitForResponse(
      (response) =>
        response.url().endsWith("/name") &&
        response.request().postDataJSON()?.name === "Rivistä annettu",
    );
    releaseUndo();
    expect((await restored).ok()).toBe(true);
    await expect(title.locator("[data-name-phase]")).toHaveCount(0);
    await page.reload();
    await expect(title).toHaveText("Rivistä annettu");
  });
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`rename explanation at ${width}px in ${locale}`, () => {
      test.use({ viewport: { width, height: 900 }, locale });
      test("@lab explains the warning and blocks Retry while exploring", async ({
        page,
      }) => {
        await signIn(page);
        await startFromGoal(page, width === 390);
        let writes = 0;
        await page.route("**/api/v1/conversations/*/name", (route) => {
          writes++;
          return route.fulfill({
            status: 409,
            json: { error: { code: "writer_conflict" } },
          });
        });
        const header = page.getByTestId("conversation-title");
        await header.getByTestId("conversation-rename").click();
        const field = header.getByTestId("conversation-name-field");
        await field.fill("Example draft");
        await field.press("Enter");
        const warning = header.getByTestId("name-refusal");
        await expect(warning).toBeVisible();
        await pressHeaderRow(page, "explain");
        // In a narrow view the opening state card has no free place: it covers
        // the header or the composer, depending on the length of its text. Its
        // own row moves on to the message field wherever the card lies.
        await page.getByTestId("explain-can-V01").click();
        await expect(page.getByTestId("explain-state-card")).toHaveCount(0);
        await warning.hover();
        const card = page.getByTestId("explain-card");
        await expect(card).toHaveAttribute("data-card", "Y36");
        await expect(card).toContainText(
          locale === "fi-FI"
            ? "Nimeä ei vahvistettu"
            : "The name wasn’t confirmed",
        );
        await captureState(page, `${width}-${locale}-explain`);
        await warning.click();
        const retry = page.getByTestId("name-retry");
        await retry.hover();
        await expect(card).toHaveAttribute("data-card", "Y37");
        await retry.click();
        await expect(page.locator(".ah-explain-toast")).toBeVisible();
        expect(writes).toBe(1);
      });
    });
  }
}

test("@lab a phone renames from the header menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const { goalTitle } = await startFromGoal(page, true);
  const title = page.getByTestId("workspace-title");
  await expect(title).toHaveText(goalTitle);
  await page.getByTestId("conversation-menu").click();
  await page.getByRole("menuitem").and(page.getByTestId("menu-rename")).click();
  const field = page.getByTestId("conversation-name-field");
  await expect(field).toBeFocused();
  await field.fill("Puhelimella");
  await field.press("Enter");
  await expect(title).toHaveText("Puhelimella");
  // The header stays within the phone's width while it shows the name.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("@lab a conversation just started is named before a snapshot lists it", async ({
  page,
}) => {
  // Jari 11.11.2026: naming a new conversation failed in the browser, with
  // no request to the host, while the snapshot that lists it was on its way.
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await openWorkspacePage(page, "aurinkokello");
  const start = page.getByTestId(/^(new-conversation|conversation-start)$/);
  await expect(start).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/snapshot", async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await start.click();
  await page
    .getByTestId("message-input")
    .fill("Start before discovery finishes.");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/\?conversation=pi:/);
  const agent = new URL(page.url()).searchParams.get("conversation") ?? "";
  const named = page.waitForResponse(
    (r) => r.url().includes("/name") && r.request().method() === "POST",
  );
  await page.getByTestId("conversation-rename").click();
  const field = page.getByTestId("conversation-name-field");
  await field.fill("Pääluuppi");
  await field.press("Enter");
  expect((await named).ok()).toBe(true);
  await expect(field).toHaveCount(0);
  await expect(page.getByTestId("conversation-name-problem")).toHaveCount(0);
  const title = page.getByTestId("workspace-title");
  await expect(title).toHaveText("Pääluuppi");
  release();
  await page.unroute("**/api/v1/snapshot");
  await page.reload();
  expect(new URL(page.url()).searchParams.get("conversation")).toBe(agent);
  await expect(title).toHaveText("Pääluuppi");
});
