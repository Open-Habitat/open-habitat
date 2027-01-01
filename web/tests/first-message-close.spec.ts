import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { noticeSnapshotChange, openWorkspacePage } from "./workspaces";

const test = createHostTest();

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ready) => {
    resolve = ready;
  });
  return { promise, resolve };
}

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  // The workspace helper reads an authenticated snapshot. The intermediate
  // workspace list need not finish rendering before the conversation test.
  await openWorkspacePage(page, "ordinary-dir");
  await expect(
    page.getByTestId(/^(new-conversation|conversation-start)$/),
  ).toBeVisible();
}

test("@first-message-close a new conversation's first message survives closing the tab while it opens", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await signIn(page);
  const workspaceUrl = page.url();
  // Keep the fixture page out of the app while the creation tab lives.
  await page.goto("about:blank");
  const tab = await context.newPage();
  await tab.goto(workspaceUrl);
  await expect(
    tab.getByTestId(/^(new-conversation|conversation-start)$/),
  ).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let fetched!: (id: string) => void;
  const created = new Promise<string>((resolve) => (fetched = resolve));
  let done!: () => void;
  const aborted = new Promise<void>((resolve) => (done = resolve));
  await tab.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    fetched(((await response.json()) as { agent_id: string }).agent_id);
    await held;
    await route.abort().catch(() => {});
    done();
  });
  await tab.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(tab).toHaveURL(/conversation=new/);
  const message = "Synthetic first message before the tab closed";
  await tab.getByTestId("message-input").fill(message);
  await tab.getByTestId("send").and(tab.locator('[data-mode="send"]')).click();
  await expect(tab.getByTestId("waiting-message")).toContainText(message);
  const agentId = await created;
  // The host has created the conversation, but its reply never reached the
  // tab, and the tab goes away with its session storage.
  release();
  await aborted;
  await tab.close();

  const reopened = await context.newPage();
  await reopened.goto("/workspaces");
  await expect(reopened).toHaveURL(new RegExp(`conversation=${agentId}`), {
    timeout: 20000,
  });
  const field = reopened.getByTestId("message-input");
  const sent = reopened.getByTestId("user-content");
  await expect
    .poll(
      async () =>
        (await field.inputValue()).includes(message) ||
        (await sent.allTextContents()).some((t) => t.includes(message)),
      { timeout: 20000 },
    )
    .toBe(true);
  // Sent once, or left once in the field; never both and never twice.
  await reopened.waitForTimeout(1500);
  const draft = (await field.inputValue()).includes(message);
  const copies = (await sent.allTextContents()).filter((t) =>
    t.includes(message),
  ).length;
  expect(copies).toBeLessThanOrEqual(1);
  expect(copies === 1 && draft).toBe(false);
  expect(copies === 1 || draft).toBe(true);
});

for (const { withoutLocks } of [
  { withoutLocks: false },
  { withoutLocks: true },
]) {
  test(`@first-message-close two tabs never take each other's first message${withoutLocks ? ", no Web Locks" : ""}`, async ({
    page,
    context,
  }) => {
    if (withoutLocks)
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "locks", { value: undefined });
      });
    await signIn(page);
    const workspace = page.url();
    await page.goto("about:blank");
    const a = await context.newPage();
    const b = await context.newPage();
    await Promise.all([a.goto(workspace), b.goto(workspace)]);
    const start = (page: Page) =>
      page.getByTestId(/^(new-conversation|conversation-start)$/);
    await expect(start(a)).toBeVisible();
    await expect(start(b)).toBeVisible();
    const words = [
      "Synthetic first words from tab A",
      "Synthetic first words from tab B",
    ];
    const posts: { agent: string; message: string }[] = [];
    context.on("request", (request) => {
      const agent = /\/conversations\/([^/]+)\/send$/.exec(request.url())?.[1];
      if (agent && request.method() === "POST")
        posts.push({
          agent: `pi:${agent}`,
          message: request.postDataJSON().message,
        });
    });
    // Do not hand either app a new snapshot mid-click. Then B sees A's
    // create while A's snapshots remain held and A cannot resolve its own.
    const catalogA = deferred<void>();
    const catalogB = deferred<void>();
    for (const [tab, gate] of [
      [a, catalogA],
      [b, catalogB],
    ] as const) {
      await tab.route("**/api/v1/snapshot", async (route) => {
        await gate.promise;
        await route.continue().catch(() => {});
      });
    }
    const holdCreate = async (tab: Page, drop: boolean) => {
      const permit = deferred<void>();
      const created = deferred<string>();
      const done = deferred<void>();
      let held = false;
      await tab.route("**/api/v1/conversations", async (route) => {
        if (held || route.request().method() !== "POST")
          return route.continue();
        held = true;
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        created.resolve((await response.json()).agent_id);
        await permit.promise;
        if (drop) await route.abort();
        else await route.fulfill({ response });
        done.resolve();
      });
      return {
        created: created.promise,
        release: permit.resolve,
        done: done.promise,
      };
    };
    const sendFirst = async (page: Page, text: string) => {
      await start(page).click();
      await expect(page).toHaveURL(/conversation=new/);
      await page.getByTestId("message-input").fill(text);
      await page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'))
        .click();
      await expect(page.getByTestId("waiting-message")).toContainText(text);
    };
    const pendingA = await holdCreate(a, true);
    const pendingB = await holdCreate(b, false);
    await sendFirst(a, words[0]);
    const idA = await pendingA.created;
    await sendFirst(b, words[1]);
    const idB = await pendingB.created;
    if (withoutLocks) {
      // A new document must give living owners a chance to answer before
      // it claims anything; the two existing documents still hold replies.
      const observer = await context.newPage();
      await observer.goto(workspace);
      await expect(start(observer)).toBeVisible();
      expect(posts).toEqual([]);
      await observer.close();
    }
    const bSawA = b.waitForResponse(
      async (response) =>
        response.url().endsWith("/api/v1/snapshot") &&
        response.ok() &&
        (await response.json()).agents.some(
          (agent: { agent_id: string }) => agent.agent_id === idA,
        ),
    );
    pendingB.release();
    await pendingB.done;
    catalogB.resolve();
    pendingA.release();
    await pendingA.done;
    await bSawA;
    await expect(b).toHaveURL(new RegExp(`conversation=${idB}$`));
    await expect(
      b.getByTestId("user-content").filter({ hasText: words[1] }),
    ).toHaveCount(1);
    await b.getByTestId("new-conversation-plus").click();
    await expect(b.getByTestId("message-input")).toHaveValue("");
    expect(posts).toEqual([{ agent: idB, message: words[1] }]);
    await a.close();
    catalogA.resolve();
    await b.close();

    const reopened = await context.newPage();
    const conversation = (id: string) => {
      const url = new URL(workspace);
      url.searchParams.set("conversation", id);
      return url.href;
    };
    if (withoutLocks) {
      const observer = await context.newPage();
      await Promise.all([
        observer.goto(conversation(idA)),
        reopened.goto(conversation(idA)),
      ]);
      await expect(
        observer.getByTestId("user-content").filter({ hasText: words[0] }),
      ).toHaveCount(1);
      await observer.close();
    }
    for (const [i, id] of [idA, idB].entries()) {
      await reopened.goto(conversation(id));
      await expect(
        reopened.getByTestId("user-content").filter({ hasText: words[i] }),
      ).toHaveCount(1);
      await expect(
        reopened.getByTestId("user-content").filter({ hasText: words[1 - i] }),
      ).toHaveCount(0);
    }
    expect(posts).toEqual([
      { agent: idB, message: words[1] },
      { agent: idA, message: words[0] },
    ]);
    const shots = process.env.OH_FIRST_MESSAGE_SHOTS;
    if (shots && !withoutLocks) {
      const { csrf } = await (
        await reopened.request.get("/auth/session")
      ).json();
      for (const language of ["fi", "en-US"]) {
        const response = await reopened.request.put(
          "/api/v1/account/preferences",
          {
            headers: {
              Origin: new URL(workspace).origin,
              "X-Agent-Host-CSRF": csrf,
            },
            data: { language },
          },
        );
        expect(response.ok()).toBe(true);
        await reopened.goto(conversation(idA));
        await expect(reopened.locator("html")).toHaveAttribute(
          "lang",
          language,
        );
        await expect(
          reopened.getByTestId("user-content").filter({ hasText: words[0] }),
        ).toHaveCount(1);
        for (const width of [1440, 390]) {
          await reopened.setViewportSize({ width, height: 900 });
          await reopened.screenshot({
            path: join(shots, `first-message-${language}-${width}.png`),
          });
        }
      }
    }
  });
}

test("@first-message-close an unread receipt offers a check, not a resend", async ({
  page,
  context,
}) => {
  await signIn(page);
  const opening = deferred<void>();
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await opening.promise;
    await route.continue();
  });
  let posts = 0;
  let openingCommand: string;
  await context.route("**/api/v1/conversations/*/send", async (route) => {
    posts++;
    if (posts !== 1) return route.continue();
    openingCommand = route.request().postDataJSON().command_id;
    await route.abort();
  });
  let state: "rejected" | undefined;
  await context.route("**/api/v1/conversations/*/receipt?*", async (route) => {
    const command_id = new URL(route.request().url()).searchParams.get(
      "command_id",
    );
    if (command_id !== openingCommand) return route.continue();
    if (state)
      await route.fulfill({ json: { schema_version: 1, command_id, state } });
    else await route.fulfill({ status: 503 });
  });
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const text = "Synthetic words sent while creation was pending";
  const editor = page.getByTestId("message-input");
  const button = page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'));
  await editor.fill(text);
  await button.click();
  await expect(page.getByTestId("waiting-message")).toContainText(text);
  opening.resolve();
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(editor).toHaveValue(text);
  const warning = page.getByTestId("send-uncertain");
  await expect(warning).toBeVisible();
  await expect(button).toBeDisabled();
  await warning.getByTestId("conversation-recheck").click();
  await expect(warning).toHaveAttribute("data-state", "done");
  await expect(button).toBeDisabled();
  state = "rejected";
  await warning.getByTestId("conversation-recheck").click();
  await expect(warning).toHaveCount(0);
  await expect(editor).toHaveValue(text);
  await expect(button).toBeEnabled();
  expect(posts).toBe(1);

  const edited = `${text} (revised)`;
  await editor.fill(edited);
  await button.click();
  const sent = page.getByTestId("user-content").filter({ hasText: edited });
  await expect(sent).toHaveCount(1);
  await page.reload();
  await expect(sent).toHaveCount(1);
  await expect(editor).toHaveValue("");
  expect(posts).toBe(2);
});

for (const mode of ["reconnect", "reload", "remove"] as const) {
  test(`@first-message-close an opening POST that never arrived can be resolved (${mode})`, async ({
    page,
  }) => {
    await signIn(page);
    const creating = deferred<void>();
    const dropped = deferred<void>();
    await page.route("**/api/v1/conversations", async (route) => {
      if (route.request().method() === "POST") await creating.promise;
      await route.continue();
    });
    const posts: { command_id: string; message: string }[] = [];
    await page.route(
      /\/api\/v1\/conversations\/[^/]+\/(send|steer|follow_up)$/,
      async (route) => {
        posts.push(route.request().postDataJSON());
        if (posts.length === 1) {
          await route.abort(); // Do not forward the POST to the daemon.
          dropped.resolve();
        } else await route.continue();
      },
    );
    const receiptUrl = "**/api/v1/conversations/*/receipt?*";
    await page.route(receiptUrl, (route) => route.abort());
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const original = "A kite is caught on the fence.";
    const edited = "The kite is free now.";
    const editor = page.getByTestId("message-input");
    const send = page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'));
    await editor.fill(original);
    await send.click();
    creating.resolve();
    await dropped.promise;
    await expect(page).toHaveURL(/conversation=pi:/);
    const warning = page.getByTestId("send-uncertain");
    await expect(warning.getByTestId("conversation-recheck")).toBeVisible();
    await expect(warning.getByTestId("opening-resend")).toHaveCount(0);
    await page.unroute(receiptUrl);
    if (mode === "reload") await page.reload();
    else {
      const reconnected = page.waitForResponse(
        (reply) =>
          reply.ok() && new URL(reply.url()).pathname === "/api/v1/events",
      );
      expect(
        (
          await page.request.get("/fixture/daemon-restart?transport_only=1")
        ).status(),
      ).toBe(204);
      await reconnected;
      // A transport-only rejoin can be seamless and need no snapshot read.
      // Deliver the normal invalidation after it, so the opening is rechecked
      // rather than depending on a snapshot already crossing at the abort.
      await noticeSnapshotChange(page);
    }
    await expect(warning.getByTestId("opening-resend")).toBeVisible();
    const shots = process.env.OH_FIRST_MESSAGE_SHOTS;
    if (shots && mode === "reload") {
      const { csrf } = await (await page.request.get("/auth/session")).json();
      for (const language of ["fi", "en-US"]) {
        const preference = await page.request.put(
          "/api/v1/account/preferences",
          {
            headers: {
              Origin: new URL(page.url()).origin,
              "X-Agent-Host-CSRF": csrf,
            },
            data: { language },
          },
        );
        expect(preference.ok()).toBe(true);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await expect(warning.getByTestId("opening-resend")).toBeVisible();
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await page.screenshot({
            path: join(shots, `opening-uncertain-${language}-${width}.png`),
          });
        }
      }
      await page.setViewportSize({ width: 1280, height: 900 });
    }
    await expect(editor).toHaveValue(original);
    await editor.fill(edited);
    await expect(send).toBeDisabled();
    expect(posts).toHaveLength(1);
    await warning
      .getByTestId(mode === "remove" ? "opening-remove" : "opening-resend")
      .click();
    await expect(warning).toHaveCount(0);
    await expect(editor).toHaveValue(edited);
    const timeline = page.getByTestId("conversation-timeline");
    const opened = timeline
      .getByTestId("user-content")
      .filter({ hasText: original });
    if (mode === "remove") {
      expect(posts).toHaveLength(1);
      await expect(opened).toHaveCount(0);
    } else {
      await expect(opened).toHaveCount(1);
      expect(posts).toHaveLength(2);
      expect(posts[1]).toEqual(posts[0]);
    }
    // The edited bubble can appear before the composer hands off its POST.
    // Observe the actual write, then the native record, not just the bubble.
    await expect(send).toBeEnabled();
    await send.click();
    const attempts = mode === "remove" ? 2 : 3;
    await expect.poll(() => posts.length).toBe(attempts);
    expect(posts.at(-1)?.message).toBe(edited);
    expect(posts.at(-1)?.command_id).not.toBe(posts[0].command_id);
    const id = new URL(page.url()).searchParams.get("conversation");
    await expect
      .poll(async () => {
        const history = await page.request.get(
          `/api/v1/agents/${id}/history?messages=100`,
        );
        if (!history.ok()) return undefined;
        const body = await history.json();
        return body.entries
          .filter((entry: { kind: string }) => entry.kind === "user")
          .map((entry: { content?: { text?: string } }) => entry.content?.text);
      })
      .toEqual(mode === "remove" ? [edited] : [original, edited]);
    await expect(
      timeline.getByTestId("user-content").filter({ hasText: edited }),
    ).toHaveCount(1);
    expect(posts).toHaveLength(attempts);
  });
}

for (const restart of [false, true]) {
  test(`@first-message-close an admitted opening POST with a lost reply is not duplicated${restart ? " after tab close and daemon restarts" : ""}`, async ({
    page: fixturePage,
    context,
  }) => {
    // The fixture owns its page through teardown; use another page to close.
    const page = restart ? await context.newPage() : fixturePage;
    await signIn(page);
    const creating = deferred<void>();
    const admitted = deferred<{ id: string; command: string }>();
    await page.route("**/api/v1/conversations", async (route) => {
      if (route.request().method() === "POST") await creating.promise;
      await route.continue();
    });
    const original = "The badger sleeps under the old shed.";
    let posts = 0;
    const blockedReads = [
      "**/api/v1/conversations/*/status*",
      "**/api/v1/agents/*/history*",
    ];
    for (const url of blockedReads)
      await page.route(url, (route) => route.abort());
    const historyCount = async (id: string) => {
      const response = await context.request.get(
        `/api/v1/agents/pi:${id}/history`,
      );
      if (!response.ok()) return 0;
      const entries = (await response.json()).entries as {
        kind: string;
        content?: { text?: string };
      }[];
      return entries.filter(
        (entry) => entry.kind === "user" && entry.content?.text === original,
      ).length;
    };
    if (restart) {
      // Hold only the reply of the page's own request. Answering the route with
      // `route.fetch()` would leave that keepalive request paused, and closing
      // the tab would then let it reach the host as a second send.
      context.on("request", (request) => {
        if (request.method() === "POST" && request.url().endsWith("/send"))
          posts++;
      });
      const cdp = await context.newCDPSession(page);
      cdp.on("Fetch.requestPaused", async ({ request, responseStatusCode }) => {
        expect(responseStatusCode).toBe(200);
        const id = new URL(request.url).pathname.split("/").at(-2) ?? "";
        await expect.poll(() => historyCount(id)).toBe(1);
        admitted.resolve({
          id,
          command: JSON.parse(request.postData ?? "{}").command_id,
        });
      });
      await cdp.send("Fetch.enable", {
        patterns: [
          {
            urlPattern: "*/api/v1/conversations/*/send",
            requestStage: "Response",
          },
        ],
      });
    } else
      await context.route("**/api/v1/conversations/*/send", async (route) => {
        posts++;
        if (posts !== 1) return route.continue();
        const reply = await route.fetch();
        expect(reply.ok()).toBe(true);
        const id =
          new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
        await expect.poll(() => historyCount(id)).toBe(1);
        await route.abort();
        admitted.resolve({
          id,
          command: route.request().postDataJSON().command_id,
        });
      });
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const editor = page.getByTestId("message-input");
    const send = page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'));
    // Type into the focused creation composer, not the workspace draft
    // that may still be mounted while the route changes.
    await expect(page).toHaveURL(/conversation=new(?:&|$)/);
    await expect(editor).toBeFocused();
    await editor.pressSequentially(original);
    await expect(editor).toHaveValue(original);
    await send.click();
    creating.resolve();
    const { id, command } = await admitted.promise;
    await expect(page).toHaveURL(/conversation=pi:/);
    const url = page.url();
    let reopened = page;
    if (restart) {
      await page.close();
      // The first daemon can keep a settled receipt; the second has only
      // native history. Prove the reopened tab cannot lean on a receipt.
      for (let i = 0; i < 2; i++)
        expect(
          (await context.request.get("/fixture/daemon-restart")).status(),
        ).toBe(204);
      const receipt = await context.request.get(
        `/api/v1/conversations/${id}/receipt?command_id=${command}`,
      );
      expect(receipt.status()).toBe(404);
      reopened = await context.newPage();
      await reopened.goto(url);
    } else {
      for (const pattern of blockedReads) await page.unroute(pattern);
      await page.reload();
    }
    await expect(
      reopened
        .getByTestId("conversation-timeline")
        .getByTestId("user-content")
        .filter({ hasText: original }),
    ).toHaveCount(1);
    await expect(reopened.getByTestId("send-uncertain")).toHaveCount(0);
    await expect(reopened.getByTestId("message-input")).toHaveValue("");
    expect(posts).toBe(1);
    expect(await historyCount(id)).toBe(1);
  });
}

test("@first-message-close keeps the opening message visible when storage fills at the create reply", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (
        this === localStorage &&
        key.includes(":creating:") &&
        JSON.parse(value).agentId &&
        !Reflect.get(window, "allowFirstMessageBinding")
      )
        throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await signIn(page);
  let creates = 0;
  await page.route("**/api/v1/conversations", (route) => {
    if (route.request().method() === "POST") creates++;
    return route.continue();
  });
  // Hold snapshot reconciliation until the explicit check, so this proves the
  // manual recovery path rather than a background read binding the record.
  let holdSnapshots = false;
  let releaseSnapshots!: () => void;
  const snapshotsReleased = new Promise<void>((resolve) => {
    releaseSnapshots = resolve;
  });
  await page.route("**/api/v1/snapshot", async (route) => {
    if (holdSnapshots) await snapshotsReleased;
    return route.continue().catch(() => {});
  });
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const text = "Synthetic first words when storage is full";
  await page.getByTestId("message-input").fill(text);
  holdSnapshots = true;
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const check = page.getByTestId("creation-recheck");
  await expect(check).toBeVisible();
  await expect(page.getByTestId("waiting-message")).toContainText(text);
  await expect(page).toHaveURL(/conversation=new/);
  await page.evaluate(() =>
    Reflect.set(window, "allowFirstMessageBinding", true),
  );
  await check.click();
  releaseSnapshots();
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(
    page.getByTestId("user-content").filter({ hasText: text }),
  ).toHaveCount(1);
  expect(creates).toBe(1);
});

test("@first-message-close a first message with no workspace survives closing the tab while it opens", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await signIn(page);
  await page.goto("about:blank");
  const tab = await context.newPage();
  let workspaceCreated = false;
  await tab.route("**/api/v1/snapshot", async (route) => {
    if (workspaceCreated) return route.continue();
    const response = await route.fetch();
    const body = (await response.json()) as {
      workspaces: unknown[];
      agents: unknown[];
    };
    body.workspaces = [];
    body.agents = [];
    try {
      await route.fulfill({ response, json: body });
    } catch {
      // The page may have navigated meanwhile.
    }
  });
  await tab.route("**/api/v1/workspaces", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    workspaceCreated = true;
    await route.fulfill({ response });
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let fetched!: (id: string) => void;
  const created = new Promise<string>((resolve) => (fetched = resolve));
  let done!: () => void;
  const aborted = new Promise<void>((resolve) => (done = resolve));
  await tab.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    fetched(((await response.json()) as { agent_id: string }).agent_id);
    await held;
    await route.abort().catch(() => {});
    done();
  });
  await tab.goto("/");
  await expect(tab.getByTestId("first-conversation")).toBeVisible();
  const message = "Synthetic first message from a fresh account";
  await tab.getByTestId("message-input").fill(message);
  await tab.getByTestId("send").and(tab.locator('[data-mode="send"]')).click();
  const agentId = await created;
  release();
  await aborted;
  await tab.close();

  const reopened = await context.newPage();
  await reopened.goto("/workspaces");
  await expect(reopened).toHaveURL(new RegExp(`conversation=${agentId}`), {
    timeout: 20000,
  });
  const field = reopened.getByTestId("message-input");
  const sent = reopened.getByTestId("user-content");
  await expect
    .poll(
      async () =>
        (await field.inputValue()).includes(message) ||
        (await sent.allTextContents()).some((t) => t.includes(message)),
      { timeout: 20000 },
    )
    .toBe(true);
  await reopened.waitForTimeout(1500);
  const draft = (await field.inputValue()).includes(message);
  const copies = (await sent.allTextContents()).filter((t) =>
    t.includes(message),
  ).length;
  expect(copies).toBeLessThanOrEqual(1);
  expect(copies === 1 && draft).toBe(false);
  expect(copies === 1 || draft).toBe(true);
});

test("@first-message-close an offline first message comes back to the field with its model after a check", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page);
  let failCreate = true;
  const creates: Record<string, unknown>[] = [];
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    creates.push(route.request().postDataJSON());
    if (failCreate) return route.fulfill({ status: 503, body: "{}" });
    return route.continue();
  });
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=new$/);
  const picker = page.getByTestId("composer-model-picker");
  await expect(picker).toBeVisible();
  await picker.click();
  await page.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
  await picker.click();
  await page
    .getByTestId("quick-level-openai-codex-gpt-6-luna")
    .getByTestId("segment-high")
    .click();
  const input = page.getByTestId("message-input");
  const text = "Synthetic first message over a failed creation";
  await input.fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("creation-recheck")).toBeVisible();
  expect(creates).toHaveLength(1);
  failCreate = false;
  await page.getByTestId("creation-recheck").click();
  await expect(page).toHaveURL(/conversation=new$/);
  await expect(page.getByTestId("creation-recheck")).toHaveCount(0);
  await expect(input).toHaveValue(text);
  await expect(page.getByTestId("waiting-message")).toHaveCount(0);
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  await expect(picker).toHaveAttribute("data-thinking", "high");
  expect(creates).toHaveLength(1);

  // Leaving the draft and returning, or reloading, shows the same words.
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=new$/);
  await expect(input).toHaveValue(text);
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  await expect(picker).toHaveAttribute("data-thinking", "high");
  await page.reload();
  await expect(input).toHaveValue(text);
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  await expect(picker).toHaveAttribute("data-thinking", "high");

  const edited = `${text} (edited)`;
  await input.fill(edited);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect.poll(() => creates.length).toBe(2);
  expect(creates[1]).toMatchObject({
    provider: "openai-codex",
    model: "gpt-6-luna",
    thinking: "high",
  });
  await expect(page).toHaveURL(/conversation=pi:/);
  const sent = page
    .getByTestId("conversation-timeline")
    .getByTestId("user-content")
    .filter({ hasText: edited });
  await expect(sent).toHaveCount(1);
  await expect(page.getByTestId("waiting-message")).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(sent).toHaveCount(1);
  expect(creates).toHaveLength(2);
});

for (const withoutLocks of [false, true]) {
  test(`@returned-first-race two tabs cannot send the same returned first draft${withoutLocks ? ", no Web Locks" : ""}`, async ({
    page,
    context,
  }) => {
    if (withoutLocks)
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "locks", { value: undefined });
      });
    await signIn(page);
    const start = page.getByTestId(/^(new-conversation|conversation-start)$/);
    const input = (tab: Page) => tab.getByTestId("message-input");
    const send = (tab: Page) =>
      tab.getByTestId("send").and(tab.locator('[data-mode="send"]'));
    const words =
      "Synthetic shared first words returned after a failed opening";
    await page.route("**/api/v1/conversations", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 503, body: "{}" })
        : route.continue(),
    );
    await start.click();
    await input(page).fill(words);
    await send(page).click();
    const check = page.getByTestId("creation-recheck");
    await expect(check).toBeVisible();
    await check.click();
    await expect(check).toHaveCount(0);
    await expect(input(page)).toHaveValue(words);
    await page.unroute("**/api/v1/conversations");

    const other = await context.newPage();
    // Model a tab whose storage notification hasn't been handled yet, not
    // just simultaneous clicks that might both read an already empty field.
    await other.addInitScript(() => {
      window.addEventListener("storage", (event) =>
        event.stopImmediatePropagation(),
      );
    });
    await other.goto(page.url());
    await expect(input(other)).toHaveValue(words);
    const creates: unknown[] = [];
    const sends: string[] = [];
    context.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (request.url().endsWith("/api/v1/conversations"))
        creates.push(request.postDataJSON());
      if (/\/api\/v1\/conversations\/[^/]+\/send$/.test(request.url()))
        sends.push(request.postDataJSON().message);
    });
    await send(page).click();
    await expect(
      page.getByTestId("user-content").filter({ hasText: words }),
    ).toHaveCount(1);
    await expect(input(other)).toHaveValue(words);
    await send(other).click();
    // Wait for either outcome so the assertion detects a second POST even
    // when its response is delayed.
    await expect(
      other
        .getByTestId("creation-problem")
        .or(other.getByTestId("user-content").filter({ hasText: words })),
    ).toBeVisible();
    await expect(input(other)).toHaveValue("");
    await expect(other.getByTestId("waiting-message")).toHaveCount(0);
    expect(creates).toHaveLength(1);
    expect(sends).toEqual([words]);
  });
}

test("@first-message-review checks the catalog for an opening created after the snapshot", async ({
  page,
}) => {
  await signIn(page);
  let createBody: Record<string, unknown> | undefined;
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    createBody = route.request().postDataJSON();
    return route.fulfill({ status: 503, body: "{}" });
  });
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const text = "Opening words whose conversation appeared during the check";
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const check = page.getByTestId("creation-recheck");
  await expect(check).toBeVisible();
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const created = deferred<string>();
  await page.route(
    "**/api/v1/snapshot",
    async (route) => {
      const response = await route.fetch();
      const realCreate = await page.request.post("/api/v1/conversations", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": csrf,
        },
        data: createBody,
      });
      expect(realCreate.ok()).toBe(true);
      created.resolve((await realCreate.json()).agent_id);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await check.click();
  const id = await created.promise;
  await expect(page).toHaveURL(new RegExp(`conversation=${id}`));
  await expect(
    page.getByTestId("user-content").filter({ hasText: text }),
  ).toHaveCount(1);
  await expect(page.getByTestId("message-input")).toHaveValue("");
});

test("@first-message-review the starter does not carry its used model into a new draft", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/workspaces/first");
  const picker = page.getByTestId("composer-model-picker");
  await picker.click();
  await page.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  const text = "Starting with a one-use model choice";
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/conversation=pi%3A/);
  await expect(
    page.getByTestId("user-content").filter({ hasText: text }),
  ).toHaveCount(1);
  await page.goto("/workspaces/first");
  await expect(picker).toBeVisible();
  await expect(picker).not.toHaveAttribute(
    "data-model",
    "openai-codex/gpt-6-luna",
  );
});
