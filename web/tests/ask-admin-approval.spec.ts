import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

// Asetukset › Tiedot agenteille: handing a Microsoft administrator's
// approval to an agent from the sign-in dialog, and showing the ready message
// in the dialog. Against the synthetic host's real gateway and daemon; the
// Microsoft stand-in uses the same approval facts as the agent's command.
const captures = process.env.OH_ASK_ADMIN_CAPTURE;

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

const own = "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
const fullClient = "5b7e0d3a-91c2-4f68-a4d1-2c9e8f60b7a3";
const draftsClient = "7c2e5b1a-0d94-4f3b-8a61-3e9f2c7d0003";
const readClient = "7c2e5b1a-0d94-4f3b-8a61-3e9f2c7d0004";

const apps = async (page: Page, query: string) =>
  expect(
    (await page.request.get(`/fixture/integration-apps?${query}`)).status(),
  ).toBe(204);
const integrations = async (page: Page, query: string) =>
  expect(
    (await page.request.get(`/fixture/integrations?${query}`)).status(),
  ).toBe(204);

async function signIn(page: Page) {
  await page.goto("/settings");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await page.goto("/settings/agent-data");
  await expect(
    page.getByRole("heading").and(page.getByTestId("settings-section-tiedot")),
  ).toBeVisible();
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
}

async function startMicrosoft(page: Page, level?: string) {
  const tile = page.getByTestId("integration-tile-microsoft");
  await tile.getByTestId("integration-connect-open").click();
  const dialog = page.getByTestId("integration-dialog");
  await expect(dialog).toBeVisible();
  if (level) await dialog.getByTestId(`integration-level-${level}`).click();
  await dialog.getByTestId("integration-continue").click();
  return dialog;
}

async function openMicrosoft(page: Page, level?: string) {
  const dialog = await startMicrosoft(page, level);
  await expect(dialog.getByTestId("integration-device-code")).toBeVisible();
  return dialog;
}

async function shot(page: Page, name: string, width: number, theme: string) {
  if (!captures || theme === "contrast") return;
  mkdirSync(captures, { recursive: true });
  await page.screenshot({
    path: `${captures}/${name}-${width}-${theme}.png`,
    animations: "disabled",
  });
}

async function setRule(page: Page, id: string, value?: string) {
  const origin = new URL(page.url()).origin;
  const headers = {
    Origin: origin,
    "X-Agent-Host-CSRF": (
      (await (await page.request.get("/auth/session")).json()) as {
        csrf: string;
      }
    ).csrf,
  };
  const { revision } = await (
    await page.request.get("/api/v1/server/site-rules")
  ).json();
  const reply = await page.request.fetch("/api/v1/server/site-rules", {
    method: value === undefined ? "DELETE" : "PUT",
    headers,
    data: {
      revision,
      for: "everyone",
      id,
      ...(value === undefined ? {} : { value }),
    },
  });
  expect(reply.ok(), `${id}: ${await reply.text()}`).toBe(true);
}

async function noAgentAccess(page: Page) {
  await page.request.get("/fixture/ai-missing?user=alice");
  await page.goto("/workspaces");
  await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-settings").click();
  await expect(page.getByTestId("settings-navigation")).toBeVisible();
  await page
    .getByTestId("settings-navigation")
    .getByRole("link")
    .and(page.getByTestId("settings-tiedot"))
    .click();
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
}

for (const width of [1280, 390]) {
  for (const theme of ["light", "dark", "contrast"]) {
    test(`approval help at ${width}px in ${theme}`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((choice) => {
        localStorage.setItem("nah:theme", choice);
      }, theme);
      await apps(page, "set=microsoft_nosend");
      await apps(page, "set=microsoft_drafts");
      await apps(page, "set=microsoft_read");
      await signIn(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      // Waiting step: the line and agent button are there, and the ready
      // message uses the chosen level's link and application id.
      let dialog = await openMicrosoft(page, "drafts");
      const line = dialog.locator("[data-approval-line]");
      await expect(line).toBeVisible();
      await expect(dialog.getByTestId("integration-agent-take")).toBeVisible();
      await expect(
        dialog.getByTestId("integration-show-message"),
      ).toBeVisible();
      await shot(page, "waiting", width, theme);

      await dialog.getByTestId("integration-show-message").click();
      let panel = dialog.getByTestId("integration-approval-message");
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId("copy-message-url")).toHaveText(
        new RegExp(`client_id=${draftsClient}`),
      );
      await expect(panel.getByTestId("copy-message-text")).toContainText(
        draftsClient,
      );
      await expect(panel.getByTestId("copy-message-text")).toContainText(
        "Agentti voi lukea postia",
      );
      await expect(
        panel.getByTestId("integration-approval-admin"),
      ).toHaveAttribute(
        "href",
        new RegExp(
          `login\\.microsoftonline\\.com/${own}/v2\\.0/adminconsent\\?.*client_id=${draftsClient}`,
        ),
      );
      await shot(page, "message", width, theme);

      // A failed copy is visible in the dialog, not swallowed.
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async () => {
              throw new Error("denied");
            },
          },
        });
      });
      await panel.getByTestId("copy-message-copy").click();
      await expect(panel.getByTestId("copy-message-failed")).toBeVisible();
      await panel.getByTestId("integration-approval-back").click();
      await expect(dialog.getByTestId("integration-device-code")).toBeVisible();
      await dialog.getByTestId("dialog-close").first().click();
      await expect(dialog).toHaveCount(0);

      // After choosing another level the message follows the level on screen.
      dialog = await openMicrosoft(page, "read");
      await dialog.getByTestId("integration-show-message").click();
      panel = dialog.getByTestId("integration-approval-message");
      await expect(panel.getByTestId("copy-message-url")).toHaveText(
        new RegExp(`client_id=${readClient}`),
      );
      await expect(panel.getByTestId("copy-message-text")).toContainText(
        readClient,
      );
      await expect(panel.getByTestId("copy-message-text")).not.toContainText(
        draftsClient,
      );
      await panel.getByTestId("integration-approval-back").click();
      await dialog.getByTestId("dialog-close").first().click();
      await expect(dialog).toHaveCount(0);

      // Failed step: the same line and button are there.
      await integrations(page, "action=outcome&value=consent");
      dialog = await startMicrosoft(page);
      await expect(dialog.locator("[data-approval-line]")).toBeVisible();
      await expect(dialog.getByTestId("integration-agent-take")).toBeVisible();
      await expect(
        dialog.getByTestId("integration-show-message"),
      ).toBeVisible();
      await shot(page, "failed", width, theme);
      await dialog.getByTestId("integration-show-message").click();
      await expect(
        dialog.getByTestId("integration-approval-message"),
      ).toBeVisible();
      await shot(page, "failed-message", width, theme);
      await dialog.getByTestId("integration-approval-close").click();
      await expect(dialog).toHaveCount(0);
      await integrations(page, "action=outcome&value=");

      // A site rule limits the level ladder; the ready message still matches
      // the level actually offered and used.
      await setRule(page, "microsoft.max_level", "read");
      await page.goto("/settings/agent-data");
      await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
      await page
        .getByTestId("integration-tile-microsoft")
        .getByTestId("integration-connect-open")
        .click();
      dialog = page.getByTestId("integration-dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByTestId("integration-level-full")).toHaveCount(0);
      await dialog.getByTestId("integration-level-read").click();
      await dialog.getByTestId("integration-continue").click();
      await expect(dialog.getByTestId("integration-device-code")).toBeVisible();
      const ruleLine = dialog.locator("[data-approval-line]");
      await expect(ruleLine).toBeVisible();
      await ruleLine.scrollIntoViewIfNeeded();
      await shot(page, "site-rule", width, theme);
      await dialog.getByTestId("integration-show-message").click();
      panel = dialog.getByTestId("integration-approval-message");
      await expect(panel.getByTestId("copy-message-url")).toHaveText(
        new RegExp(`client_id=${readClient}`),
      );
      await expect(panel.getByTestId("copy-message-text")).toContainText(
        readClient,
      );
      await panel.getByTestId("integration-approval-close").click();
      await expect(dialog).toHaveCount(0);
      await setRule(page, "microsoft.max_level");

      // No agent: the line still offers the ready message, without the button.
      await noAgentAccess(page);
      dialog = await openMicrosoft(page, "full");
      await expect(dialog.locator("[data-approval-line]")).toBeVisible();
      await expect(dialog.getByTestId("integration-agent-take")).toHaveCount(0);
      await expect(
        dialog.getByTestId("integration-show-message"),
      ).toBeVisible();
      await shot(page, "no-agent", width, theme);
      await dialog.getByTestId("integration-show-message").click();
      panel = dialog.getByTestId("integration-approval-message");
      await expect(panel.getByTestId("copy-message-url")).toHaveText(
        new RegExp(`client_id=${fullClient}`),
      );
      const audit = await new AxeBuilder({ page })
        .include('[data-testid="integration-dialog"]')
        .analyze();
      expect(audit.violations).toEqual([]);
    });
  }
}

test("the press cancels the browser sign-in before the hand-over, in the conversation's workspace and with its name", async ({
  page,
}) => {
  test.setTimeout(120000);
  await apps(page, "set=microsoft_nosend");
  await apps(page, "set=microsoft_drafts");
  await apps(page, "set=microsoft_read");
  await signIn(page);
  const ws = await startEmptyConversation(page, "ordinary-dir");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const conversation = snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === ws,
  );
  expect(conversation).toBeTruthy();
  const title =
    conversation.title?.source === "new_conversation"
      ? "Uusi keskustelu"
      : conversation.title?.display;
  expect(title).toBeTruthy();

  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-settings").click();
  await page
    .getByTestId("settings-navigation")
    .getByRole("link")
    .and(page.getByTestId("settings-tiedot"))
    .click();
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
  const dialog = await openMicrosoft(page, "drafts");
  const seen: string[] = [];
  let sent: Record<string, unknown> | undefined;
  let created: Record<string, unknown> | undefined;
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === "/api/v1/integrations/login" && request.method() === "DELETE")
      seen.push("cancel");
    if (path === "/api/v1/conversations" && request.method() === "POST") {
      seen.push("create");
      created = request.postDataJSON() as Record<string, unknown>;
    }
    if (
      /^\/api\/v1\/conversations\/[0-9a-fA-F-]+\/send$/.test(path) &&
      request.method() === "POST"
    ) {
      seen.push("send");
      sent = request.postDataJSON() as Record<string, unknown>;
    }
  });
  await dialog.getByTestId("integration-agent-take").click();
  const ordinary = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).workspace_id;
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${ordinary}\\?conversation=pi(?:%3A|:)`),
    { timeout: 30000 },
  );
  expect(seen).toEqual(["cancel", "create", "send"]);
  expect(created).toMatchObject({
    workspace_id: snapshot.workspaces.find(
      (w: { name: string }) => w.name === "ordinary-dir",
    ).workspace_id,
  });
  expect(sent?.message).toContain("Luonnokset, muu vain luku");
  expect(sent?.message).toContain(title);
  await expect(page.getByTestId("conversation-timeline")).toContainText(
    "Luonnokset, muu vain luku",
  );
});
