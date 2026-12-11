import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// A message written without a connection is the person's own words: it waits
// on the device, in order, and goes once the connection is back, exactly once.
// A send whose request failed in transit is repeated under its own command ID.
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

const banner = '[data-testid^="connection-"][data-state]';
const users = (page: Page, text?: string) =>
  page.locator(
    '.ah-feed > li[data-kind="user"]',
    text ? { hasText: text } : {},
  );

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const editor = page.getByTestId("message-input");
  await expect(editor).toBeEnabled();
  await editor.fill("ensimmäinen viesti");
  await editor.press("Enter");
  await expect(users(page)).toHaveCount(1);
  await expect(
    page.locator(".ah-feed > li[data-kind='assistant']"),
  ).not.toHaveCount(0);
  await expect(page.getByTestId("message-input")).toBeEnabled();
}

/** The command IDs and texts of every send this page posts, in order. */
function watchSends(page: Page) {
  const posts: { command: string; text: string }[] = [];
  page.on("request", (request) => {
    if (
      request.method() !== "POST" ||
      !/\/(send|steer|follow_up)$/.test(request.url())
    )
      return;
    const body = request.postDataJSON() as {
      command_id: string;
      message: string;
    };
    posts.push({ command: body.command_id, text: body.message });
  });
  return posts;
}

async function write(page: Page, text: string) {
  const editor = page.getByTestId("message-input");
  await editor.fill(text);
  await editor.press("Enter");
}

async function goOffline(page: Page, set: (offline: boolean) => Promise<void>) {
  await set(true);
  await expect(page.locator(banner)).toHaveCount(1);
}

const warnings = (page: Page) =>
  page.locator(".ah-warning").filter({ visible: true });

test("@outbox a message written offline is kept, then sent once in order", async ({
  page,
  context,
}) => {
  await openConversation(page);
  const posts = watchSends(page);
  await goOffline(page, (v) => context.setOffline(v));
  await write(page, "toinen viesti");
  await write(page, "kolmas viesti");
  // Kept and shown as waiting; the field is free for the next thought.
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(2);
  await expect(page.getByTestId("message-input")).toHaveValue("");
  expect(posts).toEqual([]);

  await context.setOffline(false);
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(users(page)).toHaveCount(3, { timeout: 30000 });
  await expect(users(page).nth(1)).toContainText("toinen viesti");
  await expect(users(page).nth(2)).toContainText("kolmas viesti");
  // Each went once, in the order written, each under its own ID.
  expect(posts.map((p) => p.text)).toEqual(["toinen viesti", "kolmas viesti"]);
  expect(new Set(posts.map((p) => p.command)).size).toBe(2);
  // Nothing is left to warn about, and nothing is left in storage.
  await expect(warnings(page)).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.includes(":outbox:")),
    ),
  ).toEqual([]);
});

test("@outbox a queued message can be edited or cancelled before it goes", async ({
  page,
  context,
}) => {
  await openConversation(page);
  const posts = watchSends(page);
  await goOffline(page, (v) => context.setOffline(v));
  await write(page, "peruttava viesti");
  await write(page, "muokattava viesti");
  await write(page, "jäävä viesti");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(3);

  await page.getByTestId("outbox-cancel").first().click();
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(2);
  // Editing takes it back into the field and out of the line.
  await page.getByTestId("outbox-edit").first().click();
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(1);
  await expect(page.getByTestId("message-input")).toHaveValue(
    "muokattava viesti",
  );

  await context.setOffline(false);
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(users(page)).toHaveCount(2);
  await expect(users(page).nth(1)).toContainText("jäävä viesti");
  await page.waitForTimeout(1500);
  expect(posts.map((p) => p.text)).toEqual(["jäävä viesti"]);
  await expect(users(page, "peruttava")).toHaveCount(0);
  await expect(users(page, "muokattava")).toHaveCount(0);
  // The edited text is still the person's to send.
  await expect(page.getByTestId("message-input")).toHaveValue(
    "muokattava viesti",
  );
});

test("@outbox two tabs share one line and nothing is sent twice", async ({
  page,
  context,
}) => {
  await openConversation(page);
  const second = await context.newPage();
  const firstPosts = watchSends(page);
  const secondPosts = watchSends(second);
  await second.goto(page.url());
  await expect(second.getByTestId("message-input")).toBeEnabled();
  await expect(users(second)).toHaveCount(1);
  await goOffline(page, (v) => context.setOffline(v));
  await write(page, "yksi");
  await write(page, "kaksi");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(2);
  // The other tab sees the same line.
  await expect(second.getByTestId("outbox-cancel")).toHaveCount(2);

  await context.setOffline(false);
  await expect(users(page)).toHaveCount(3, { timeout: 30000 });
  await expect(users(second)).toHaveCount(3, { timeout: 30000 });
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(0);
  await expect(second.getByTestId("outbox-cancel")).toHaveCount(0);
  await page.waitForTimeout(1500);
  const all = [...firstPosts, ...secondPosts];
  // However the tabs shared the work, each message was posted once.
  expect(all.map((p) => p.text).sort()).toEqual(["kaksi", "yksi"]);
  await expect(users(page, "yksi")).toHaveCount(1);
  await expect(users(page, "kaksi")).toHaveCount(1);
});

test("@outbox a send that fails in transit is repeated under its own ID, once delivered", async ({
  page,
}) => {
  await openConversation(page);
  const posts = watchSends(page);
  let failures = 0;
  await page.route(/\/(send|steer|follow_up)$/, async (route) => {
    if (failures++ < 2) return route.abort("internetdisconnected");
    return route.continue();
  });
  await write(page, "viesti joka lähtee vähän myöhemmin");
  // The bubble is drawn at once; the host takes the message on the third try.
  await expect.poll(() => posts.length, { timeout: 30000 }).toBe(3);
  await expect(users(page, "vähän myöhemmin")).toHaveCount(1);
  await expect(page.getByTestId("send-pending")).toHaveCount(0);
  await page.waitForTimeout(1500);
  // Three requests, one message: the same command ID each time.
  expect(posts.length).toBe(3);
  expect(new Set(posts.map((p) => p.command)).size).toBe(1);
  // Never a warning, never the text back in the field.
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect(warnings(page)).toHaveCount(0);
});

test("@outbox a message written while the line drains goes behind it", async ({
  page,
  context,
}) => {
  await openConversation(page);
  const posts = watchSends(page);
  await goOffline(page, (v) => context.setOffline(v));
  await write(page, "ensimmäinen jonossa");
  await write(page, "toinen jonossa");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(2);
  // The first request is slow to reach the host.
  let held = false;
  await page.route(/\/(send|steer|follow_up)$/, async (route) => {
    if (!held) {
      held = true;
      await new Promise((r) => setTimeout(r, 2500));
    }
    await route.continue();
  });
  await context.setOffline(false);
  await expect.poll(() => posts.length, { timeout: 30000 }).toBe(1);
  await write(page, "kolmas kesken");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(users(page)).toHaveCount(4, { timeout: 30000 });
  expect(posts.map((p) => p.text)).toEqual([
    "ensimmäinen jonossa",
    "toinen jonossa",
    "kolmas kesken",
  ]);
});
