import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
}

async function idleAfterReply(page: Page, text: string) {
  await expect(page.locator(".ah-turn-reply").last()).toContainText(text);
  await expect(
    page.getByTestId("send").and(page.locator('[data-mode="send"]')),
  ).toBeVisible();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
}

test("an idle open conversation receives a notice, a wake, a question and a letter without reopening", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page);
  const receiver = await startEmptyConversation(page);
  const receiverURL = page.url();
  await openedConversation(page);
  await send(page, "Synthetic receiver ready");
  await idleAfterReply(page, "Synthetic receiver ready");

  const text = "Synthetic notice to the idle receiver";
  expect(
    (
      await page.request.get(
        `/fixture/notice?${new URLSearchParams({ id: receiver, text })}`,
      )
    ).status(),
  ).toBe(204);
  await expect(page.getByTestId("agent-notice")).toContainText(text);

  const at = new Date(Date.now() + 2 * 86400_000);
  at.setMilliseconds(0);
  expect(
    (
      await page.request.get(
        `/fixture/wake?${new URLSearchParams({ id: receiver, at: at.toISOString().replace(".000Z", "Z"), note: "Synthetic reminder" })}`,
      )
    ).status(),
  ).toBe(204);
  await expect(page.getByTestId("wake-chip-time")).toHaveAttribute(
    "datetime",
    at.toISOString(),
  );

  const other = await context.newPage();
  try {
    await other.goto(receiverURL);
    await expect(page.getByTestId("open-questions-notice")).toHaveCount(0);
    // The other tab starts the agent's question-producing turn. Leave the
    // receiving tab untouched; it must learn the questions from the host.
    const prompt = "Fixture: open two questions";
    await send(other, prompt);
    await expect(page.getByTestId("open-questions-notice")).toContainText(
      "2 avointa",
    );
    await idleAfterReply(page, prompt);

    await openWorkspacePage(other);
    const sender = await startEmptyConversation(other);
    await send(other, "Synthetic sender ready");
    await idleAfterReply(other, "Synthetic sender ready");
    const letter = "Synthetic letter to the idle receiver";
    const result = await page.request.get(
      `/fixture/agent-message?${new URLSearchParams({ target: receiver, from: sender, kind: "follow_up", text: letter })}`,
    );
    expect(result.status()).toBe(200);
    const receipt = await result.json();
    expect(receipt).toMatchObject({ to: receiver, text: letter });
    const incoming = page
      .getByTestId("agent-letter")
      .filter({ hasText: letter });
    await expect(incoming).toBeVisible();
    await expect(incoming.getByTestId("agent-letter-peer")).toHaveAttribute(
      "href",
      new RegExp(`conversation=${sender}&message=${receipt.message_id}`),
    );
    await expect(page).toHaveURL(receiverURL);
  } finally {
    await other.close();
  }
});
