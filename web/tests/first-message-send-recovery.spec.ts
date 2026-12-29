import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

const sendRoute = "**/api/v1/conversations/*/send";
const text = "Inspect the synthetic observatory notebook.";
const choice = {
  provider: "openai-codex",
  model: "gpt-6-luna",
  thinking: "high",
};

async function open(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  const id = await startEmptyConversation(page);
  const url = page.url();
  const statusPath = `/api/v1/conversations/${id.replace(/^pi:/, "")}`;
  const status = await page.request.get(`${statusPath}/status`);
  expect(await status.json()).toMatchObject({
    state: "idle",
    command_id: "",
    native_history: "missing",
  });
  return {
    url,
    historyPath: `/api/v1/agents/${id}/history?messages=100`,
    statusPath,
    field: page.getByTestId("message-input"),
    send: page.getByTestId("send").and(page.locator('[data-mode="send"]')),
  };
}

type Post = {
  command_id: string;
  message: string;
  first_choice?: typeof choice;
};
function countMessage(page: Page) {
  return page.getByTestId("user-content").filter({ hasText: text });
}

async function expectOneNativeMessage(page: Page, path: string) {
  await expect
    .poll(async () => {
      const response = await page.request.get(path);
      if (!response.ok()) return undefined;
      const { entries } = (await response.json()) as {
        entries: { kind: string; content?: { text?: string } }[];
      };
      return entries
        .filter((entry) => entry.kind === "user")
        .map((entry) => entry.content?.text?.split("\n")[0]);
    })
    .toEqual([text]);
}

test("first send returns after a 32-second send-only outage with its file, model and ID", async ({
  page,
}) => {
  const { field, send, statusPath, historyPath, url } = await open(page);
  const picker = page.getByTestId("composer-model-picker");
  await picker.click();
  await page.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
  await picker.click();
  await page
    .getByTestId("quick-level-openai-codex-gpt-6-luna")
    .getByTestId("segment-high")
    .click();
  await field.fill(text);
  const composer = page.locator(".ah-composer");
  await composer.locator('input[type="file"]').setInputFiles({
    name: "synthetic-notebook.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("An invented observation."),
  });
  await expect(composer.getByTestId("attachment-chip")).toContainText(
    "synthetic-notebook.txt",
  );
  const posts: Post[] = [];
  // Fail fetch itself to spend all four transit retries. Each POST is
  // held out of the host while the test advances the outage clock.
  const attempts: (() => void)[] = [];
  await page.route(sendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    await new Promise<void>((release) => attempts.push(release));
    await route.abort();
  });
  await page.clock.install();
  await send.click();
  const retryDelays = [1_000, 2_000, 4_000, 8_000];
  for (let i = 0; i < 5; i++) {
    await expect.poll(() => attempts.length).toBe(i + 1);
    await page.clock.runFor(3_400);
    attempts[i]();
    if (i < retryDelays.length) {
      // Let the fetch rejection install the delay before advancing past it.
      await page.clock.runFor(100);
      await page.clock.runFor(retryDelays[i]);
    }
  }
  const original = posts[0];
  expect(posts).toEqual(Array(5).fill(original));
  expect(original.first_choice).toEqual(choice);
  expect(original.message).toContain("synthetic-notebook.txt");
  expect(
    (
      await page.request.get(
        `${statusPath}/receipt?command_id=${original.command_id}`,
      )
    ).status(),
  ).toBe(404);
  await expect(countMessage(page)).toHaveCount(0);
  await expect(field).toHaveValue(text);
  await expect(composer.getByTestId("attachment-chip")).toContainText(
    "synthetic-notebook.txt",
  );
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  await expect(picker).toHaveAttribute("data-thinking", "high");
  await expect(send).toBeEnabled();
  expect(posts).toHaveLength(5);
  await page.unroute(sendRoute);
  const manual = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith("/send"),
  );
  await send.click();
  expect((await manual).postDataJSON()).toEqual(original);
  await expectOneNativeMessage(page, historyPath);
  await expect(countMessage(page)).toHaveCount(1);
  await expect(field).toHaveValue("");
  await expect(page).toHaveURL(url);
});

test("first send succeeds if only its first two POSTs miss", async ({
  page,
}) => {
  const { field, send, url, historyPath } = await open(page);
  const posts: Post[] = [];
  await page.route(sendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    if (posts.length <= 2) await route.abort();
    else await route.continue();
  });
  await field.fill(text);
  await send.click();
  await expectOneNativeMessage(page, historyPath);
  await expect(countMessage(page)).toHaveCount(1);
  await expect(field).toHaveValue("");
  await expect(page.getByTestId("send-uncertain")).toHaveCount(0);
  await expect(page).toHaveURL(url);
  expect(posts).toEqual(Array(3).fill(posts[0]));
});

test("first send with a lost reply is admitted only once, including in another tab", async ({
  page,
  context,
}) => {
  const { field, send, url, historyPath } = await open(page);
  const other = await context.newPage();
  await other.goto(url);
  const posts: Post[] = [];
  await context.route(sendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    await route.abort();
  });
  await field.fill(text);
  await send.click();
  await expectOneNativeMessage(page, historyPath);
  await expect(countMessage(page)).toHaveCount(1);
  await expect(countMessage(other)).toHaveCount(1);
  await expect(field).toHaveValue("");
  await expect(page.getByTestId("send-uncertain")).toHaveCount(0);
  await expect(other.getByTestId("message-input")).toHaveValue("");
  await expect(page).toHaveURL(url);
  await expect(other).toHaveURL(url);
  expect(posts.every((post) => post.command_id === posts[0].command_id)).toBe(
    true,
  );
});

test("reloading during first-send retries returns the draft without creating or sending again", async ({
  page,
}) => {
  const { field, send, url, historyPath } = await open(page);
  const posts: Post[] = [];
  await page.route(sendRoute, async (route) => {
    posts.push(route.request().postDataJSON());
    await route.abort();
  });
  await page.clock.install();
  await field.fill(text);
  await send.click();
  await expect.poll(() => posts.length).toBe(1);
  await page.reload();
  await expect(field).toHaveValue(text);
  await expect(send).toBeEnabled();
  await expect(countMessage(page)).toHaveCount(0);
  expect(posts).toHaveLength(1);
  await page.unroute(sendRoute);
  const manual = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith("/send"),
  );
  await send.click();
  expect((await manual).postDataJSON()).toEqual(posts[0]);
  await expectOneNativeMessage(page, historyPath);
  await expect(countMessage(page)).toHaveCount(1);
  await expect(field).toHaveValue("");
  await expect(page).toHaveURL(url);
});
