import { labOrigin } from "../test-ports.mjs";
import { fetchHistoryForRewrite } from "./history-rewrite";
import { expect, test } from "./lab-host";
import { openWorkspacePage } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

for (const width of [1440, 390]) {
  test(`@lab a newer history projection and a conversation switch keep their own drafts (${width})`, async ({
    page,
  }) => {
    test.setTimeout(75_000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    const navigation = async () => {
      if (width === 390) await page.getByTestId("navigation-open").click();
      return page.getByRole("navigation");
    };
    const newChat = async () => {
      await openWorkspacePage(page, "aurinkokello");
      await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    };
    await newChat();
    const draft = page.getByTestId("message-input");
    const feed = page.locator(".ah-feed");
    const send = async (text: string) => {
      await draft.fill(text);
      await page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'))
        .click();
      await expect(
        feed.getByText(`Selvä. Kysyit: "${text}".`, { exact: true }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(draft).toHaveAttribute("data-working", "false");
    };
    const original = "Synthetic original prompt";
    await send(original);
    const first = new URL(page.url()).searchParams.get("conversation");
    expect(first).toMatch(/^pi:/);
    // Change the old user entry in place, and remove its old reply. A
    // later native turn triggers a fresh read without remounting the view.
    await page.route("**/api/v1/agents/*/history?*", async (route) => {
      const response = await fetchHistoryForRewrite(route);
      if (!response.ok()) return route.fulfill({ response });
      const body = await response.json();
      if (body.agent_id !== first || !body.entries)
        return route.fulfill({ response });
      const reply = `Selvä. Kysyit: "${original}".`;
      body.entries = body.entries.flatMap(
        (entry: {
          kind: string;
          content: { text: string };
          blocks?: { type: string; text?: string }[];
        }) => {
          if (
            entry.kind === "assistant" &&
            (entry.content.text.includes(reply) ||
              entry.blocks?.some((block) => block.text?.includes(reply)))
          )
            return [];
          if (entry.kind !== "user" || entry.content.text !== original)
            return [entry];
          const text = "Synthetic edited prompt";
          return [
            {
              ...entry,
              content: { ...entry.content, text },
              blocks: entry.blocks?.map((block) =>
                block.type === "text" ? { ...block, text } : block,
              ),
            },
          ];
        },
      );
      await route.fulfill({ response, json: body });
    });
    await send("Synthetic next prompt");
    await expect(
      feed.getByText("Synthetic edited prompt", { exact: true }),
    ).toBeVisible();
    await expect(feed.getByText(original, { exact: true })).toHaveCount(0);
    await expect(
      feed.getByText(`Selvä. Kysyit: "${original}".`, { exact: true }),
    ).toHaveCount(0);
    await draft.fill("First unsent draft");
    await newChat();
    await expect(draft).toHaveValue("");
    await send("Synthetic second conversation");
    const second = new URL(page.url()).searchParams.get("conversation");
    expect(second).toMatch(/^pi:/);
    expect(second).not.toBe(first);
    await draft.fill("Second unsent draft");
    await (await navigation())
      .locator(`a[data-testid="agent-link"][href$="${first}"]`)
      .click();
    await expect(draft).toHaveValue("First unsent draft");
    await (await navigation())
      .locator(`a[data-testid="agent-link"][href$="${second}"]`)
      .click();
    await expect(draft).toHaveValue("Second unsent draft");
  });
}
