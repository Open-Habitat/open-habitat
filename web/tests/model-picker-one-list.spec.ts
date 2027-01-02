import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, openWorkspaceSettings } from "./workspaces";

// The quick picker's one list across connected routes, through the real
// gateway and preference store. The catalog and sign-in are routed in the
// page, so the list can show several providers the synthetic Pi does not have.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
  const session = await (await page.request.get("/auth/session")).json();
  return session.csrf as string;
}

test("a workspace model starts a conversation without writing Pi's default", async ({
  page,
}) => {
  let writes = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/v1/pi/models"
    )
      writes++;
  });
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceSettings(page, "ordinary-dir");
  const tile = page.getByTestId("strip-model");
  await tile.click();
  const dialog = page.getByTestId("workspace-model-dialog");
  await dialog.getByTestId("quick-pick-openai-codex-gpt-6-astra").click();
  await expect(dialog).toBeHidden();
  await tile.click();
  await dialog
    .getByTestId("quick-level-openai-codex-gpt-6-astra")
    .getByTestId("segment-high")
    .click();
  await expect(dialog).toBeHidden();
  await expect(tile).toHaveAttribute("data-own", "");
  await page.reload();
  await expect(tile).toHaveAttribute("data-own", "");
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/conversations" &&
      response.request().method() === "POST",
  );
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("Use the workspace model.");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  expect(await (await created).json()).toMatchObject({
    startup_choice: {
      provider: "openai-codex",
      model: "gpt-6-astra",
      thinking: "high",
      source: "workspace",
    },
  });
  expect(writes).toBe(0);
});

test("all connected routes are listed in Settings order and a pick stays in this conversation", async ({
  page,
}) => {
  let writes = 0;
  const entries = [
    ["openai-codex", "gpt-6-astra", "GPT-6 Astra"],
    ["claude-bridge", "claude-sonnet-5-5", "Claude Sonnet 5.5"],
    ["deepseek", "deepseek-chat", "DeepSeek Chat"],
    ["openai", "gpt-6-luna", "GPT-6 Luna"],
  ] as const;
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: "completed" } }),
  );
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "GET") {
      writes++;
      return route.continue();
    }
    const response = await route.fetch();
    const body = await response.json();
    body.models.push(
      ...entries
        .filter(([provider]) => provider !== "openai-codex")
        .map(([provider, id, name]) => ({
          provider,
          id,
          name,
          thinking_levels: ["off", "low", "medium", "high"],
        })),
    );
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/v1/pi/model-list", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        chosen: false,
        revision: "0".repeat(64),
        entries: entries.map(([provider, model]) => ({
          provider,
          model,
          thinking: "medium",
          used_by: { schedules: [], workspaces: [] },
        })),
        kept_old: [],
        has_unrepresented_patterns: false,
      },
    }),
  );
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const trigger = page.getByTestId("composer-model-picker");
  await expect(trigger).toBeVisible();
  await trigger.click();
  const panel = page.getByTestId("quick-model-panel");
  await panel.getByTestId("quick-all").click();
  const routes = await panel
    .locator("[data-testid^='model-route-']")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")));
  expect(routes).toEqual([
    "model-route-openai-codex",
    "model-route-claude-bridge",
    "model-route-openai",
    "model-route-deepseek",
  ]);
  await panel.getByTestId("quick-pick-deepseek-deepseek-chat").click();
  await expect(trigger).toHaveAttribute("data-model", "deepseek/deepseek-chat");
  expect(writes).toBe(0);
  const models = await (await page.request.get("/api/v1/pi/models")).json();
  expect(models.default_model).toBeNull();
});
