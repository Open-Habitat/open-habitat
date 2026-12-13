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
  await page.goto(workspacePath);
  const newConversation = page.getByTestId(
    /^(new-conversation|conversation-start)$/,
  );
  await expect(newConversation).toBeEnabled();
  await newConversation.click();
  const picker = page.locator(".md-empty-picker");
  await picker.locator(":scope > summary").click();
  await picker
    .getByTestId("model-openai-codex-context-fixture-alternate")
    .check();
  await picker.getByTestId(/^(model-commit|conversation-model-start)$/).click();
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
});
