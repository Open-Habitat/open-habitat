import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("@a11y unread replies wait in Sinun vuorosi, open by keyboard, and leave it only on Ei nyt", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const yours = page
    .getByRole("navigation")
    .getByTestId("rail-yours")
    .getByRole("link")
    .and(page.getByTestId("agent-link"));
  // The replies are written on another device and left unseen there, so
  // they are news here.
  const elsewhere = await browser.newContext({ ignoreHTTPSErrors: true });
  const writer = await elsewhere.newPage();
  await writer.goto(`${hostOrigin}/workspaces`);
  await writer.getByTestId("github-sign-in").click();
  await writer
    .getByRole("link")
    .and(writer.locator('a[href*="code=42"]'))
    .click();
  const urls: string[] = [];
  for (const message of ["first unseen reply", "second unseen reply"]) {
    await writer.goto(`${hostOrigin}/workspaces`);
    await writer
      .getByRole("navigation")
      .getByTestId("workspace-ordinary-dir")
      .click();
    await writer.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(writer).toHaveURL(/conversation=pi(?:%3A|:)/);
    await openedConversation(writer);
    urls.push(new URL(writer.url()).pathname + new URL(writer.url()).search);
    await writer.getByTestId("message-input").fill(message);
    await writer
      .getByTestId("send")
      .and(writer.locator('[data-mode="send"]'))
      .click();
    await expect(writer.getByTestId("message-input")).toBeEnabled();
    // Leave before the reply can dwell on screen: it is news for the reader.
    await writer.goto(`${hostOrigin}/workspaces`);
    await expect(yours).toHaveCount(urls.length, { timeout: 25000 });
  }
  await elsewhere.close();
  // Wire seam: the first reply has settled but its agent still waits on a
  // current-turn background process. Opening must only change its read mark.
  const firstId = new URL(urls[0], hostOrigin).searchParams.get("conversation");
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const agent of body.agents)
      if (agent.agent_id === firstId)
        agent.waiting_on = [
          {
            process_id: "proc_build",
            name: "build",
            kind: "process",
            run_ids: [],
          },
        ];
    await route.fulfill({ response, json: body });
  });
  await page.getByTestId("snapshot-refresh").click();
  await expect(page.getByTestId(`agent-item-${firstId}`)).toHaveAttribute(
    "title",
    /build/,
  );
  await page.bringToFront();
  await expect(yours.nth(0)).toHaveAttribute("href", urls[0]);
  await expect(yours.nth(1)).toHaveAttribute("href", urls[1]);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="workspace-navigation"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await yours.nth(0).focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(() => new URL(page.url()).searchParams.get("conversation"))
    .toBe(new URL(urls[0], hostOrigin).searchParams.get("conversation"));
  // Opened, the reply is read but still the person's turn until they answer
  // or say Ei nyt (raise-to-your-turn, default since 8.11.); the other one is
  // still news. Its turn has ended, so it is not in Käynnissä either.
  const ball = (url: string) =>
    page
      .getByRole("navigation")
      .getByTestId(
        `agent-item-${new URL(url, hostOrigin).searchParams.get("conversation")}`,
      )
      .getByTestId("rail-mark");
  await expect(yours).toHaveCount(2);
  await expect(ball(urls[0])).toHaveAttribute("data-state", "read");
  await expect(ball(urls[1])).not.toHaveAttribute("data-state", "read");
  await expect(
    page.getByTestId("rail-running").locator(`a[href="${urls[0]}"]`),
  ).toHaveCount(0);
  await expect(page.getByTestId("message-input")).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("navigation-badge")).toBeVisible();
  await page.getByTestId("navigation-open").click();
  const second = yours.and(page.locator(`a[href="${urls[1]}"]`));
  await expect(second).toBeVisible();
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("message-input")).toBeFocused();
  // Ei nyt releases the reply without ending its background wait.
  await page.getByTestId("navigation-open").click();
  await expect(ball(urls[1])).toHaveAttribute("data-state", "read");
  for (const url of urls) {
    const row = page
      .getByRole("navigation")
      .getByTestId("rail-yours")
      .getByTestId(
        `agent-item-${new URL(url, hostOrigin).searchParams.get("conversation")}`,
      );
    await row.hover();
    await row.getByTestId("rail-not-now-conversation").click();
    await expect(row).toHaveCount(0);
  }
  await expect(yours).toHaveCount(0);
  await expect(page.getByTestId("navigation-badge")).toHaveCount(0);
  await expect(
    page.getByTestId("rail-running").getByTestId(`agent-item-${firstId}`),
  ).toHaveAttribute("title", /build/);
});
