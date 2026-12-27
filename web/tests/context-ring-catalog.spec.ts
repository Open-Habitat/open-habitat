import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_CONTEXT_CATALOG: "1" });
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("the ring reads the native catalog for the current conversation's model", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const rail = page.getByRole("navigation");
  await rail.getByTestId("workspace-ordinary-dir").click();
  await expect(page).toHaveURL(/\/workspaces\/ws_/);
  const workspacePath = new URL(page.url()).pathname;
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const header = page.locator(".ah-agent-header");
  const ring = header.getByTestId("context-ring");
  const modelChip = header.getByTestId("conversation-model");

  // Create directly so testing the ring does not require the catalog-powered
  // picker to work before we can reproduce a rejected catalog.
  const start = async (provider: string, model: string, name: string) => {
    const response = await page.request.post("/api/v1/conversations", {
      headers: { "X-Agent-Host-CSRF": csrf, Origin: hostOrigin },
      data: {
        workspace_id: workspacePath.split("/").at(-1),
        provider,
        model,
        name,
      },
    });
    expect(response.ok(), await response.text()).toBe(true);
    const { agent_id } = await response.json();
    await page.goto(`${workspacePath}?conversation=${agent_id}`);
    await page.getByTestId("message-input").fill("konteksti 100000");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(ring).toHaveAttribute("data-tokens", "100000");
  };
  const expectKnownWindow = async () => {
    await expect(modelChip).toHaveAttribute(
      "data-model",
      /context-fixture-model$/,
    );
    await expect(ring).toHaveAttribute("data-window", "200000");
    await expect(ring).toHaveText(/^50\s*%$/);
  };
  const expectUnknownWindow = async () => {
    await expect(modelChip).toHaveAttribute(
      "data-model",
      /context-fixture-unknown$/,
    );
    await expect(ring).toHaveAttribute("data-level", "nowindow");
    await expect(ring).not.toHaveAttribute("data-window");
    await expect(ring).toHaveText("100k");
  };
  await start(
    "openai-codex",
    "context-fixture-model",
    "Synthetic known window",
  );
  await expectKnownWindow();
  await page.reload();
  await expectKnownWindow();

  await start("openai", "context-fixture-unknown", "Synthetic unknown window");
  await expectUnknownWindow();
  await rail
    .getByRole("link", { name: "Synthetic known window", exact: true })
    .click();
  await expectKnownWindow();
  await rail
    .getByRole("link", { name: "Synthetic unknown window", exact: true })
    .click();
  await expectUnknownWindow();
  await page.reload();
  await expectUnknownWindow();

  // The same daemon response enables starting a conversation and choosing
  // its model. Nothing intercepts or replaces the browser's catalog request.
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(workspacePath);
    const newConversation = page.getByTestId(
      /^(new-conversation|conversation-start)$/,
    );
    await expect(newConversation).toBeEnabled();
    await newConversation.click();
    await page.route("**/api/v1/pi/model-list", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          chosen: false,
          revision: "0".repeat(64),
          entries: [
            {
              provider: "openai-codex",
              model: "context-fixture-alternate",
              thinking: "off",
              used_by: { schedules: [], workspaces: [] },
            },
          ],
          kept_old: [],
          has_unrepresented_patterns: false,
        },
      }),
    );
    await page.getByTestId("composer-model-picker").click();
    await page
      .getByTestId("quick-pick-openai-codex-context-fixture-alternate")
      .click();
    await page.getByTestId("message-input").fill("konteksti 100000");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(modelChip).toHaveAttribute(
      "data-model",
      /context-fixture-alternate$/,
    );
    await expect(ring).toHaveText(/^25\s*%$/);
  }
});

test("a resumed conversation keeps its provider when the model ID is shared", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await expect(page).toHaveURL(/\/workspaces\/ws_/);
  const workspacePath = new URL(page.url()).pathname;
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const response = await page.request.post("/api/v1/conversations", {
    headers: { "X-Agent-Host-CSRF": csrf, Origin: hostOrigin },
    data: {
      workspace_id: workspacePath.split("/").at(-1),
      provider: "claude-bridge",
      model: "claude-opus-5-5",
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const { agent_id } = await response.json();
  await page.goto(`${workspacePath}?conversation=${agent_id}`);
  await page.getByTestId("message-input").fill("konteksti 810000");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const ring = page.locator(".ah-agent-header").getByTestId("context-ring");
  await expect(ring).toHaveAttribute("data-tokens", "810000");

  // On reload after a restart the native reply is all the browser has: the
  // history it sees has no model-change marker and no live launch choice.
  expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(ring).toHaveAttribute("data-tokens", "810000");
  await expect(ring).toHaveAttribute("data-window", "1000000");
  await expect(ring).toHaveText(/^81\s*%$/);

  await page.setViewportSize({ width: 390, height: 844 });
  const facts = page.getByTestId("phone-header-facts");
  await expect(facts.locator(".ah-ctx-ring")).toBeVisible();
  await facts.click();
  await expect(page.getByRole("menu")).toContainText(/81\s*%/);
});
